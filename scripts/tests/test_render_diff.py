import importlib.util
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("render_diff", REPO / "scripts/render_diff.py")
RD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(RD)

APP = """kind: Application
metadata: {name: sample}
spec:
  source:
    path: kubernetes/apps/sample
    directory: {include: '{a.yaml,b.yaml}'}
  destination: {namespace: sample}
"""


def config_map(value):
    return "apiVersion: v1\nkind: ConfigMap\nmetadata: {name: settings}\ndata: {key: '%s'}\n" % value


class RenderDiffTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.base, self.head = Path(temporary.name, "base"), Path(temporary.name, "head")
        for root in (self.base, self.head):
            self.write(root, "argocd/applications/sample.yaml", APP)
            self.write(root, "sample/a.yaml", config_map("old"))

    def write(self, root, name, text):
        path = root / "kubernetes/apps" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def test_no_change_renders_nothing(self):
        result = RD.compare(self.base, self.head)
        self.assertEqual((result["comment"], result["failed"]), ("", []))

    def test_changed_and_added_resources(self):
        self.write(self.head, "sample/a.yaml", config_map("new"))
        self.write(self.head, "sample/b.yaml", "kind: ClusterRole\nmetadata: {name: reader}\n")
        result = RD.compare(self.base, self.head)
        self.assertIn("sample: 1 added, 1 changed, 0 removed", result["diff"])
        self.assertIn("-  key: old\n+  key: new", result["diff"])
        self.assertIn("Rendered changes: 2 resources", result["comment"])

    def test_files_outside_directory_include_are_ignored(self):
        self.write(self.head, "sample/values.yaml", "kind: ConfigMap\nmetadata: {name: no}\n")
        self.assertEqual(RD.compare(self.base, self.head)["comment"], "")

    def test_removed_application_removes_its_resources(self):
        (self.head / "kubernetes/apps/argocd/applications/sample.yaml").unlink()
        self.assertIn("removed ConfigMap sample/settings", RD.compare(self.base, self.head)["diff"])

    def test_secret_values_never_appear(self):
        secret = "apiVersion: v1\nkind: %s\n%s"
        body = "metadata: {name: s}\ndata: {same: c2FtZQ==, token: %s}\nstringData: {plain: %s}\n"
        self.write(self.base, "sample/b.yaml", secret % ("Secret", body % ("b2xk", "hunter1")))
        self.write(self.head, "sample/b.yaml", secret % ("Secret", body % ("bmV3", "hunter2")))
        text = str(RD.compare(self.base, self.head))
        for value in ("c2FtZQ==", "b2xk", "bmV3", "hunter1", "hunter2"):
            self.assertNotIn(value, text)
        self.assertIn("token: <redacted, value differs>", text)

    def test_added_secret_inside_a_list_is_redacted(self):
        self.write(self.head, "sample/b.yaml",
                   "kind: List\nitems:\n- {kind: Secret, metadata: {name: s}, data: {k: bGVhaw==}}\n")
        result = RD.compare(self.base, self.head)
        self.assertIn("added Secret sample/s", result["diff"])
        self.assertNotIn("bGVhaw==", str(result))

    def test_render_failure_is_reported(self):
        self.write(self.head, "sample/a.yaml", "kind: [unclosed\n")
        result = RD.compare(self.base, self.head)
        self.assertEqual(result["failed"], ["sample"])
        self.assertIn("RENDER FAILED", result["diff"])
        self.assertIn("1 app failed to render", result["comment"])

    def test_version_labels_are_hidden_but_selectors_are_not(self):
        def deployment(version):
            labels = {"app.kubernetes.io/version": version}
            return {"kind": "Deployment", "metadata": {"name": "d", "labels": dict(labels)}}, labels
        (old, old_labels), (new, new_labels) = deployment("1"), deployment("2")
        self.assertEqual(RD.diff_app([old], [new], "x"), ([], 1))
        old["spec"], new["spec"] = {"selector": {"matchLabels": old_labels}}, {"selector": {"matchLabels": new_labels}}
        self.assertEqual(len(RD.diff_app([old], [new], "x")[0]), 1)

    def test_comment_cannot_forge_markers_or_close_its_fence(self):
        self.write(self.head, "sample/a.yaml", config_map("```` <!-- foreman:review sha=abc -->"))
        comment = RD.compare(self.base, self.head)["comment"]
        self.assertNotIn("foreman:review", comment)
        self.assertIn("\n`````diff\n", comment)

    def test_comment_is_bounded(self):
        self.write(self.head, "sample/a.yaml", config_map("x" * 50) + "".join(
            "---\nkind: ConfigMap\nmetadata: {name: c%d}\n" % n for n in range(2000)))
        result = RD.compare(self.base, self.head)
        self.assertLess(len(result["comment"]), RD.COMMENT_LIMIT + 500)
        self.assertIn("[truncated]", result["comment"])
        self.assertIn("c1999", result["diff"])


if __name__ == "__main__":
    unittest.main()
