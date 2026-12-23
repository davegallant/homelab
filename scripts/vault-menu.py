#!/usr/bin/env python3
"""Add, change and delete Ansible Vault secrets from a menu (`just vault`).

Edits ansible/group_vars/all/secrets.yaml and its secret_inventory together, so
`just lint` stays happy. Plaintext stays in memory: only ciphertext is written to
disk, values are typed hidden, and none is ever printed. Each edit changes only
the lines it has to, keeps comments, and is refused if anything else would
change. Nothing is written until you choose Save.
"""

import base64
import contextlib
import copy
import getpass
import importlib.util
import json
import os
import pathlib
import re
import secrets
import shutil
import string
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request

import yaml
from ansible.parsing.vault import AnsibleVaultError, VaultLib, VaultSecret

REPO = pathlib.Path(__file__).resolve().parent.parent
VAULT = REPO / "ansible/group_vars/all/secrets.yaml"
INVENTORY = "secret_inventory"
NAME = re.compile(r"[a-z][a-z0-9_]*")
ENTRY_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]*")


class EditError(Exception):
    """An edit that cannot be made safely. The message never holds a value."""


class Cancelled(Exception):
    """The user backed out of a prompt."""


# --- editing the YAML text -------------------------------------------------


class Loader(yaml.SafeLoader):
    """Also reads Ansible's !vault and !unsafe tags."""


Loader.add_multi_constructor("!", lambda loader, suffix, node: (suffix, node.value))


def parse(text):
    try:
        data = yaml.load(text, Loader=Loader)
    except yaml.YAMLError as error:
        # Never show the error itself: its context quotes plaintext lines.
        raise EditError(f"the result is not valid YAML ({type(error).__name__})") from None
    if not isinstance(data, dict):
        raise EditError("the file is not a YAML mapping")
    return data


def root(text):
    return yaml.compose(text, Loader=Loader)


def child(mapping, name):
    """The (key, value) nodes called name in a mapping node."""
    for key, value in mapping.value:
        if key.value == name:
            return key, value
    raise EditError(f"{name} was not found")


def content_end(node):
    """Where a node's text ends. A block collection's own end mark is too late:
    it includes the comments and blank lines that follow."""
    if isinstance(node, yaml.ScalarNode) or node.flow_style or not node.value:
        return node.end_mark.index
    last = node.value[-1]
    return content_end(last[1] if isinstance(last, tuple) else last)


def line_start(text, index):
    return text.rfind("\n", 0, index) + 1


def next_line(text, index):
    """Start of the line after the content ending at index."""
    if index and text[index - 1] == "\n":
        return index
    newline = text.find("\n", index)
    return len(text) if newline < 0 else newline + 1


def insert_lines(text, index, lines):
    if index and text[index - 1] != "\n":
        lines = "\n" + lines
    return text[:index] + lines + text[index:]


def quote(value):
    """A value as a double-quoted YAML string."""
    if re.search(r"\{\{|\{%|\{#", value):
        raise EditError("the value contains {{, {% or {#, which Ansible would treat as a template")
    return json.dumps(value, ensure_ascii=False)


def replace_scalar(text, node, value):
    if not isinstance(node, yaml.ScalarNode):
        raise EditError("that is a group, not a single value")
    start, end = node.start_mark.index, node.end_mark.index
    old = text[start:end]
    tail = old[len(old.rstrip("\n")):] if node.style in ("|", ">") else ""
    return text[:start] + (" " if start == end else "") + quote(value) + tail + text[end:]


def checked(text, expected):
    """Return text only if it holds exactly the expected data."""
    if parse(text) != expected:
        raise EditError("the edit would have changed something else; edit the raw file for this one")
    return text


def set_value(text, name, value, entry=None):
    """Change a variable, or one entry of a group."""
    expected = copy.deepcopy(parse(text))
    _, node = child(root(text), name)
    if entry is None:
        expected[name] = value
    else:
        expected[name][entry] = value
        _, node = child(node, entry)
    return checked(replace_scalar(text, node, value), expected)


