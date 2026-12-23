"""Tests for ansible/vault-password.sh with stub Bitwarden and dialog tools.

PATH holds only the stubs and the few tools the script needs, and each run gets
its own session without a controlling terminal (or with a private pty), so
neither the real bw nor a real password prompt can be reached.
"""

import fcntl
import os
import pty
import shutil
import subprocess
import tempfile
import termios
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible" / "vault-password.sh"
BASH = shutil.which("bash")

STUBS = {
    "uname": "echo Linux",
    "zenity": """
echo zenity >>"$STUB_LOG"
[[ -z "${STUB_CANCEL:-}" ]] || exit 1
echo master
""",
    "bw": """
echo "bw $*" >>"$STUB_LOG"
case "$1" in
  unlock)
    [[ "$BW_PASSWORD" == master && -z "${STUB_UNLOCK_FAILS:-}" ]] || exit 1
    [[ -n "${STUB_EMPTY_SESSION:-}" ]] || echo session
    ;;
  get)
    [[ -z "${STUB_GET_FAILS:-}" ]] || exit 1
    [[ "$*" == *"--session session" || "${BW_SESSION:-}" == existing ]] || exit 1
    [[ -n "${STUB_GET_EMPTY:-}" ]] || echo vault-secret
    ;;
esac
""",
    "cmd": """
echo "cmd $* password=${HOMELAB_VAULT_PASSWORD:-} session=${BW_SESSION:-}" >>"$STUB_LOG"
exit 7
""",
}

GET = "bw get password homelab ansible vault"
UNLOCK = "bw unlock --raw --passwordenv BW_PASSWORD"
UNLOCKED_GET = ["zenity", UNLOCK, f"{GET} --session session", "bw lock"]


class VaultPasswordTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        (self.bin / "env").symlink_to(shutil.which("env"))
        for name, body in STUBS.items():
            stub = self.bin / name
            stub.write_text(f"#!{BASH}\n{body}")
            stub.chmod(0o755)
        self.log = self.root / "log"

    def run_script(self, *args, typed=None, **env):
        """Return (result, calls); typed answers a private terminal's prompt."""
        self.log.write_text("")
        options = {"start_new_session": True}
        if typed is not None:
            master, slave = pty.openpty()
            self.addCleanup(os.close, master)
            self.addCleanup(os.close, slave)
            os.write(master, typed)
            options["preexec_fn"] = lambda: fcntl.ioctl(slave, termios.TIOCSCTTY, 0)
            options["pass_fds"] = (slave,)
        result = subprocess.run(
            [BASH, str(SCRIPT), *args],
            env={
                "PATH": str(self.bin),
                "HOME": str(self.root),
                "DISPLAY": ":stub",
                "STUB_LOG": str(self.log),
                **env,
            },
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=20,
            check=False,
            **options,
        )
        return result, self.log.read_text().splitlines()

    def assert_fails(self, message, calls, **kwargs):
        for args in ((), ("--run", "cmd")):
            with self.subTest(args=args):
                result, actual = self.run_script(*args, **kwargs)
                self.assertEqual(actual, calls)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")
                self.assertIn(f"vault-password: {message}", result.stderr)

    def test_cancelled_dialog(self):
        self.assert_fails("Bitwarden unlock cancelled", ["zenity"], STUB_CANCEL="1")

    def test_empty_answer_on_terminal(self):
        self.assert_fails("Bitwarden unlock cancelled", [], typed=b"\n")

    def test_end_of_input_on_terminal(self):
        self.assert_fails("Bitwarden unlock cancelled", [], typed=b"\x04")

    def test_no_terminal_or_desktop(self):
        self.assert_fails("Bitwarden is locked", [], DISPLAY="")

    def test_failed_unlock(self):
        self.assert_fails(
            "Bitwarden unlock failed", ["zenity", UNLOCK], STUB_UNLOCK_FAILS="1"
        )

    def test_unlock_without_session_locks_again(self):
        self.assert_fails(
            "Bitwarden unlock failed",
            ["zenity", UNLOCK, "bw lock"],
            STUB_EMPTY_SESSION="1",
        )

    def test_failed_get_locks_again(self):
        self.assert_fails("could not read", UNLOCKED_GET, STUB_GET_FAILS="1")

    def test_empty_password_locks_again(self):
        self.assert_fails("could not read", UNLOCKED_GET, STUB_GET_EMPTY="1")

    def test_existing_session_stays_unlocked_on_failure(self):
        for failure in ("STUB_GET_FAILS", "STUB_GET_EMPTY"):
            with self.subTest(failure=failure):
                self.assert_fails(
                    "could not read", [GET], BW_SESSION="existing", **{failure: "1"}
                )

    def test_prints_password_and_locks(self):
        result, calls = self.run_script()
        self.assertEqual((result.returncode, result.stdout), (0, "vault-secret\n"))
        self.assertEqual(calls, UNLOCKED_GET)

    def test_terminal_unlock(self):
        result, calls = self.run_script(typed=b"master\n")
        self.assertEqual((result.returncode, result.stdout), (0, "vault-secret\n"))
        self.assertEqual(calls, UNLOCKED_GET[1:])

    def test_run_locks_before_command_and_keeps_its_status(self):
        result, calls = self.run_script("--run", "cmd", "arg")
        self.assertEqual(result.returncode, 7)
        self.assertEqual(
            calls, [*UNLOCKED_GET, "cmd arg password=vault-secret session="]
        )

    def test_existing_session_is_used_and_hidden_from_command(self):
        result, calls = self.run_script("--run", "cmd", BW_SESSION="existing")
        self.assertEqual(result.returncode, 7)
        self.assertEqual(calls, [GET, "cmd  password=vault-secret session="])

    def test_password_in_environment_skips_bitwarden(self):
        result, calls = self.run_script(HOMELAB_VAULT_PASSWORD="given")
        self.assertEqual((result.returncode, result.stdout), (0, "given\n"))
        self.assertEqual(calls, [])
        _, calls = self.run_script("--run", "cmd", HOMELAB_VAULT_PASSWORD="given")
        self.assertEqual(calls, ["cmd  password=given session="])


if __name__ == "__main__":
    unittest.main()
