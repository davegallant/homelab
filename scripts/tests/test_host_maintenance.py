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

    def prune(self, images, used=("app-new",), fail="none", **env):
        """images: (repository, tag, id, days since the pull, or None if unknown)."""
        listing = self.root / "images"
        listing.write_text("".join(f"{repo}|{tag}|sha256:{ident}|{ident}\n" for repo, tag, ident, _ in images))
        for _, _, ident, age in images:
            stamp = "0001-01-01 00:00:00" if age is None else time.strftime(
                "%Y-%m-%d %H:%M:%S", time.gmtime(time.time() - age * DAY))
            (self.root / f"pulled-{ident}").write_text(f"{stamp}.123 +0000 UTC\n")
        self.stub("docker", f"""case "$1 $2" in
"ps --all") printf '%s\\n' {" ".join(used)} ;;
"inspect --format") echo "$4" ;;
"image ls") cat "{listing}" ;;
"image inspect") cat "{self.root}/pulled-$5" ;;
"image rm") echo "$3" >>"$CALLS"; [ "$3" != "{fail}" ] ;;
*) exit 9 ;;
esac""")
        self.calls.write_text("")
        result = self.run_script("docker-image-prune.sh", **env)
        return result.returncode, self.calls.read_text().split(), result.stdout

    OLD_IMAGES = [
        ("app", "<none>", "app-new", 40), ("app", "<none>", "app-prev", 50),
        ("app", "<none>", "app-older", 60), ("app", "<none>", "app-recent-ish", 55),
        ("retired", "v1", "retired-1", 90), ("retired", "v2", "retired-2", 5),
        ("unknown", "v1", "unknown-1", None),
    ]

    def test_prune_keeps_used_rollback_and_recent_images(self):
        code, removed, _ = self.prune(self.OLD_IMAGES)
        self.assertEqual(code, 0)
        self.assertEqual(removed, ["app@sha256:app-recent-ish", "app@sha256:app-older", "retired:v1"])

    def test_prune_dry_run_removes_nothing(self):
        code, removed, output = self.prune(self.OLD_IMAGES, DRY_RUN="1")
        self.assertEqual((code, removed), (0, []))
        self.assertIn("would remove retired:v1", output)

    def test_prune_failure_is_reported_after_trying_the_rest(self):
        code, removed, _ = self.prune(self.OLD_IMAGES, fail="app@sha256:app-older")
        self.assertEqual(code, 1)
        self.assertIn("retired:v1", removed)

    def test_prune_stops_when_docker_is_down(self):
        self.stub("docker", "exit 1")
        self.assertNotEqual(self.run_script("docker-image-prune.sh").returncode, 0)

    def test_prune_without_images(self):
        self.assertEqual(self.prune([], used=())[:2], (0, []))


if __name__ == "__main__":
    unittest.main()
