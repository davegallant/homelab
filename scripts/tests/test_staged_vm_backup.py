import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/proxmox/staged-vm-backup.sh"
NAME = "vzdump-qemu-142-2026_12_27-01_15_00"


class StagedVmBackupTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        for name in ("bin", "stage/dump", "nas/dump"):
            (self.dir / name).mkdir(parents=True)
        self.stub("mountpoint", '[ ! -e "$FAKE/unmounted" ]')
        self.stub("vzdump", 'echo "vzdump $*" >>"$FAKE/calls"; [ ! -e "$FAKE/dumpfails" ] || exit 1\n'
                  '[ "$1" != 999 ] || exit 1\n'
                  f'sleep 0.05; for s in .vma .vma.notes .log; do echo data >"$FAKE/stage/dump/{NAME}$s"; done')
        self.stub("rsync", '[ ! -e "$FAKE/copyfails" ] || { echo x >"${@: -1}"; exit 1; }\n'
                  'cp "${@: -2:1}" "${@: -1}"; [ ! -e "$FAKE/short" ] || : >"${@: -1}"')
        self.stub("pvesm", 'echo "pvesm $*" >>"$FAKE/calls"')
        old = self.dir / "stage/dump/vzdump-qemu-142-2026_12_26-01_15_00.vma"
        old.write_text("old")
        os.utime(old, (1, 1))

    def stub(self, name, body):
        path = self.dir / "bin" / name
        path.write_text(f"#!/usr/bin/env bash\n{body}\n")
        path.chmod(0o755)

    def run_script(self, *args):
        env = dict(os.environ, FAKE=str(self.dir), STAGE_PATH=str(self.dir / "stage"),
                   TARGET_PATH=str(self.dir / "nas"),
                   PATH=f"{self.dir / 'bin'}:{os.environ['PATH']}")
        return subprocess.run(["bash", str(SCRIPT), *args], env=env, capture_output=True, text=True).returncode

    def nas(self):
        return sorted(p.name for p in (self.dir / "nas/dump").iterdir())

    def calls(self):
        path = self.dir / "calls"
        return path.read_text() if path.exists() else ""

    def test_copies_only_the_new_dump_then_prunes(self):
        self.assertEqual(self.run_script("142"), 0)
        self.assertEqual(self.nas(), [f"{NAME}.log", f"{NAME}.vma", f"{NAME}.vma.notes"])
        self.assertIn("vzdump 142 --storage backup-staging", self.calls())
        self.assertIn("pvesm prune-backups proxmox-backups --keep-last 2 --type qemu --vmid 142", self.calls())

    def assert_fails_without_copy_or_prune(self, flag):
        (self.dir / flag).touch()
        self.assertNotEqual(self.run_script("142"), 0)
        self.assertEqual([n for n in self.nas() if n.endswith((".vma", ".partial"))], [])
        self.assertNotIn("pvesm", self.calls())

    def test_failed_dump(self):
        self.assert_fails_without_copy_or_prune("dumpfails")

    def test_failed_copy(self):
        self.assert_fails_without_copy_or_prune("copyfails")

    def test_short_copy(self):
        self.assert_fails_without_copy_or_prune("short")

    def test_unmounted_disk_stops_before_the_dump(self):
        self.assert_fails_without_copy_or_prune("unmounted")
        self.assertEqual(self.calls(), "")

    def test_dump_limit_can_be_set_per_vm(self):
        self.assertEqual(self.run_script("142:20480"), 0)
        self.assertIn("--bwlimit 20480 ", self.calls())

    def test_a_failed_vm_does_not_skip_the_next(self):
        self.assertNotEqual(self.run_script("999", "142"), 0)
        self.assertIn(f"{NAME}.vma", self.nas())

    def test_rejects_a_bad_vm_id(self):
        self.assertNotEqual(self.run_script("--all"), 0)
        self.assertEqual(self.calls(), "")


if __name__ == "__main__":
    unittest.main()
