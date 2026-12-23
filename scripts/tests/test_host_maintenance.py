"""Tests for the host_maintenance role's scripts."""
import os
import re
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
FILES = REPO / "ansible/roles/host_maintenance/files"
DAY = 86400


class HostMaintenanceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        self.calls = self.root / "calls"
        self.stub("systemctl", 'echo "$@" >>"$CALLS"; [ "$1" = list-units ] && printf "%s" "$FAILED"; exit 0')
        self.stub("curl", 'echo "curl $@" >>"$CALLS"')

    def stub(self, name, body):
        path = self.bin / name
        path.write_text(f"#!/bin/sh\n{body}\n")
        path.chmod(0o755)

    def touch(self, name, age_days=0):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.touch()
        stamp = time.time() - age_days * DAY
        os.utime(path, (stamp, stamp))
        return path

    def patched(self, stamp_age=0):
        self.touch("etc/apt/apt.conf.d/20auto-upgrades", 30)
        self.touch("var/lib/apt/periodic/unattended-upgrades-stamp", stamp_age)

    def run_script(self, name, **env):
        return subprocess.run(
            ["bash", str(FILES / name)], capture_output=True, text=True, check=False,
            env={"PATH": f"{self.bin}:{os.environ['PATH']}", "CALLS": str(self.calls), "FAILED": "",
                 "HOST_HEALTH_NAME": "testhost", "HOST_HEALTH_ROOT": str(self.root), **env})

    def health(self, **env):
        result = self.run_script("host-health.sh", **env)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def test_healthy(self):
        self.patched()
        self.touch("var/run/reboot-required", 2)
        self.assertEqual(self.health(), "host-health host=testhost status=OK\n")

    def test_unconfigured_patching(self):
        self.assertIn("status=FAIL reasons=\"unattended upgrades are not configured", self.health())

    def test_new_host_gets_grace_then_fails(self):
        # The config file keeps the package's build date, not the install date.
        self.touch("etc/apt/apt.conf.d/20auto-upgrades", 700)
        self.touch("var/lib/dpkg/info/unattended-upgrades.list", 1)
        self.assertIn("status=OK", self.health())
        self.touch("var/lib/dpkg/info/unattended-upgrades.list", 5)
        self.assertIn("have never run", self.health())

    def test_configured_without_the_package_fails(self):
        self.touch("etc/apt/apt.conf.d/20auto-upgrades", 1)
        self.assertIn("have never run", self.health())

    def test_stale_patching_and_reboot(self):
        self.patched(stamp_age=5)
        self.touch("var/run/reboot-required", 10)
        output = self.health()
        self.assertIn("last ran over 4 days ago", output)
        self.assertIn("reboot has been pending", output)

    def test_failed_units_and_ignore_list(self):
        self.patched()
        failed = "networking.service loaded failed failed x\nfoo.service loaded failed failed y\n"
        output = self.health(FAILED=failed, HOST_HEALTH_IGNORED_UNITS="networking.service")
        self.assertIn("foo.service failed", output)
        self.assertNotIn("networking.service", output)

    def test_gotify_only_on_failure(self):
        self.patched()
        env = {"HOST_HEALTH_GOTIFY_HEADER": "/h", "HOST_HEALTH_GOTIFY_URL": "https://g.example/"}
        self.health(**env)
        self.assertNotIn("curl", self.calls.read_text())
        self.health(FAILED="foo.service loaded failed failed y\n", **env)
        self.assertIn("https://g.example/message", self.calls.read_text())

    def reboot(self, flag=True, **env):
        path = self.root / "reboot-required"
        if flag:
            path.touch()
        result = self.run_script("host-reboot.sh", HOST_REBOOT_FLAG=str(path), **env)
        called = self.calls.read_text() if self.calls.exists() else ""
        return result.returncode, "reboot" in called

    def test_reboot_only_when_required(self):
        self.assertEqual(self.reboot(flag=False), (0, False))
        self.assertEqual(self.reboot(), (0, True))

    def test_no_reboot_while_peer_dns_is_down(self):
        self.stub("python3", "exit 1")
        self.assertEqual(self.reboot(HOST_REBOOT_REQUIRES_DNS="192.0.2.1"), (1, False))

    def test_reboot_when_peer_dns_answers(self):
        self.stub("python3", "exit 0")
        self.assertEqual(self.reboot(HOST_REBOOT_REQUIRES_DNS="192.0.2.1"), (0, True))

    def test_dns_hosts_never_update_on_the_same_day(self):
        variables = (REPO / "ansible/group_vars/all/vars.yaml").read_text()
        block = re.search(r"^host_update_days:\n((?:  .*\n)+)", variables, re.M).group(1)
        days = {host: set(re.findall(r"\d", value)) for host, value in re.findall(r"^  ([\w-]+): \[(.*)\]", block, re.M)}
        self.assertEqual(days["adguard-home"] & days["gatus"], set())
        self.assertEqual(days["adguard-home"] | days["gatus"], set("0123456"))

    def test_every_host_has_a_window_and_is_counted(self):
        inventory = (REPO / "ansible/inventory").read_text().split("[homelab]")[1].split("[")[0].split()
        variables = (REPO / "ansible/group_vars/all/vars.yaml").read_text()
        block = re.search(r"^host_reboot_windows:\n((?:  .*\n)+)", variables, re.M).group(1)
        self.assertEqual(sorted(re.findall(r"^  ([\w-]+):", block, re.M)), sorted(inventory))
        rules = (REPO / "kubernetes/apps/grafana/chart/provisioning/alerting/host-health.yaml").read_text()
        expected = int(re.search(r"less the VPS\.\n\s+- (\d+)", rules).group(1))
        self.assertEqual(expected, len(set(inventory) - {"vps"}))


if __name__ == "__main__":
    unittest.main()