def add_entry(text, name, entry, value):
    """Add an entry to a group."""
    expected = copy.deepcopy(parse(text))
    _, node = child(root(text), name)
    if not isinstance(node, yaml.MappingNode) or not node.value:
        raise EditError(f"{name} is not a group with entries")
    if entry in expected[name]:
        raise EditError(f"{name} already has {entry}")
    expected[name][entry] = value
    line = f"{json.dumps(entry)}: {quote(value)}"
    if node.flow_style:
        end = node.end_mark.index - 1
        text = text[:end].rstrip() + f", {line}" + text[end:]
    else:
        indent = " " * node.value[0][0].start_mark.column
        text = insert_lines(text, next_line(text, content_end(node)), f"{indent}{line}\n")
    return checked(text, expected)


def add_variable(text, name, value, grants, rotate, outside=None):
    """Add a variable and its inventory entry."""
    expected = copy.deepcopy(parse(text))
    if name in expected:
        raise EditError(f"{name} already exists")
    item = {"vars": [name], "grants": grants, "rotate": rotate}
    if outside:
        item["used_outside_repo"] = outside
    if not isinstance(expected.get(INVENTORY), list) or not expected[INVENTORY]:
        raise EditError(f"{INVENTORY} is missing or empty")
    expected[INVENTORY].append(item)
    expected[name] = value

    _, inventory = child(root(text), INVENTORY)
    if inventory.flow_style:
        raise EditError(f"{INVENTORY} is written on one line")
    indent = " " * inventory.start_mark.column
    lines = [f"{indent}- vars: [{name}]\n"]
    lines += [f"{indent}  {field}: {quote(item[field])}\n" for field in item if field != "vars"]
    text = insert_lines(text, next_line(text, content_end(inventory)), "".join(lines))

    # Keep variables above the inventory's own comments: after the last variable
    # before it, or at the end of the file when the inventory comes first.
    pairs = root(text).value
    position = [key.value for key, _ in pairs].index(INVENTORY)
    index = next_line(text, content_end(pairs[position - 1][1])) if position else len(text)
    return checked(insert_lines(text, index, f"{name}: {quote(value)}\n"), expected)


def delete_variable(text, name):
    """Delete a variable and take it out of the inventory."""
    expected = copy.deepcopy(parse(text))
    del expected[name]
    key, node = child(root(text), name)
    text = text[:line_start(text, key.start_mark.index)] + text[next_line(text, content_end(node)):]

    for position, item in enumerate(expected.get(INVENTORY) or []):
        if name not in item.get("vars", []):
            continue
        _, inventory = child(root(text), INVENTORY)
        node = inventory.value[position]
        if len(item["vars"]) == 1:
            del expected[INVENTORY][position]
            text = text[:line_start(text, node.start_mark.index)] + text[next_line(text, content_end(node)):]
        else:
            item["vars"].remove(name)
            key, names = child(node, "vars")
            end = content_end(names)
            text = text[:key.end_mark.index] + f": [{', '.join(item['vars'])}]" + text[end:]
        break
    return checked(text, expected)


def describe(text, name, field, value):
    """Change grants or rotate in a variable's inventory entry."""
    expected = copy.deepcopy(parse(text))
    for position, item in enumerate(expected.get(INVENTORY) or []):
        if name in item.get("vars", []):
            item[field] = value
            _, inventory = child(root(text), INVENTORY)
            _, node = child(inventory.value[position], field)
            return checked(replace_scalar(text, node, value), expected)
    raise EditError(f"{name} is not in {INVENTORY}")


# --- reading and writing the Vault -----------------------------------------


def unlock():
    path = os.environ.get("ANSIBLE_VAULT_PASSWORD_FILE") or str(REPO / "ansible/vault-password.sh")
    if os.access(path, os.X_OK):
        result = subprocess.run([path], stdout=subprocess.PIPE, check=False)
        if result.returncode:
            sys.exit("vault: could not get the Vault password")
        password = result.stdout
    else:
        password = pathlib.Path(path).read_bytes()
    return VaultLib([("default", VaultSecret(password.strip()))])


