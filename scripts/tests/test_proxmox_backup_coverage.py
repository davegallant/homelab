"""Every Talos node has exactly one backup, and none goes straight to NFS."""

import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def load(path):
    return yaml.safe_load((ROOT / path).read_text())


class ProxmoxBackupCoverageTest(unittest.TestCase):
    def setUp(self):
        proxmox = load("ansible/group_vars/proxmox/vars.yaml")
        self.nodes = load("kubernetes/cluster/vars.yaml")["talos_nodes"]
        self.nightly = set(proxmox["proxmox_nightly_backup"]["vmids"])
        self.staged = {
            host: {int(vm.split(":")[0]) for vm in vms}
            for host, vms in proxmox["proxmox_staged_vms"].items()
        }
        self.all_staged = set().union(*self.staged.values())

    def test_no_vm_is_in_both_jobs(self):
        self.assertEqual(self.nightly & self.all_staged, set())

    def test_every_talos_node_is_staged_on_its_host(self):
        for node in self.nodes:
            with self.subTest(node["name"]):
                self.assertIn(node["vmid"], self.staged[node["host"]])

    def test_truenas_is_not_backed_up_to_itself(self):
        self.assertNotIn(111, self.nightly | self.all_staged)


if __name__ == "__main__":
    unittest.main()
