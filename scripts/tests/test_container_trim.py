import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/proxmox/container-trim.sh"
LISTING = """VMID       Status     Lock         Name
103        running                 bedrock
109        stopped                 mullvad
112        running    backup       semaphore
"""


class ContainerTrimTest(unittest.TestCase):
    def run_script(self, listing=LISTING, fail="none", list_status=0):
        """Return (exit status, containers trimmed)."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "list").write_text(listing)
            (root / "calls").touch()
            pct = root / "pct"
            pct.write_text(f"""#!/bin/sh
if [ "$1" = list ]; then cat "{root}/list"; exit {list_status}; fi
echo "$2" >>"{root}/calls"
[ "$2" != "{fail}" ]
""")
            pct.chmod(0o755)
            result = subprocess.run(["bash", str(SCRIPT)], capture_output=True, text=True, check=False,
                                    env=dict(os.environ, PATH=f"{root}:{os.environ['PATH']}"))
            return result.returncode, (root / "calls").read_text().split()

    def test_trims_only_running_containers(self):
        self.assertEqual(self.run_script(), (0, ["103", "112"]))

    def test_a_failure_does_not_stop_the_rest(self):
        self.assertEqual(self.run_script(fail="103"), (1, ["103", "112"]))

    def test_no_containers(self):
        self.assertEqual(self.run_script(listing=LISTING.splitlines()[0] + "\n"), (0, []))

    def test_unreadable_list_fails(self):
        self.assertEqual(self.run_script(list_status=1), (1, []))


if __name__ == "__main__":
    unittest.main()
