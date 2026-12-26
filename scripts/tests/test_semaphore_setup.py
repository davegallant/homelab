"""Tests for ansible/playbooks/semaphore/setup.py, against a made-up Semaphore."""
import contextlib
import importlib.util
import io
import pathlib
import subprocess
import tempfile
import unittest
import urllib.error
from unittest import mock

REPO = pathlib.Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("semaphore_setup", REPO / "ansible/playbooks/semaphore/setup.py")
setup = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(setup)


class FakeSemaphore(setup.Semaphore):
    """Keeps items in memory. Like the real one, lists omit task_params."""

    def __init__(self):
        super().__init__("http://semaphore.invalid")
        self.items = {}
        self.posts = []

    def call(self, method, path, body=None):
        if method == "POST":
            self.posts.append(path)
            group = self.items.setdefault(path, [])
            group.append({**body, "id": len(group) + 1})
            if path == "/projects":
                self.items["/project/1/keys"] = [{"id": 1, "name": "None", "type": "none"}]
            return group[-1]
        parent, _, last = path.rpartition("/")
        if last.isdigit():
            return next(item for item in self.items[parent] if item["id"] == int(last))
        return [{k: v for k, v in item.items() if k != "task_params"} for item in self.items.get(path, [])]


def configure(api):
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        result = setup.configure(api, "PRIVATE", "VAULTPW")
    return result, output.getvalue()


class ConfigureTest(unittest.TestCase):
    def test_schedule_starts_check_only_and_diff_is_blocked(self):
        (_, template, schedule), _ = configure(FakeSemaphore())
        self.assertIs(schedule["task_params"]["params"]["dry_run"], True)
        self.assertIs(template["task_params"]["hide_diff"], True)

    def test_host_keys_are_checked(self):
        api = FakeSemaphore()
        configure(api)
        self.assertEqual(api.items["/project/1/environment"][0]["env"], '{"ANSIBLE_HOST_KEY_CHECKING": "True"}')

    def test_second_run_creates_nothing_and_still_reads_the_mode(self):
        api = FakeSemaphore()
        configure(api)
        api.posts.clear()
        (_, _, schedule), _ = configure(api)
        self.assertEqual(api.posts, [])
        self.assertIs(schedule["task_params"]["params"]["dry_run"], True)

    def test_prints_no_secret(self):
        _, output = configure(FakeSemaphore())
        self.assertNotIn("PRIVATE", output)
        self.assertNotIn("VAULTPW", output)

    def test_error_names_only_path_and_status(self):
        api = setup.Semaphore("http://semaphore.invalid")
        refused = urllib.error.HTTPError("u", 400, "VAULTPW", {}, io.BytesIO(b"VAULTPW"))
        self.addCleanup(refused.close)
        with mock.patch.object(api.opener, "open", side_effect=refused):
            with self.assertRaises(setup.SetupError) as caught:
                api.call("POST", "/project/1/keys", {"password": "VAULTPW"})
        self.assertEqual(str(caught.exception), "Semaphore refused POST /project/1/keys (HTTP 400)")


class PrivateKeyTest(unittest.TestCase):
    def test_only_the_matching_key_is_accepted(self):
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / "key"
            subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(path)], check=True)
            public = path.with_name("key.pub").read_text()
            self.assertEqual(setup.read_private_key(path, public), path.read_text())
            with self.assertRaisesRegex(setup.SetupError, "does not match"):
                setup.read_private_key(path, "ssh-ed25519 AAAA other")
            with self.assertRaisesRegex(setup.SetupError, "missing"):
                setup.read_private_key(path.with_name("absent"), public)


if __name__ == "__main__":
    unittest.main()