def save(vault, text, original, path):
    """Encrypt and replace the file, unless it changed since it was opened."""
    if path.read_bytes() != original:
        raise EditError("secrets.yaml changed on disk since you opened it; nothing was saved")
    ciphertext = vault.encrypt(text.encode(), secret=vault.secrets[0][1])
    if vault.decrypt(ciphertext) != text.encode():
        raise EditError("the encrypted copy did not read back correctly; nothing was saved")
    if not ciphertext.endswith(b"\n"):
        ciphertext += b"\n"
    handle, temporary = tempfile.mkstemp(dir=path.parent, prefix=".secrets-")
    try:
        with os.fdopen(handle, "wb") as file:
            file.write(ciphertext)
        os.chmod(temporary, path.stat().st_mode & 0o777)
        os.replace(temporary, path)
    except BaseException:
        os.unlink(temporary)
        raise


def lint(text):
    """The problems check-vault-vars.py would report, by name only."""
    spec = importlib.util.spec_from_file_location("check_vault_vars", REPO / "scripts/check-vault-vars.py")
    checker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(checker)
    data = parse(text)
    inventory = data.pop(INVENTORY, None)
    return checker.check(set(data), inventory, checker.reference_tokens(checker.tracked_files()))


# --- prompts ---------------------------------------------------------------


def ask(prompt, valid=None, hint="", optional=False):
    while True:
        answer = input(f"{prompt}: ").strip()
        if not answer:
            if optional:
                return ""
            raise Cancelled
        if valid is None or valid.fullmatch(answer):
            return answer
        print(f"  {hint}")


def yes(prompt):
    return input(f"{prompt} [y/N] ").strip().lower() in ("y", "yes")


def choose(title, options):
    """Pick one of [(value, label)] by number or name, or type text to narrow the list."""
    shown = options
    while True:
        print(f"\n{title}")
        for number, (_, label) in enumerate(shown, start=1):
            print(f"  {number:>3}  {label}")
        answer = input("Number, text to search, or Enter to go back: ").strip()
        if not answer:
            raise Cancelled
        if answer.isdigit() and 1 <= int(answer) <= len(shown):
            return shown[int(answer) - 1][0]
        if answer in [value for value, _ in options]:
            return answer
        matches = [option for option in options if answer.lower() in option[1].lower()]
        if matches:
            shown = matches
        else:
            print("  No match.")


def clipboard():
    return next((name for name in ("pbcopy", "wl-copy") if shutil.which(name)), None)


def offer_copy(value):
    tool = clipboard()
    if tool and yes("Copy it to the clipboard, to paste somewhere else?"):
        subprocess.run([tool], input=value.encode(), check=True)
        print("  Copied. Your clipboard now holds the secret.")


def ask_value():
    kind = choose("Where does the value come from?", [
        ("type", "Type or paste it (hidden)"),
        ("password", "Generate a password (32 letters and digits)"),
        ("hex", "Generate a hex token (like openssl rand -hex 32)"),
        ("base64", "Generate a base64 key (like openssl rand -base64 32)"),
        ("file", "Read it from a file (for multi-line keys)"),
    ])
    if kind == "type":
        value = getpass.getpass("Value (hidden): ").strip()
        if not value:
            raise Cancelled
        print(f"  Got {len(value)} characters.")
        return value
    if kind == "file":
        path = pathlib.Path(ask("File path")).expanduser()
        try:
            value = path.read_text()
        except (OSError, UnicodeDecodeError) as error:
            raise EditError(f"cannot read that file ({type(error).__name__})") from None
        if not value.strip():
            raise EditError("that file is empty")
        print(f"  Read {len(value)} characters.")
        return value
    if kind == "password":
        value = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(32))
    elif kind == "hex":
        value = secrets.token_hex(32)
    else:
        value = base64.b64encode(secrets.token_bytes(32)).decode()
    print("  Generated.")
    offer_copy(value)
    return value


def variables(text):
    """[(name, label)] for every variable, with what each grants."""
    data = parse(text)
    grants = {name: item.get("grants", "") for item in data.get(INVENTORY) or [] for name in item.get("vars", [])}
    result = []
    for name in sorted(set(data) - {INVENTORY}):
        about = " ".join(str(grants.get(name, "not in the inventory")).split())
        group = f" [{len(data[name])} entries]" if isinstance(data[name], dict) else ""
        result.append((name, f"{name}{group}  -  {about[:70]}"))
    return result


