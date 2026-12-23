"""Tests for scripts/vault-menu.py, on a made-up Vault."""
import contextlib
import importlib.util
import io
import pathlib
import tempfile
import unittest
from unittest import mock

from ansible.parsing.vault import VaultLib, VaultSecret

REPO = pathlib.Path(__file__).resolve().parents[2]
SAMPLE = """\
---
# Gotify
gotify_token: old-value # keep me
key: |
  line one
  line two

empty:
tokens:
  gatus: aaa
  # about upsnap
  upsnap: "bbb"

# The inventory
secret_inventory:
  - vars: [gotify_token, key]
    grants: >-
      two
      lines
    rotate: r
  - vars:
      - tokens
      - empty
    grants: g
    rotate: r

# trailing comment
last_token: zzz
"""


def load():
    spec = importlib.util.spec_from_file_location("vault_menu", REPO / "scripts/vault-menu.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class VaultMenuTest(unittest.TestCase):
    def setUp(self):
        self.menu = load()

    def test_change_keeps_everything_else(self):
        text = self.menu.set_value(SAMPLE, "gotify_token", 'new "quoted" #1 é')
        self.assertEqual(text, SAMPLE.replace("old-value", '"new \\"quoted\\" #1 é"'))

    def test_change_block_and_empty_values(self):
        text = self.menu.set_value(SAMPLE, "key", "a\nb\n")
        text = self.menu.set_value(text, "empty", "x")
        self.assertEqual(self.menu.parse(text)["key"], "a\nb\n")
        self.assertIn("# trailing comment\n", text)

    def test_group_entries(self):
        text = self.menu.set_value(SAMPLE, "tokens", "ccc", "upsnap")
        text = self.menu.add_entry(text, "tokens", "semaphore", "ddd")
        self.assertEqual(self.menu.parse(text)["tokens"], {"gatus": "aaa", "upsnap": "ccc", "semaphore": "ddd"})
        self.assertIn('"semaphore": "ddd"\n\n# The inventory', text)
        with self.assertRaises(self.menu.EditError):
            self.menu.add_entry(text, "tokens", "semaphore", "eee")
        flow = self.menu.add_entry("t: {a: b}\n", "t", "c", "d")
        self.assertEqual(self.menu.parse(flow), {"t": {"a": "b", "c": "d"}})

    def test_add_variable_with_inventory(self):
        text = self.menu.add_variable(SAMPLE, "new_token", "v", "grants: this", "rotate it")
        data = self.menu.parse(text)
        self.assertEqual(data["new_token"], "v")
        self.assertEqual(data["secret_inventory"][-1],
                         {"vars": ["new_token"], "grants": "grants: this", "rotate": "rotate it"})
        self.assertLess(text.index("new_token:"), text.index("# The inventory"))
        self.assertIn("\n\n# trailing comment\n", text)

    def test_add_when_inventory_is_first_or_file_lacks_a_newline(self):
        text = "secret_inventory:\n- vars: [a]\n  grants: g\n  rotate: r\na: b"
        data = self.menu.parse(self.menu.add_variable(text, "c", "d", "g", "r"))
        self.assertEqual((data["a"], data["c"], len(data["secret_inventory"])), ("b", "d", 2))

    def test_delete(self):
        text = self.menu.delete_variable(SAMPLE, "gotify_token")
        self.assertEqual(self.menu.parse(text)["secret_inventory"][0]["vars"], ["key"])
        text = self.menu.delete_variable(text, "tokens")
        text = self.menu.delete_variable(text, "empty")
        data = self.menu.parse(text)
        self.assertEqual(sorted(data), ["key", "last_token", "secret_inventory"])
        self.assertEqual(data["secret_inventory"], [{"vars": ["key"], "grants": "two lines", "rotate": "r"}])

    def test_describe(self):
        text = self.menu.describe(SAMPLE, "key", "grants", "one: line")
        self.assertEqual(self.menu.parse(text)["secret_inventory"][0]["grants"], "one: line")

    def test_templates_are_refused_without_showing_the_value(self):
        with self.assertRaises(self.menu.EditError) as caught:
            self.menu.set_value(SAMPLE, "gotify_token", "hunter2{{")
        self.assertNotIn("hunter2", str(caught.exception))

    def session(self, answers, change_on_disk=False):
        """Run the menu against an encrypted sample; return (output, data)."""
        vault = VaultLib([("default", VaultSecret(b"test"))])
        original = vault.encrypt(SAMPLE.encode(), secret=vault.secrets[0][1])
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / "secrets.yaml"
            path.write_bytes(original + (b"\n" if change_on_disk else b""))
            path.chmod(0o644)
            output = io.StringIO()
            with mock.patch("builtins.input", side_effect=answers), \
                    mock.patch("getpass.getpass", return_value="typed-secret"), \
                    mock.patch.object(self.menu, "lint", return_value=[]), \
                    mock.patch.object(self.menu.shutil, "which", return_value=None), \
                    contextlib.redirect_stdout(output):
                self.menu.menu(vault, SAMPLE, original, path)
            self.assertEqual([item.name for item in pathlib.Path(folder).iterdir()], ["secrets.yaml"])
            self.assertEqual(path.stat().st_mode & 0o777, 0o644)
            self.assertTrue(path.read_bytes().startswith(b"$ANSIBLE_VAULT;"))
            return output.getvalue(), self.menu.parse(vault.decrypt(path.read_bytes()).decode())

    ADD = ["1", "new_token", "1", "access", "rotate", ""]

    def test_session_adds_and_saves_without_printing_values(self):
        output, data = self.session(self.ADD + ["2", "tok", "4", "1", "semaphore", "3", "5", "7", "y"])
        self.assertEqual(data["new_token"], "typed-secret")
        self.assertRegex(data["tokens"]["semaphore"], r"^[0-9a-f]{64}$")
        for value in ("typed-secret", "old-value", "zzz", "line one", data["tokens"]["semaphore"]):
            self.assertNotIn(value, output)

    def test_session_discards_on_quit(self):
        _, data = self.session(self.ADD + ["8", "y"])
        self.assertNotIn("new_token", data)

    def test_delete_needs_the_name_typed(self):
        _, data = self.session(["4", "last_token", "yes", "8"])
        self.assertIn("last_token", data)

    def test_save_refuses_when_the_file_changed(self):
        output, data = self.session(self.ADD + ["7", "y", "8", "y"], change_on_disk=True)
        self.assertIn("changed on disk", output)
        self.assertNotIn("new_token", data)


if __name__ == "__main__":
    unittest.main()
