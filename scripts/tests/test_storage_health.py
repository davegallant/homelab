import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/proxmox/storage-health.sh"


class StorageHealthTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        self.sent = self.dir / "sent"
        (self.dir / "bin").mkdir()
        (self.dir / "nvme0").touch()
        self.stub("lvs", 'cat "$FAKE/pools"')
        self.stub("smartctl", 'cat "$FAKE/smart"; exit 4')
        self.stub("hostname", "echo pve-test")
        self.stub("notify", '[ ! -e "$FAKE/down" ] || exit 1\n'
                  'echo "$GOTIFY_PRIORITY|$SMARTD_SUBJECT|$SMARTD_FULLMESSAGE" >>"$FAKE/sent"')
        self.pool(20)
        self.wear(9)

    def stub(self, name, body):
        path = self.dir / "bin" / name
        path.write_text(f"#!/usr/bin/env bash\n{body}\n")
        path.chmod(0o755)

    def pool(self, data, meta=1):
        (self.dir / "pools").write_text(f"  pve data {data}.50 {meta}.20\n")

    def wear(self, used):
        (self.dir / "smart").write_text(
            '{"model_name":"M 1","serial_number":"S 1",'
            f'"nvme_smart_health_information_log":{{"percentage_used":{used}}}}}')

    def run_script(self):
        """Run once; return (exit status, messages sent by this run)."""
        self.sent.write_text("")
        env = dict(os.environ, FAKE=str(self.dir), STATE_DIR=str(self.dir / "state"),
                   NOTIFY=str(self.dir / "bin/notify"), NVME_GLOB=str(self.dir / "nvme[0-9]"),
                   PATH=f"{self.dir / 'bin'}:{os.environ['PATH']}")
        result = subprocess.run(["bash", str(SCRIPT)], env=env, capture_output=True, text=True)
        return result.returncode, self.sent.read_text().splitlines()

    def test_healthy_is_silent(self):
        self.assertEqual(self.run_script(), (0, []))

    def test_pool_warns_once_per_level_and_again_after_draining(self):
        self.pool(86)
        status, sent = self.run_script()
        self.assertEqual((status, len(sent)), (0, 1))
        self.assertTrue(sent[0].startswith("8|Storage pool pve/data on pve-test is 86% full|"))
        self.assertEqual(self.run_script(), (0, []))
        self.pool(96)
        self.assertTrue(self.run_script()[1][0].startswith("10|"))
        self.pool(50)
        self.assertEqual(self.run_script(), (0, []))
        self.pool(86)
        self.assertEqual(len(self.run_script()[1]), 1)

    def test_full_metadata_warns(self):
        self.pool(10, meta=91)
        self.assertIn("91% full", self.run_script()[1][0])

    def test_wear_warns_once_per_level(self):
        self.wear(70)
        self.assertIn("used 70% of its rated life", self.run_script()[1][0])
        self.wear(79)
        self.assertEqual(self.run_script(), (0, []))
        self.wear(80)
        self.assertEqual(len(self.run_script()[1]), 1)

    def test_failed_push_is_retried(self):
        self.pool(86)
        (self.dir / "down").touch()
        self.assertEqual(self.run_script(), (1, []))
        (self.dir / "down").unlink()
        status, sent = self.run_script()
        self.assertEqual((status, len(sent)), (0, 1))

    def test_missing_readings_warn_once(self):
        (self.dir / "pools").write_text("")
        (self.dir / "smart").write_text("not json")
        status, sent = self.run_script()
        self.assertEqual((status, len(sent)), (1, 1))
        self.assertIn("thin pools", sent[0])
        self.assertIn("nvme0", sent[0])
        self.assertEqual(self.run_script(), (1, []))


if __name__ == "__main__":
    unittest.main()
