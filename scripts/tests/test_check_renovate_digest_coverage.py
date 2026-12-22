import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import check_renovate_digest_coverage as coverage  # noqa: E402

PATH = "kubernetes/apps/sample/values.production.yaml"
DIGEST = "sha256:" + "a" * 64
MANAGER = {
    "managerFilePatterns": [r"/^kubernetes/apps/sample/values\.production\.yaml$/"],
    "matchStrings": [r"tag: (?<currentValue>\S+)\n[ \t]+digest: (?<currentDigest>sha256:[a-f0-9]+)"],
}


class DigestCoverageTests(unittest.TestCase):
    def check(self, values, managers=(MANAGER,), exempt=None):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / PATH).parent.mkdir(parents=True)
            (root / PATH).write_text(values)
            (root / "renovate.json").write_text(json.dumps({"customManagers": list(managers)}))
            return coverage.check(root, exempt or {})

    def test_captured_digest_passes(self):
        self.assertEqual(self.check(f"image:\n  tag: v1\n  digest: {DIGEST}\n"), [])

    def test_comment_that_breaks_the_regex_is_reported(self):
        errors = self.check(f"image:\n  tag: v1\n  # hold\n  digest: {DIGEST}\n")
        self.assertEqual(len(errors), 1)
        self.assertIn(f"{PATH}:4:", errors[0])

    def test_file_without_a_manager_is_reported(self):
        self.assertEqual(len(self.check(f"image:\n  tag: v1\n  digest: {DIGEST}\n", managers=())), 1)

    def test_exemption_applies_and_goes_stale(self):
        values = f"image:\n  tag: v1\n  digest: {DIGEST}\n"
        self.assertEqual(self.check(values, managers=(), exempt={PATH: "reason"}), [])
        self.assertEqual(self.check(values, exempt={PATH: "reason"}), [f"{PATH}: stale exemption"])


if __name__ == "__main__":
    unittest.main()
