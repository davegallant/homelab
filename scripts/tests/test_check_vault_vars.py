import datetime
import importlib.util
import pathlib
import unittest


REPO = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = REPO / "scripts" / "check-vault-vars.py"


def load_checker():
    spec = importlib.util.spec_from_file_location("check_vault_vars", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def entry(*names, rotated="unknown"):
    return {"vars": list(names), "grants": "g", "rotate": "r", "rotated": rotated}


class CheckTests(unittest.TestCase):
    def setUp(self):
        self.checker = load_checker()

    def check(self, vault, entries, tokens):
        return self.checker.check(set(vault), entries, set(tokens))

    def test_listed_and_referenced_vars_pass(self):
        self.assertEqual(
            self.check(["a_token", "b_key"], [entry("a_token"), entry("b_key", rotated=datetime.date(2026, 1, 2))], ["a_token", "b_key"]),
            [],
        )

    def test_unlisted_vault_var_fails(self):
        problems = self.check(["a_token", "b_key"], [entry("a_token")], ["a_token", "b_key"])
        self.assertEqual(problems, ["b_key: in the Vault but not in the inventory"])

    def test_unlisted_unreferenced_var_is_reported_once(self):
        problems = self.check(["a_token", "dead_key"], [entry("a_token")], ["a_token"])
        self.assertEqual(problems, ["dead_key: unlisted and unreferenced; revoke and delete it, or list it with used_outside_repo"])

    def test_stale_inventory_var_fails(self):
        problems = self.check(["a_token"], [entry("a_token", "gone_key")], ["a_token"])
        self.assertEqual(problems, ["gone_key: in the inventory but not in the Vault"])

    def test_unreferenced_vault_var_fails(self):
        problems = self.check(["a_token"], [entry("a_token")], [])
        self.assertEqual(problems, ["a_token: not referenced in the repo; set used_outside_repo if used elsewhere, otherwise revoke and delete it"])

    def test_var_used_outside_repo_needs_no_reference(self):
        item = entry("restic_password")
        item["used_outside_repo"] = "TrueNAS restic jobs; only copy"
        self.assertEqual(self.check(["restic_password"], [item], []), [])

    def test_used_outside_repo_must_say_where(self):
        item = entry("restic_password")
        item["used_outside_repo"] = ""
        self.assertEqual(
            self.check(["restic_password"], [item], []),
            [
                "inventory entry 1: used_outside_repo must say where the value is used",
                "restic_password: not referenced in the repo; set used_outside_repo if used elsewhere, otherwise revoke and delete it",
            ],
        )

    def test_duplicate_inventory_var_fails(self):
        problems = self.check(["a_token"], [entry("a_token"), entry("a_token")], ["a_token"])
        self.assertEqual(problems, ["a_token: listed in more than one inventory entry"])

    def test_entry_fields_are_validated(self):
        problems = self.check(
            ["a_token"],
            [{"vars": ["a_token"], "grants": "", "rotate": "r", "rotated": "last year"}],
            ["a_token"],
        )
        self.assertEqual(
            problems,
            [
                "inventory entry 1: grants must be a non-empty string",
                "inventory entry 1: rotated must be a date (YYYY-MM-DD) or unknown",
            ],
        )

    def test_missing_inventory_fails(self):
        self.assertEqual(
            self.checker.check({"a_token"}, None, {"a_token"}),
            ["secret_inventory must be a list of entries in ansible/group_vars/all/secrets.yaml"],
        )

    def test_tokens_ignore_markdown_and_vault(self):
        files = {
            "README.md": "doc_only_token",
            "ansible/group_vars/all/secrets.yaml": "vault_self",
            "ansible/playbooks/x/main.yml": "used: '{{ real_token }}'",
        }
        tokens = self.checker.reference_tokens(files.items())
        self.assertIn("real_token", tokens)
        self.assertNotIn("doc_only_token", tokens)
        self.assertNotIn("vault_self", tokens)


if __name__ == "__main__":
    unittest.main()
