#!/usr/bin/env python3
"""Create Semaphore's project, keys, template and schedule (see README.md).

Run once, in a terminal: python3 ansible/playbooks/semaphore/setup.py
It is safe to run again: whatever already exists is kept as it is. The schedule
starts in check-only mode, so it reports problems but changes no host. Secrets go
only to Semaphore, and none is printed.
"""

import http.cookiejar
import importlib.util
import json
import pathlib
import subprocess
import sys
import time
import urllib.error
import urllib.request

import yaml
from ansible.parsing.vault import AnsibleVaultError

REPO = pathlib.Path(__file__).resolve().parents[3]
URL = "https://semaphore.tail.davegallant.ca"
USER = "dave"
KEY_FILE = pathlib.Path.home() / "semaphore-deploy-key"
FINISHED = ("success", "error", "stopped", "rejected")


class SetupError(Exception):
    """A step that failed. The message never holds a secret."""


def load_vault_menu():
    """scripts/vault-menu.py, which knows how to unlock and read the Vault."""
    spec = importlib.util.spec_from_file_location("vault_menu", REPO / "scripts/vault-menu.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a redirect: it would carry the secrets along."""

    def redirect_request(self, *args, **kwargs):
        return None


class Semaphore:
    def __init__(self, url):
        self.url = url
        cookies = urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        self.opener = urllib.request.build_opener(NoRedirect, cookies)

    def call(self, method, path, body=None):
        """A JSON request. Errors name the path and status, never the content."""
        data = None if body is None else json.dumps(body).encode()
        headers = {"Content-Type": "application/json"}
        request = urllib.request.Request(f"{self.url}/api{path}", data, headers, method=method)
        try:
            with self.opener.open(request, timeout=30) as response:
                content = response.read()
        except urllib.error.HTTPError as error:
            raise SetupError(f"Semaphore refused {method} {path} (HTTP {error.code})") from None
        except OSError as error:
            raise SetupError(f"could not reach Semaphore ({type(error).__name__})") from None
        return json.loads(content) if content else None

    def ensure(self, path, label, body):
        """The item called body["name"], created if it is missing."""
        for item in self.call("GET", path) or []:
            if item["name"] == body["name"]:
                print(f"  kept     {label} {body['name']}")
                return item
        item = self.call("POST", path, body)
        print(f"  created  {label} {body['name']}")
        return item


def configure(api, private_key, vault_password):
    """Create everything in the README's table. Returns (project, template, schedule)."""
    project = api.ensure("/projects", "project", {"name": "homelab", "alert": True, "max_parallel_tasks": 1})
    base = f"/project/{project['id']}"

    def ensure(kind, label, **body):
        return api.ensure(f"{base}/{kind}", label, {"project_id": project["id"], **body})

    # Semaphore adds this one to every new project.
    none = ensure("keys", "key", name="None", type="none")
    deploy = ensure(
        "keys", "key", name="deploy-key", type="ssh",
        ssh={"login": "root", "passphrase": "", "private_key": private_key},
    )
    password = ensure(
        "keys", "key", name="vault-password", type="login_password",
        login_password={"login": "", "password": vault_password},
    )
    repository = ensure(
        "repositories", "repository", name="homelab", git_url="https://github.com/davegallant/homelab.git",
        git_branch="main", ssh_key_id=none["id"],
    )
    inventory = ensure(
        "inventory", "inventory", name="managed hosts", type="file",
        inventory="ansible/inventory-semaphore", ssh_key_id=deploy["id"],
    )
    variables = ensure(
        "environment", "variable group", name="ansible", json="{}",
        env=json.dumps({"ANSIBLE_HOST_KEY_CHECKING": "True"}),
    )
    template = ensure(
        "templates", "template", name="nightly", app="ansible", playbook="ansible/nightly.yml",
        inventory_id=inventory["id"], repository_id=repository["id"], environment_ids=[variables["id"]],
        vaults=[{"vault_key_id": password["id"], "type": "password"}], suppress_success_alerts=True,
        # Diff would write rendered secrets to the task log.
        task_params={"hide_diff": True, "allow_override_limit": True},
    )
    schedule = ensure(
        "schedules", "schedule", name="nightly", template_id=template["id"], cron_format="30 5 * * *",
        active=True, task_params={"params": {"dry_run": True}},
    )
    # The list of schedules leaves out task_params.
    return project, template, api.call("GET", f"{base}/schedules/{schedule['id']}")


def check_run(api, project, template, pause=10):
    """Start a check-only run and wait for it. Returns its final status."""
    tasks = f"/project/{project['id']}/tasks"
    task = api.call("POST", tasks, {"template_id": template["id"], "params": {"dry_run": True}})
    print(f"\nRunning: {api.url}/project/{project['id']}/templates/{template['id']}/tasks")
    status = None
    while status not in FINISHED:
        time.sleep(pause)
        latest = api.call("GET", f"{tasks}/{task['id']}")["status"]
        if latest != status:
            print(f"  {latest}")
        status = latest
    return status


def read_private_key(path, expected):
    """The deploy key, once it is known to match semaphore_public_key."""
    if not path.is_file():
        raise SetupError(f"{path} is missing")
    result = subprocess.run(
        ["ssh-keygen", "-y", "-P", "", "-f", str(path)], capture_output=True, text=True, check=False
    )
    if result.returncode:
        raise SetupError(f"{path} cannot be read without a passphrase")
    if result.stdout.split()[:2] != expected.split()[:2]:
        raise SetupError(f"{path} does not match semaphore_public_key in vars.yaml")
    return path.read_text()


def main():
    if not sys.stdin.isatty():
        sys.exit("setup: run this in a terminal")
    menu = load_vault_menu()
    settings = yaml.safe_load((REPO / "ansible/group_vars/all/vars.yaml").read_text())
    private_key = read_private_key(KEY_FILE, settings["semaphore_public_key"])

    vault = menu.unlock()
    try:
        values = menu.parse(vault.decrypt(menu.VAULT.read_bytes()).decode())
    except AnsibleVaultError:
        sys.exit("setup: the password does not open secrets.yaml")
    vault_password = vault.secrets[0][1].bytes.decode()

    api = Semaphore(URL)
    api.call("POST", "/auth/login", {"auth": USER, "password": values["semaphore_admin_password"]})
    print(f"\nSetting up {URL}")
    project, template, schedule = configure(api, private_key, vault_password)
    dry = ((schedule.get("task_params") or {}).get("params") or {}).get("dry_run")
    print(f"\nEvery night at 05:30: {'check only, changes nothing' if dry else 'DEPLOYS CHANGES'}")

    if not menu.yes("\nStart a check-only run on the six hosts now?"):
        print(f"Keeping {KEY_FILE} until a run has worked. Run this again to do that.")
        return
    status = check_run(api, project, template)
    if status != "success":
        sys.exit(f"setup: the run ended with '{status}'. See its log at the link above. {KEY_FILE} was kept.")
    print("The run worked.")
    if menu.yes(f"Delete {KEY_FILE} and its .pub? Semaphore has its own copy."):
        KEY_FILE.unlink()
        KEY_FILE.with_name(KEY_FILE.name + ".pub").unlink(missing_ok=True)
        print("Deleted.")


if __name__ == "__main__":
    try:
        main()
    except (SetupError, OSError) as error:
        sys.exit(f"setup: {error}")
    except (KeyboardInterrupt, EOFError):
        sys.exit("\nsetup: stopped. Run it again to continue.")