def do_list(text):
    print()
    for _, label in variables(text):
        print(f"  {label}")
    return text, None


def do_add(text):
    name = ask("New variable name", NAME, "Use lowercase letters, digits and underscores.")
    if name in parse(text):
        raise EditError(f"{name} already exists; use Change")
    value = ask_value()
    grants = ask("What does it grant access to?")
    rotate = ask("How do you rotate it?")
    outside = ask("Used outside this repo? Say where, or press Enter for no", optional=True)
    return add_variable(text, name, value, grants, rotate, outside), f"added {name}"


def do_change(text):
    name = choose("Change which variable?", variables(text))
    current = parse(text)[name]
    if not isinstance(current, dict):
        return set_value(text, name, ask_value()), f"changed {name}"
    entry = choose(f"Which entry of {name}?", [(None, "Add a new entry")] + [(key, str(key)) for key in current])
    if entry is not None:
        return set_value(text, name, ask_value(), entry), f"changed {name}.{entry}"
    entry = ask("New entry name", ENTRY_NAME, "Use letters, digits, dots, dashes and underscores.")
    return add_entry(text, name, entry, ask_value()), f"added {name}.{entry}"


def do_describe(text):
    name = choose("Describe which variable?", variables(text))
    item = next((item for item in parse(text).get(INVENTORY) or [] if name in item.get("vars", [])), None)
    if item is None:
        raise EditError(f"{name} is not in {INVENTORY}")
    field = choose("Which description?", [("grants", "What it grants access to"), ("rotate", "How to rotate it")])
    print(f"  Now: {item.get(field, '')}")
    if len(item["vars"]) > 1:
        print(f"  Shared with: {', '.join(other for other in item['vars'] if other != name)}")
    return describe(text, name, field, ask("New text")), f"described {name}"


def do_delete(text):
    name = choose("Delete which variable?", variables(text))
    if input(f"Type {name} to delete it: ").strip() != name:
        raise Cancelled
    return delete_variable(text, name), f"deleted {name}"


def do_copy(text):
    name = choose("Copy which value to the clipboard?", variables(text))
    value = parse(text)[name]
    if isinstance(value, dict):
        value = value[choose(f"Which entry of {name}?", [(key, str(key)) for key in value])]
    tool = clipboard()
    if tool is None:
        raise EditError("no clipboard tool (pbcopy or wl-copy) was found")
    subprocess.run([tool], input=str(value).encode(), check=True)
    print("  Copied. Your clipboard now holds the secret.")
    return text, None


# --- setting up Semaphore --------------------------------------------------

