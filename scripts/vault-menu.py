#!/usr/bin/env python3
"""Add, change and delete Ansible Vault secrets from a menu (`just vault`).

Edits ansible/group_vars/all/secrets.yaml and its secret_inventory together, so
`just lint` stays happy. Plaintext stays in memory: only ciphertext is written to
disk, values are typed hidden, and none is ever printed. Each edit changes only
the lines it has to, keeps comments, and is refused if anything else would
change. Nothing is written until you choose Save.
"""

import base64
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


ACTIONS = [
    (do_add, "Add a secret"),
    (do_change, "Change a value, or add an entry to a group"),
    (do_describe, "Change a description"),
    (do_delete, "Delete a secret"),
    (do_list, "List secrets (names only)"),
    (do_copy, "Copy a value to the clipboard"),
    ("save", "Save and quit"),
    ("quit", "Quit without saving"),
]


def finish(vault, text, original, changes, path):
    """Save after confirmation. True when it is time to quit."""
    if not changes:
        print("  Nothing to save.")
        return True
    print("\nChanges:")
    for change in changes:
        print(f"  - {change}")
    for problem in lint(text):
        print(f"  Lint will report: {problem}")
    if not yes("Save?"):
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
