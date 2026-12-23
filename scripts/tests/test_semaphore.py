"""Tests for Semaphore's nightly run: which hosts it may reach, and how."""
import re
import unittest
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parents[2]
ANSIBLE = REPO / "ansible"
MANUAL = {"adguard-home", "gatus", "vps", "semaphore"}


class SemaphoreTest(unittest.TestCase):
    def setUp(self):
        self.vars = yaml.safe_load((ANSIBLE / "group_vars/all/vars.yaml").read_text())
        self.managed = self.vars["semaphore_managed_hosts"]
        self.nightly = yaml.safe_load((ANSIBLE / "nightly.yml").read_text())

    def test_nightly_runs_exactly_the_managed_hosts_in_order(self):
        imports = [play["import_playbook"] for play in self.nightly[:-1]]
        self.assertEqual(imports, [f"playbooks/{host}/main.yml" for host in self.managed])
        self.assertEqual(self.managed[-1], "gotify")

    def test_no_manual_host_is_managed(self):
        self.assertEqual(set(self.managed) & MANUAL, set())

    def test_heartbeat_is_the_last_play(self):
        self.assertEqual(self.nightly[-1]["hosts"], "localhost")
        self.assertIn("semaphore_nightly/external", str(self.nightly[-1]))

    def test_inventory_and_known_hosts_match(self):
        inventory = (ANSIBLE / "inventory-semaphore").read_text()
        hosts = dict(re.findall(r"^([\w-]+) ansible_host=(\S+)$", inventory, re.M))
        self.assertEqual(sorted(hosts), sorted(self.managed))
        known = (ANSIBLE / "playbooks/semaphore/known_hosts").read_text().splitlines()
        self.assertEqual(sorted(line.split()[0] for line in known), sorted(hosts.values()))

    def test_access_is_limited_to_semaphores_address(self):
        tasks = yaml.safe_load((ANSIBLE / "roles/semaphore_access/tasks/main.yml").read_text())
        key = tasks[0]["ansible.posix.authorized_key"]
        self.assertEqual(key["key_options"], 'from="{{ semaphore_lan_ip }}"')
        self.assertEqual(tasks[1]["community.general.ufw"]["from_ip"], "{{ semaphore_lan_ip }}")

    def test_host_keys_are_checked(self):
        config = (ANSIBLE / "playbooks/semaphore/ssh.conf").read_text()
        self.assertIn("StrictHostKeyChecking yes", config)

    def test_ui_is_not_published(self):
        compose = (ANSIBLE / "playbooks/semaphore/docker-compose.yml").read_text()
        self.assertIn('"127.0.0.1:3000:3000"', compose)
        self.assertNotIn("newt", compose)

    def test_foreman_never_merges_semaphore_changes(self):
        play = yaml.safe_load((ANSIBLE / "playbooks/foreman/main.yml").read_text())[0]
        for path in ("ansible/nightly.yml", "ansible/inventory-semaphore",
                     "ansible/playbooks/semaphore/", "ansible/roles/semaphore_access/"):
            self.assertIn(path, play["vars"]["foreman_protected_paths"])
        self.assertRegex("semaphoreui/semaphore", play["vars"]["foreman_protected_pattern"])


if __name__ == "__main__":
    unittest.main()