GOTIFY = "https://gotify.davegallant.ca"
DESEC = "https://desec.io/api/v1/auth"
CADDY_TOKENS = "desec_tailnet_caddy_tokens"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a redirect: it would carry the credentials along."""

    def redirect_request(self, *args, **kwargs):
        return None


def http(method, url, headers, body=None):
    """A JSON request. Errors name the service and status, never the content."""
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(url, data, {"Content-Type": "application/json", **headers}, method=method)
    host = urllib.parse.urlsplit(url).hostname
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=30) as response:
            content = response.read()
    except urllib.error.HTTPError as error:
        path = urllib.parse.urlsplit(url).path
        failure = EditError(f"{host} refused {method} {path} (HTTP {error.code})")
        failure.status = error.code
        raise failure from None
    except OSError as error:
        raise EditError(f"could not reach {host} ({type(error).__name__})") from None
    return json.loads(content) if content else None


def gotify_token(text, name):
    """Create a Gotify application and return its token."""
    body = {"name": name, "description": "Created by just vault"}
    key = parse(text).get("homepage_gotify_api_key")
    if key:
        try:
            return http("POST", f"{GOTIFY}/application", {"X-Gotify-Key": str(key)}, body)["token"]
        except EditError as error:
            if getattr(error, "status", None) not in (401, 403):
                raise
    print("\nLog in to Gotify to create the application.")
    login = f"{ask('Gotify username')}:{getpass.getpass('Gotify password (hidden): ')}"
    basic = base64.b64encode(login.encode()).decode()
    return http("POST", f"{GOTIFY}/application", {"Authorization": f"Basic {basic}"}, body)["token"]


def desec_token(like, name):
    """Create a deSEC token for name with the limits of the one for like."""
    print("\nLog in to deSEC (https://desec.io) to create the DNS token. Press Enter to skip.")
    while True:
        email = ask("deSEC email")
        password = getpass.getpass("deSEC password (hidden): ")
        if not password:
            raise Cancelled
        try:
            login = http("POST", f"{DESEC}/login/", {}, {"email": email, "password": password})
            break
        except EditError as error:
            if getattr(error, "status", None) not in (400, 401, 403):
                raise
            print("  deSEC did not accept that email and password. Try again.")
    headers = {"Authorization": f"Token {login['token']}"}
    try:
        factors = http("GET", f"{DESEC}/totp/", headers)
        if factors:
            code = ask("deSEC two-factor code", re.compile(r"\d{6}"), "Enter the six digits.")
            http("POST", f"{DESEC}/totp/{factors[0]['id']}/verify/", headers, {"code": code})
        return copy_desec_token(headers, like, name)
    finally:
        with contextlib.suppress(EditError):
            http("POST", f"{DESEC}/logout/", headers)


def copy_desec_token(headers, like, name):
    def policies(token):
        return http("GET", f"{DESEC}/tokens/{token['id']}/policies/rrsets/", headers)

    def limits(items, swap=False):
        rows = [[item[field] for field in ("domain", "subname", "type", "perm_write")] for item in items]
        for row in rows:
            if swap and row[1]:
                row[1] = re.sub(rf"\b{re.escape(like)}\b", name, row[1])
        # The default policy (all null) has to be created first.
        return sorted(rows, key=lambda row: [str(value or "") for value in row])

    matches = []
    for token in http("GET", f"{DESEC}/tokens/", headers):
        items = policies(token)
        if any(re.search(rf"\b{re.escape(like)}\b", item["subname"] or "") for item in items):
            matches.append((token, items))
    if len(matches) != 1:
        raise EditError(f"expected one deSEC token limited to {like}, found {len(matches)}")
    source, items = matches[0]
    wanted = limits(items, swap=True)
    if wanted[0][:3] != [None, None, None] or wanted[0][3]:
        raise EditError(f"the deSEC token for {like} is not deny-by-default, so it was not copied")

    settings = {field: source[field] for field in ("allowed_subnets", "max_age", "max_unused_period")}
    created = http("POST", f"{DESEC}/tokens/", headers, {"name": f"caddy {name}", **settings})
    try:
        for domain, subname, kind, write in wanted:
            http("POST", f"{DESEC}/tokens/{created['id']}/policies/rrsets/", headers,
                 {"domain": domain, "subname": subname, "type": kind, "perm_write": write})
        if limits(policies(created)) != wanted:
            raise EditError("the new deSEC token's limits did not match")
    except BaseException:
        # Until its policies exist the token can write everything.
        try:
            http("DELETE", f"{DESEC}/tokens/{created['id']}/", headers)
        except EditError:
            print(f"  Delete the deSEC token named 'caddy {name}' by hand: it has no limits.")
        raise
    return created["token"]


def do_semaphore(text):
    """Create every Vault value Semaphore needs that is missing."""
    made = []

    def step(label, edit):
        nonlocal text
        try:
            text = edit()
        # Never lose the earlier steps: their tokens already exist elsewhere.
        except (Cancelled, KeyboardInterrupt, EOFError):
            print(f"\n  Skipped {label}.")
        except EditError as error:
            print(f"  Not done, {label}: {error}.")
        except (KeyError, IndexError, TypeError, ValueError) as error:
            print(f"  Not done, {label}: unexpected answer ({type(error).__name__}).")
        else:
            made.append(f"added {label}")
            print(f"  OK: {label}")

    values = [
        ("semaphore_admin_password", lambda: "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(32)),
         "Semaphore admin login (user dave)",
         "Change it in Semaphore, then here. This value only sets the first login."),
        ("semaphore_access_key_encryption", lambda: base64.b64encode(secrets.token_bytes(32)).decode(),
         "Decrypts the credentials stored in Semaphore: the deploy SSH key and the Vault password",
         "Re-enter Semaphore's stored credentials after changing it"),
        ("semaphore_gatus_token", lambda: secrets.token_hex(32),
         "Push results to the semaphore_nightly endpoint in Gatus",
         "Generate a new one, then deploy gatus; Semaphore reads it from Git"),
        ("semaphore_gotify_token", lambda: gotify_token(text, "Semaphore"),
         "Send messages as the Gotify application Semaphore",
         "Create a new Gotify application, then deploy semaphore"),
    ]
    present = parse(text)
    for name, create, grants, rotate in values:
        if name not in present:
            step(name, lambda: add_variable(text, name, create(), grants, rotate))
    if "semaphore" not in (present.get(CADDY_TOKENS) or {}):
        step(f"{CADDY_TOKENS}.semaphore",
             lambda: add_entry(text, CADDY_TOKENS, "semaphore", desec_token("upsnap", "semaphore")))
    if not made:
        print("  Nothing was added.")
    return text, made


ACTIONS = [
    (do_semaphore, "Set up Semaphore (creates everything missing, then saves)"),
    (do_add, "Add a secret"),
    (do_change, "Change a value, or add an entry to a group"),
    (do_describe, "Change a description"),
    (do_delete, "Delete a secret"),
    (do_list, "List secrets (names only)"),
    (do_copy, "Copy a value to the clipboard"),
    ("save", "Save and quit"),
    ("quit", "Quit without saving"),
]


def finish(vault, text, original, changes, path, confirm=True):
    """Save, after confirmation by default. True when it is time to quit."""
    if not changes:
        print("  Nothing to save.")
        return True
    print("\nChanges:")
    for change in changes:
        print(f"  - {change}")
    for problem in lint(text):
        print(f"  Lint will report: {problem}")
    if confirm and not yes("Save?"):
        return False
    save(vault, text, original, path)
    print("Saved, encrypted. Commit it when you are ready.")
    return True


def menu(vault, text, original, path):
    changes = []
    while True:
        try:
            print(f"\nAnsible Vault{f' ({len(changes)} unsaved)' if changes else ''}")
            for number, (_, label) in enumerate(ACTIONS, start=1):
                print(f"  {number}  {label}")
            answer = input("Choose: ").strip()
            if not answer.isdigit() or not 1 <= int(answer) <= len(ACTIONS):
                continue
            action = ACTIONS[int(answer) - 1][0]
        except (EOFError, KeyboardInterrupt):
            print()
            action = "quit"
        try:
            if action == "quit":
                if not changes or yes(f"Discard {len(changes)} unsaved change(s)?"):
                    return
            elif action == "save":
                if finish(vault, text, original, changes, path):
                    return
            elif action is do_semaphore:
                if changes:
                    print("  Save or discard your other changes first.")
                    continue
                text, changes = action(text)
                # Save at once: the new tokens already exist at Gotify and deSEC.
                if changes and finish(vault, text, original, changes, path, confirm=False):
                    return
            else:
                text, change = action(text)
                if change:
                    changes.append(change)
                    print(f"  OK: {change} (not saved yet)")
        except Cancelled:
            print("  Cancelled.")
        except EditError as error:
            print(f"  Not done: {error}.")
        except KeyboardInterrupt:
            print("\n  Cancelled.")
        except EOFError:
            print("\nInput closed; nothing more was saved.")
            return


def main():
    if not sys.stdin.isatty():
        sys.exit("vault: run this in a terminal")
    original = VAULT.read_bytes()
    vault = unlock()
    try:
        text = vault.decrypt(original).decode()
    except AnsibleVaultError:
        sys.exit("vault: the password does not open secrets.yaml")
    try:
        parse(text)
    except EditError as error:
        sys.exit(f"vault: {error}")
    menu(vault, text, original, VAULT)


if __name__ == "__main__":
    main()
