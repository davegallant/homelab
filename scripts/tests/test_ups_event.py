import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
PROXMOX = ROOT / "ansible/playbooks/proxmox"


class UpsEventTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        for name, body in (("notify", 'echo "$SMARTD_SUBJECT" >>"$FAKE/calls"; [ ! -e "$FAKE/pushfails" ]'),
                           ("systemctl", 'echo "systemctl $*" >>"$FAKE/calls"'), ("apcaccess", "echo 'BCHARGE : 99'")):
            path = self.dir / name
            path.write_text(f"#!/usr/bin/env bash\n{body}\n")
            path.chmod(0o755)
        self.config = self.dir / "apcupsd.conf"
        self.config.write_text("UPSTYPE usb\n")

    def event(self, name, **extra):
        script = self.dir / name
        shutil.copy(PROXMOX / "ups-event.sh", script)
        env = dict(os.environ, FAKE=str(self.dir), UPS_CONFIG=str(self.config), NOTIFY=str(self.dir / "notify"),
                   PATH=f"{self.dir}:{os.environ['PATH']}", **extra)
        code = subprocess.run(["bash", str(script), "ups"], env=env, capture_output=True).returncode
        calls = self.dir / "calls"
        return code, calls.read_text() if calls.exists() else ""

    def test_power_out(self):
        self.assertEqual(self.event("onbattery"), (0, "Power is out\n"))

    def test_power_back_wakes_the_other_host(self):
        code, calls = self.event("offbattery")
        self.assertEqual(code, 0)
        self.assertIn("Power is back", calls)
        self.assertIn("start --no-block ups-wake-peer.service", calls)

    def test_a_test_alert_does_not_wake_the_other_host(self):
        self.assertEqual(self.event("offbattery", ALERT_PREFIX="TEST: "), (0, "TEST: Power is back\n"))

    def test_network_client_reports_only_its_shutdown(self):
        self.config.write_text("UPSTYPE net\n")
        self.assertEqual(self.event("onbattery"), (0, ""))
        self.assertIn("is shutting down", self.event("doshutdown")[1])

    def test_failed_push_never_blocks_the_shutdown(self):
        (self.dir / "pushfails").touch()
        self.assertEqual(self.event("doshutdown")[0], 0)

    def test_the_usb_host_shuts_down_last(self):
        ups = yaml.safe_load((ROOT / "ansible/group_vars/proxmox/vars.yaml").read_text())["proxmox_ups"]
        last = ups["shutdown"].pop(ups["usb_host"])
        for host in ups["shutdown"].values():
            self.assertGreaterEqual(last["seconds_on_battery"] - host["seconds_on_battery"], 180)
            self.assertLess(last["minutes_left"], host["minutes_left"])
            self.assertLess(last["percent_left"], host["percent_left"])


if __name__ == "__main__":
    unittest.main()
