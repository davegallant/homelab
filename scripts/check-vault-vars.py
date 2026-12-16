#!/usr/bin/env python3
"""Check Ansible Vault variable names against the Vault's own inventory.

secrets.yaml holds a `secret_inventory` list describing every other Vault
variable: what it grants and how to rotate it (`just secret-ages` reports when
each was last rotated, from Git history). Fails when a
variable is missing from the inventory, when the inventory lists one the Vault
no longer has, or when no tracked file outside Markdown references a variable,
unless its entry sets used_outside_repo (the repo cannot see values used by
systems configured by hand). Decrypts with ANSIBLE_VAULT_PASSWORD_FILE; prints
only variable names, never values.
"""

import os
import pathlib
import re
import subprocess
import sys

import yaml

REPO = pathlib.Path(__file__).resolve().parent.parent
VAULT = "ansible/group_vars/all/secrets.yaml"
INVENTORY_KEY = "secret_inventory"
TOKEN = re.compile(r"[A-Za-z0-9_]+")


def decrypt(path):
    if not os.environ.get("ANSIBLE_VAULT_PASSWORD_FILE"):
        sys.exit("check-vault-vars: ANSIBLE_VAULT_PASSWORD_FILE is not set")
    result = subprocess.run(
        ["ansible-vault", "view", path], cwd=REPO, capture_output=True, text=True
    )
    if result.returncode != 0:
        sys.exit(f"check-vault-vars: cannot decrypt {path}:\n{result.stderr}")
    try:
        data = yaml.safe_load(result.stdout)
    except yaml.YAMLError as error:
        # Never print the error itself: its context quotes plaintext lines.
        sys.exit(f"check-vault-vars: {path} is not plain YAML ({type(error).__name__})")
    if not isinstance(data, dict):
        sys.exit(f"check-vault-vars: {path} is not a YAML mapping")
    return data


def tracked_files():
    """Tracked files plus new, not-ignored ones, so lint sees work before `git add`."""
    paths = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=REPO, capture_output=True, text=True, check=True
    ).stdout.split("\0")
    for path in filter(None, paths):
        try:
            yield path, (REPO / path).read_text(encoding="utf-8")
        except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError):
            continue


def reference_tokens(files):
    """Every identifier-like token in tracked files that can use a variable."""
    tokens = set()
    for path, text in files:
        if path == VAULT or path.endswith(".md"):
            continue
        tokens.update(TOKEN.findall(text))
    return tokens


def check(vault, inventory, tokens):
    problems = []
    listed = {}
    outside = set()
    if not isinstance(inventory, list):
        return [f"{INVENTORY_KEY} must be a list of entries in {VAULT}"]
    for index, item in enumerate(inventory, start=1):
        names = item.get("vars")
        if not isinstance(names, list) or not names:
            problems.append(f"inventory entry {index}: vars must be a non-empty list")
            continue
        for field in ("grants", "rotate"):
            if not isinstance(item.get(field), str) or not item[field].strip():
                problems.append(f"inventory entry {index}: {field} must be a non-empty string")
        external = "used_outside_repo" in item
        if external and not (isinstance(item["used_outside_repo"], str) and item["used_outside_repo"].strip()):
            problems.append(f"inventory entry {index}: used_outside_repo must say where the value is used")
            external = False
        for name in names:
            if name in listed:
                problems.append(f"{name}: listed in more than one inventory entry")
            listed[name] = index
            if external:
                outside.add(name)
    unreferenced = vault - tokens - outside
    for name in sorted(vault - listed.keys()):
        if name in unreferenced:
            problems.append(f"{name}: unlisted and unreferenced; revoke and delete it, or list it with used_outside_repo")
        else:
            problems.append(f"{name}: in the Vault but not in the inventory")
    for name in sorted(listed.keys() - vault):
        problems.append(f"{name}: in the inventory but not in the Vault")
    for name in sorted(unreferenced & listed.keys()):
        problems.append(f"{name}: not referenced in the repo; set used_outside_repo if used elsewhere, otherwise revoke and delete it")
    return problems


def main():
    data = decrypt(VAULT)
    inventory = data.pop(INVENTORY_KEY, None)
    problems = check(set(data), inventory, reference_tokens(tracked_files()))
    for problem in problems:
        print(f"check-vault-vars: {problem}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
