import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible/playbooks/proxmox/smartd-gotify.sh"
CURL = """#!/usr/bin/env bash
printf '%s\\n' "$@" >"$OUT/args"
for ARG in "$@"; do [[ "$ARG" != @* ]] || cat "${ARG#@}" >"$OUT/header"; done
"""


class SmartdGotifyTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        (self.root / "priv").mkdir()
        curl = self.root / "curl"
        curl.write_text(CURL)
        curl.chmod(0o755)

    def run_hook(self, public, private):
        (self.root / "notifications.cfg").write_text(public)
        (self.root / "priv/notifications.cfg").write_text(private)
        return subprocess.run(
            ["bash", str(SCRIPT)], capture_output=True, text=True, timeout=10,
            env={"PATH": f"{self.root}:{os.environ['PATH']}", "OUT": str(self.root),
                 "PVE_CONFIG_DIR": str(self.root), "SMARTD_SUBJECT": "SMART error",
                 "SMARTD_FULLMESSAGE": "@/etc/passwd\nsda is failing"},
        )

    def test_pushes_loudly_without_exposing_the_token(self):
        result = self.run_hook(
            "matcher: m\n\ttarget gotify\n\ngotify: other\n\tserver https://wrong\n\n"
            "gotify: gotify\n\tcomment x\n\tserver https://gotify.example/\n",
            "gotify: other\n\ttoken wrong\n\ngotify: gotify\n\ttoken s3cret\n",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        arguments = (self.root / "args").read_text()
        self.assertIn("https://gotify.example/message", arguments)
        self.assertIn("priority=10", arguments)
        self.assertIn("message=@/etc/passwd\nsda is failing", arguments)
        self.assertNotIn("s3cret", arguments)
        self.assertEqual((self.root / "header").read_text(), "X-Gotify-Key: s3cret\n")

    def test_missing_target_fails(self):
        result = self.run_hook("sendmail: mail-to-root\n", "")
        self.assertEqual(result.returncode, 1)
        self.assertFalse((self.root / "args").exists())


if __name__ == "__main__":
    unittest.main()
