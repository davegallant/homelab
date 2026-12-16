import importlib.util
import pathlib
import unittest


REPO = pathlib.Path(__file__).resolve().parents[2]
SCRIPT = REPO / "scripts" / "secret-ages.py"


def load():
    spec = importlib.util.spec_from_file_location("secret_ages", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class AgesTests(unittest.TestCase):
    def setUp(self):
        self.ages = load().ages

    def test_last_change_is_the_oldest_version_with_the_current_value(self):
        history = [
            ("2026-03-01", "c", {"token": "new", "secret_inventory": []}),
            ("2026-02-01", "b", {"token": "new"}),
            ("2026-01-01", "a", {"token": "old"}),
        ]
        self.assertEqual(self.ages(history), {"token": ("2026-02-01", "b", False)})

    def test_value_unchanged_since_oldest_version_is_marked(self):
        history = [("2026-02-01", "b", {"key": "v"}), ("2026-01-01", "a", {"key": "v"})]
        self.assertEqual(self.ages(history), {"key": ("2026-01-01", "a", True)})

    def test_newly_added_variable_dates_from_its_addition(self):
        history = [("2026-02-01", "b", {"key": "v", "added": "x"}), ("2026-01-01", "a", {"key": "v"})]
        self.assertEqual(self.ages(history)["added"], ("2026-02-01", "b", False))


class ReportTests(unittest.TestCase):
    def test_oldest_last_with_age_and_non_credentials_hidden(self):
        import datetime

        module = load()
        data = {
            "old_token": "a", "new_token": "b", "some_url": "c",
            "secret_inventory": [
                {"vars": ["old_token", "new_token"], "rotate": "regenerate"},
                {"vars": ["some_url"], "rotate": "not a credential"},
            ],
        }
        result = {
            "old_token": ("2026-01-01", "aaa", True),
            "new_token": ("2026-12-01", "bbb", False),
            "some_url": ("2026-01-01", "ccc", True),
        }
        lines = module.report(result, module.credentials(data), datetime.date(2026, 12, 11))
        self.assertEqual(lines, [
            "    10d  2026-12-01  bbb  new_token",
            " >=344d  2026-01-01  aaa  old_token",
        ])


class LoaderTests(unittest.TestCase):
    def test_inline_vault_and_unsafe_values_load(self):
        from ansible.parsing.vault import VaultLib, VaultSecret

        module = load()
        vault = VaultLib([("default", VaultSecret(b"test-password"))])
        ciphertext = vault.encrypt("inner").decode()
        indented = "\n".join("  " + line for line in ciphertext.splitlines())
        text = f"plain: a\ninline: !vault |\n{indented}\nraw: !unsafe '{{{{ x }}}}'\n"
        data = module.yaml.load(text, Loader=module.loader(vault))
        self.assertEqual(data, {"plain": "a", "inline": "inner", "raw": "{{ x }}"})


if __name__ == "__main__":
    unittest.main()
