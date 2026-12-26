import os
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/proxmox/backup-check.sh"


class BackupCheckTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        for name in ("bin", "nas/dump", "nodes/a/qemu-server", "nodes/b/lxc"):
            (self.dir / name).mkdir(parents=True)
        self.stub("mountpoint", '[ ! -e "$FAKE/unmounted" ]')
        self.stub("notify", '[ ! -e "$FAKE/pushfails" ] || exit 1\n'
                  'printf "%s\\n%s\\n" "$SMARTD_SUBJECT" "$SMARTD_FULLMESSAGE" >"$FAKE/alert"')
        (self.dir / "nodes/a/qemu-server/142.conf").write_text("name: cp\n[old]\nname: wrong\n")
        (self.dir / "nodes/b/lxc/100.conf").write_text("hostname: box\n")

    def stub(self, name, body):
        path = self.dir / "bin" / name
        path.write_text(f"#!/usr/bin/env bash\n{body}\n")
        path.chmod(0o755)

    def dump(self, name, hours, size=1000):
        path = self.dir / "nas/dump" / name
        path.write_bytes(b"x" * size)
        when = time.time() - hours * 3600
        os.utime(path, (when, when))

    def check(self, *ids):
        env = dict(os.environ, FAKE=str(self.dir), TARGET_PATH=str(self.dir / "nas"),
                   NODES_DIR=str(self.dir / "nodes"), NOTIFY=str(self.dir / "bin/notify"),
                   PATH=f"{self.dir / 'bin'}:{os.environ['PATH']}")
        code = subprocess.run(["bash", str(SCRIPT), *ids], env=env, capture_output=True).returncode
        alert = self.dir / "alert"
        return code, alert.read_text() if alert.exists() else ""

    def test_recent_backups_are_quiet(self):
        self.dump("vzdump-qemu-142-2026_12_27-01_15_00.vma", 5)
        self.dump("vzdump-qemu-142-2026_12_26-01_15_00.vma", 29)
        self.dump("vzdump-lxc-100-2026_12_27-02_00_00.tar.zst", 5)
        self.assertEqual(self.check("142", "100"), (0, ""))

    def test_backup_from_the_night_before_is_too_old(self):
        self.dump("vzdump-qemu-142-2026_12_26-05_00_00.vma", 26)
        code, alert = self.check("142")
        self.assertEqual(code, 0)
        self.assertIn("142 (cp): newest backup is 26 hours old", alert)

    def test_logs_partials_and_other_guests_do_not_count(self):
        for name in ("vzdump-lxc-100-2026_12_27-02_00_00.log", "vzdump-lxc-1001-2026_12_27-02_00_00.tar",
                     ".vzdump-lxc-100-2026_12_27-02_00_00.tar.partial", "vzdump-lxc-100-2026_12_27-02_00_00.tar.dat"):
            self.dump(name, 1)
        self.assertIn("100 (box): no backup", self.check("100")[1])

    def test_shrunken_backup(self):
        self.dump("vzdump-qemu-142-2026_12_27-01_15_00.vma", 5, 600)
        self.dump("vzdump-qemu-142-2026_12_26-01_15_00.vma", 29, 1000)
        self.assertIn("142 (cp): newest backup is 60% of the previous size", self.check("142")[1])

    def test_unmounted_share(self):
        (self.dir / "unmounted").touch()
        self.assertIn("not mounted", self.check("142")[1])

    def test_failed_push_fails_the_unit(self):
        (self.dir / "pushfails").touch()
        self.assertNotEqual(self.check("142")[0], 0)


if __name__ == "__main__":
    unittest.main()
