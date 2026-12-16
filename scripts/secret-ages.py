#!/usr/bin/env python3
"""Report when each Ansible Vault variable's value last changed, from Git history.

Decrypts every committed version of secrets.yaml in memory and prints, oldest
last, how long each current credential has had its value. A changed value is a
rotation: the Vault holds what gets deployed. ">=" marks a value unchanged
since the oldest readable version, so it may be older. Entries the inventory
marks `rotate: not a credential` are hidden. Versions encrypted with
another password (before a rekey) cannot be read and end the search.

Decrypts with ANSIBLE_VAULT_PASSWORD_FILE; prints names and dates, never values.
"""

import datetime
import os
import pathlib
import subprocess
import sys

import yaml
from ansible.parsing.vault import AnsibleVaultError, VaultLib, VaultSecret

REPO = pathlib.Path(__file__).resolve().parent.parent
VAULT = "ansible/group_vars/all/secrets.yaml"
SKIP = {"secret_inventory"}


def git(*args):
    return subprocess.run(["git", *args], cwd=REPO, capture_output=True, check=True).stdout


def vault_lib():
    path = os.environ.get("ANSIBLE_VAULT_PASSWORD_FILE")
    if not path:
        sys.exit("secret-ages: ANSIBLE_VAULT_PASSWORD_FILE is not set")
    if os.access(path, os.X_OK):
        password = subprocess.run([path], capture_output=True, check=True).stdout
    else:
        password = pathlib.Path(path).read_bytes()
    return VaultLib([("default", VaultSecret(password.strip()))])


def loader(vault):
    """A SafeLoader that also reads Ansible's !vault (inline) and !unsafe tags."""

    class Loader(yaml.SafeLoader):
        pass

    def inline_vault(loader_, node):
        ciphertext = loader_.construct_scalar(node)
        try:
            return vault.decrypt(ciphertext).decode()
        except AnsibleVaultError:
            return ciphertext

    Loader.add_constructor("!vault", inline_vault)
    Loader.add_constructor("!unsafe", lambda loader_, node: loader_.construct_scalar(node))
    return Loader


def versions(vault):
    """Readable versions, newest first: (date, short sha, variables)."""
    log = git("log", "--format=%h %as", "--", VAULT).decode().split("\n")
    yaml_loader = loader(vault)
    for line in filter(None, log):
        sha, date = line.split()
        try:
            data = yaml.load(vault.decrypt(git("show", f"{sha}:{VAULT}")), Loader=yaml_loader)
        except AnsibleVaultError:
            print(f"secret-ages: {sha} ({date}) does not decrypt with the current password; "
                  "history stops there", file=sys.stderr)
            return
        except yaml.YAMLError as error:
            # Never print the error itself: its context quotes plaintext lines.
            print(f"secret-ages: {sha} ({date}) is not valid YAML ({type(error).__name__}); "
                  "history stops there", file=sys.stderr)
            return
        yield date, sha, data or {}


def ages(history):
    """For each variable in the newest version: (date, sha, reached_oldest)."""
    current = history[0][2]
    result = {}
    for name, value in current.items():
        if name in SKIP:
            continue
        date, sha = history[0][:2]
        reached_oldest = True
        for older_date, older_sha, data in history[1:]:
            if data.get(name, object()) != value:
                reached_oldest = False
                break
            date, sha = older_date, older_sha
        result[name] = (date, sha, reached_oldest)
    return result


def credentials(data):
    """Names the inventory does not mark as `rotate: not a credential`."""
    skip = set()
    for item in data.get("secret_inventory") or []:
        if str(item.get("rotate", "")).strip().lower() == "not a credential":
            skip.update(item.get("vars") or [])
    return {name for name in data if name not in SKIP | skip}


def report(result, names, today):
    """Lines newest first, so the oldest secrets end up at the bottom."""
    rows = sorted(((date, name, sha, oldest) for name, (date, sha, oldest) in result.items() if name in names),
                  reverse=True)
    lines = []
    for date, name, sha, oldest in rows:
        days = (today - datetime.date.fromisoformat(date)).days
        age = f"{'>=' if oldest else ''}{days}d"
        lines.append(f"{age:>7}  {date}  {sha}  {name}")
    return lines


def main():
    history = list(versions(vault_lib()))
    if not history:
        sys.exit("secret-ages: no readable versions")
    for line in report(ages(history), credentials(history[0][2]), datetime.date.today()):
        print(line)
    print(f"{len(history)} versions read; >= means unchanged since the oldest one. "
          "Non-credentials are hidden.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
