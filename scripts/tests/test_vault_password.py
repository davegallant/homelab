"""Tests for ansible/vault-password.sh with stub Bitwarden and dialog tools.

PATH holds only the stubs and the few tools the script needs, and each run gets
its own session without a controlling terminal (or with a private pty), so
neither the real bw nor a real password prompt can be reached.
"""

import fcntl
import os
import pty
import select
import shutil
import subprocess
import tempfile
import termios
import threading
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "ansible" / "vault-password.sh"
BASH = shutil.which("bash")

STUBS = {
    "uname": 'echo "${STUB_UNAME:-Linux}"',
    "osascript": """
echo osascript >>"$STUB_LOG"
echo master
""",
    # Keeps one password as hex in $STUB_KEYCHAIN.
    "security": """
echo "security $*" >>"$STUB_LOG"
case "$1" in
  -i)
    read -r LINE
    [[ -z "${STUB_KEYCHAIN_LOCKED:-}" ]] || exit 1
    printf '%s' "${LINE##*-X }" >"$STUB_KEYCHAIN"
    ;;
  find-generic-password)
    [[ -s "$STUB_KEYCHAIN" ]] || exit 44
    HEX="$(<"$STUB_KEYCHAIN")"
    while [[ -n "$HEX" ]]; do printf "\\\\x${HEX:0:2}"; HEX="${HEX:2}"; done
    echo
    ;;
  delete-generic-password) [[ -s "$STUB_KEYCHAIN" ]] && : >"$STUB_KEYCHAIN" ;;
esac
""",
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


def drain(master, done):
    """Discard terminal output: macOS blocks the script's exit until it is read."""
    while not done.is_set():
        if select.select([master], [], [], 0.05)[0]:
            try:
                os.read(master, 1024)
            except OSError:
                return


class VaultPasswordTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        for tool in ("env", "od", "tr"):
            (self.bin / tool).symlink_to(shutil.which(tool))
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
            done = threading.Event()
            reader = threading.Thread(target=drain, args=(master, done), daemon=True)
            reader.start()
            # Cleanups run last-in first-out: stop reading before closing the pty.
            self.addCleanup(reader.join)
            self.addCleanup(done.set)
            options["preexec_fn"] = lambda: fcntl.ioctl(slave, termios.TIOCSCTTY, 0)
            options["pass_fds"] = (slave,)
        result = subprocess.run(
            [BASH, str(SCRIPT), *args],
            env={
                "PATH": str(self.bin),
                "HOME": str(self.root),
                "DISPLAY": ":stub",
                "STUB_LOG": str(self.log),
                "STUB_KEYCHAIN": str(self.root / "keychain"),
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


    FIND = "security find-generic-password -a ansible-vault -s homelab ansible vault -w"

    def test_macos_saves_to_the_keychain_then_stops_asking(self):
        first, calls = self.run_script(STUB_UNAME="Darwin")
        self.assertEqual((first.returncode, first.stdout, first.stderr), (0, "vault-secret\n", ""))
        self.assertEqual(
            calls,
            [self.FIND, "osascript", UNLOCK, f"{GET} --session session", "bw lock", "security -i", self.FIND],
        )
        second, calls = self.run_script(STUB_UNAME="Darwin")
        self.assertEqual((second.returncode, second.stdout), (0, "vault-secret\n"))
        self.assertEqual(calls, [self.FIND])

    def test_macos_run_uses_the_keychain(self):
        self.run_script(STUB_UNAME="Darwin")
        result, calls = self.run_script("--run", "cmd", STUB_UNAME="Darwin")
        self.assertEqual(result.returncode, 7)
        self.assertEqual(calls, [self.FIND, "cmd  password=vault-secret session="])

    def test_macos_forget_asks_again(self):
        self.run_script(STUB_UNAME="Darwin")
        self.assertEqual(self.run_script("--forget", STUB_UNAME="Darwin")[0].returncode, 0)
        self.assertIn("osascript", self.run_script(STUB_UNAME="Darwin")[1])

    def test_macos_keychain_failure_still_returns_the_password(self):
        result, _ = self.run_script(STUB_UNAME="Darwin", STUB_KEYCHAIN_LOCKED="1")
        self.assertEqual((result.returncode, result.stdout), (0, "vault-secret\n"))
        self.assertIn("could not save the password in the login keyring", result.stderr)

    def test_macos_failed_unlock_saves_nothing(self):
        result, calls = self.run_script(STUB_UNAME="Darwin", STUB_UNLOCK_FAILS="1")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertNotIn("security -i", calls)

    LOOKUP = "secret-tool lookup account ansible-vault service homelab ansible vault"

    def add_secret_tool(self):
        """Install secret-tool, which the other Linux tests run without."""
        (self.bin / "timeout").symlink_to(shutil.which("timeout"))
        stub = self.bin / "secret-tool"
        stub.write_text(f"#!{BASH}\n" + """
echo "secret-tool $*" >>"$STUB_LOG"
case "$1" in
  store)
    [[ -z "${STUB_KEYCHAIN_LOCKED:-}" ]] || exit 1
    IFS= read -r -d '' VALUE || true
    printf '%s' "$VALUE" >"$STUB_KEYCHAIN"
    ;;
  lookup) [[ -s "$STUB_KEYCHAIN" ]] && printf '%s' "$(<"$STUB_KEYCHAIN")" ;;
  clear) : >"$STUB_KEYCHAIN" ;;
esac
""")
        stub.chmod(0o755)

    def test_linux_saves_to_the_wallet_then_stops_asking(self):
        self.add_secret_tool()
        first, calls = self.run_script()
        self.assertEqual((first.returncode, first.stdout, first.stderr), (0, "vault-secret\n", ""))
        store = "secret-tool store --label=homelab ansible vault account ansible-vault service homelab ansible vault"
        self.assertEqual(calls, [self.LOOKUP, *UNLOCKED_GET, store, self.LOOKUP])
        second, calls = self.run_script()
        self.assertEqual((second.returncode, second.stdout), (0, "vault-secret\n"))
        self.assertEqual(calls, [self.LOOKUP])

    def test_linux_forget_asks_again(self):
        self.add_secret_tool()
        self.run_script()
        self.assertIn("Deleted", self.run_script("--forget")[0].stderr)
        self.assertIn("No saved copy", self.run_script("--forget")[0].stderr)
        self.assertIn("zenity", self.run_script()[1])

    def test_linux_unusable_wallet_still_returns_the_password(self):
        self.add_secret_tool()
        result, _ = self.run_script(STUB_KEYCHAIN_LOCKED="1")
        self.assertEqual((result.returncode, result.stdout), (0, "vault-secret\n"))
        self.assertIn("could not save", result.stderr)

    def test_linux_without_a_desktop_skips_the_wallet(self):
        self.add_secret_tool()
        _, calls = self.run_script(DISPLAY="", BW_SESSION="existing")
        self.assertEqual(calls, [GET])


if __name__ == "__main__":
    unittest.main()
