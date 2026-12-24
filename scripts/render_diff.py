#!/usr/bin/env python3
"""Diff the manifests Argo CD would apply before and after a change.

Renders every Application affected by the difference between two checkouts and
prints JSON: `diff` (for Foreman's reviewer), `comment` (a collapsed Markdown
section for the PR, or "") and `failed` (Applications that did not render).

Secret values are redacted. Foreman runs the copy from main as a user without
credentials, because the head checkout is untrusted.
"""

import argparse
import difflib
import fnmatch
import importlib.util
import json
import os
import re
import sys
import tempfile
from pathlib import Path

import yaml

_SPEC = importlib.util.spec_from_file_location(
    "rendered_pod_security", Path(__file__).with_name("check-rendered-pod-security.py")
)
RENDERER = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(RENDERER)

APPS = Path("kubernetes/apps")
# Every chart bump changes these on every resource; hiding them keeps the real
# changes visible.
VERSION_LABELS = ("helm.sh/chart", "app.kubernetes.io/version", "chart")
CRD_DIFF_LINES = 100
COMMENT_LIMIT = 40000


def tree_files(root):
    """Map each path under kubernetes/apps to its content, without following links."""
    files = {}
    for directory, names, filenames in os.walk(root / APPS):
        for name in filenames + [n for n in names if (Path(directory) / n).is_symlink()]:
            path = Path(directory) / name
            content = os.readlink(path).encode() if path.is_symlink() else path.read_bytes()
            files[path.relative_to(root).as_posix()] = content
    return files


def changed_paths(base, head):
    before, after = tree_files(base), tree_files(head)
    return {path for path in before.keys() | after.keys() if before.get(path) != after.get(path)}


def applications(root):
    return {
        app["metadata"]["name"]: app
        for path in sorted((root / RENDERER.APP_DIR).glob("*.yaml"))
        for app in RENDERER.documents(path)
        if app.get("kind") == "Application"
    }


def app_sources(app):
    return app["spec"].get("sources") or [app["spec"].get("source", {})]


def app_directories(app):
    """The kubernetes/apps/<dir> directories an Application reads."""
    paths = []
    for source in app_sources(app):
        paths.append(source.get("path") or "")
        for value_file in (source.get("helm") or {}).get("valueFiles") or []:
            paths.append(value_file.removeprefix("$values/"))
    return {"/".join(p.split("/")[:3]) for p in paths if p.startswith("kubernetes/apps/")}


def affected_apps(base_apps, head_apps, changed):
    directories = {"/".join(path.split("/")[:3]) for path in changed}
    affected = []
    for name in sorted(base_apps.keys() | head_apps.keys()):
        old, new = base_apps.get(name), head_apps.get(name)
        reads = set().union(*(app_directories(app) for app in (old, new) if app))
        if old != new or reads & directories:
            affected.append(name)
    return affected


def included(relative, pattern):
    """Match Argo CD's directory.include, which allows one {a,b} group."""
    group = re.fullmatch(r"\{(.*)\}", pattern)
    return any(fnmatch.fnmatchcase(relative, item) for item in (group[1].split(",") if group else [pattern]))


def render_directory(root, source):
    path, options = root / source["path"], source["directory"]
    if not path.is_dir():
        raise RuntimeError("missing directory {}".format(source["path"]))
    result = []
    for file in sorted(path.glob("**/*" if options.get("recurse") else "*")):
        relative = file.relative_to(path).as_posix()
        if file.suffix in {".yaml", ".yml", ".json"} and included(relative, options.get("include") or "*"):
            result.extend(RENDERER.documents(file))
    return result


def render_app(root, app, env):
    if app is None:
        return []
    sources = app_sources(app)
    refs = {
        source["ref"]: root
        for source in sources
        if source.get("ref") and source.get("repoURL", "").rstrip("/").endswith("homelab.git")
    }
    namespace = app["spec"].get("destination", {}).get("namespace", "default")
    result = []
    for source in sources:
        if source.get("ref") and not source.get("path"):
            continue
        if source.get("directory") and not source.get("chart"):
            result.extend(render_directory(root, source))
            continue
        if source.get("path") and not source.get("chart") and not (root / source["path"]).is_dir():
            raise RuntimeError("missing directory {}".format(source["path"]))
        result.extend(
            RENDERER.render_source(root, source, namespace, app["metadata"]["name"], refs, env, include_crds=True)
        )
    return result


def flatten(documents):
    for document in documents:
        if str(document.get("kind", "")).endswith("List") and isinstance(document.get("items"), list):
            yield from flatten([item for item in document["items"] if isinstance(item, dict)])
        elif document.get("kind"):
            yield document


def index(documents, namespace):
    """Key each resource by identity. An apiVersion bump within a group is a change."""
    result = {}
    for document in flatten(documents):
        metadata = document.get("metadata") or {}
        api = str(document.get("apiVersion", ""))
        key = (
            str(document["kind"]),
            str(metadata.get("namespace") or namespace),
            str(metadata.get("name") or metadata.get("generateName") or "unnamed"),
            api.rsplit("/", 1)[0] if "/" in api else "",
        )
        while key in result:
            key = key[:2] + (key[2] + " (duplicate)",) + key[3:]
        result[key] = document
    return result


def redact(old, new):
    """Replace Secret values, saying only whether each one differs."""
    for field in ("data", "stringData"):
        before = (old or {}).get(field)
        after = (new or {}).get(field)
        before_map = before if isinstance(before, dict) else {}
        after_map = after if isinstance(after, dict) else {}
        if before:
            old[field] = {key: "<redacted>" for key in before_map} or "<redacted>"
        if after:
            new[field] = {
                key: "<redacted>" if key not in before_map or before_map[key] == value
                else "<redacted, value differs>"
                for key, value in after_map.items()
            } or "<redacted>"
    for document in (old, new):
        annotations = ((document or {}).get("metadata") or {}).get("annotations") or {}
        if "kubectl.kubernetes.io/last-applied-configuration" in annotations:
            annotations["kubectl.kubernetes.io/last-applied-configuration"] = "<redacted>"


def drop_version_labels(value):
    if isinstance(value, list):
        return [drop_version_labels(item) for item in value]
    if not isinstance(value, dict):
        return value
    return {
        key: {k: v for k, v in item.items() if k not in VERSION_LABELS}
        if key == "labels" and isinstance(item, dict)
        else drop_version_labels(item)
        for key, item in value.items()
    }


class _Dumper(yaml.SafeDumper):
    pass


# Block style keeps multi-line ConfigMap values diffable line by line.
_Dumper.add_representer(
    str,
    lambda dumper, text: dumper.represent_scalar(
        "tag:yaml.org,2002:str", text, style="|" if "\n" in text else None
    ),
)
_Dumper.ignore_aliases = lambda self, data: True


def to_lines(document):
    if document is None:
        return []
    return yaml.dump(document, Dumper=_Dumper, sort_keys=True, width=1000, allow_unicode=True).splitlines()


def diff_app(old_documents, new_documents, namespace):
    """Return ([(verb, title, is_crd, diff lines)], count of label-only changes)."""
    before, after = index(old_documents, namespace), index(new_documents, namespace)
    changes, label_only = [], 0
    for key in sorted(before.keys() | after.keys()):
        old, new = before.get(key), after.get(key)
        if old == new:
            continue
        if key[0] == "Secret":
            redact(old, new)
        lines = list(difflib.unified_diff(
            to_lines(drop_version_labels(old)), to_lines(drop_version_labels(new)), "main", "PR", lineterm="", n=3
        ))
        if not lines and old is not None and new is not None:
            label_only += 1
            continue
        verb = "added" if old is None else "removed" if new is None else "changed"
        title = "{} {}/{}".format(key[0], key[1], key[2])
        changes.append((verb, title, key[0] == "CustomResourceDefinition", lines))
    return changes, label_only


def report(results, failed):
    """Build the reviewer's text: a summary, then diffs with CRDs last."""
    summary, bodies, crd_bodies = [], [], []
    for app in failed:
        summary.append("{}: RENDER FAILED, its changes are unknown".format(app))
    for app, (changes, label_only) in results.items():
        summary.append("{}: {} added, {} changed, {} removed{}".format(
            app, *(sum(c[0] == verb for c in changes) for verb in ("added", "changed", "removed")),
            ", {} more differ only in version labels".format(label_only) if label_only else "",
        ))
        for verb, title, is_crd, lines in changes:
            summary.append("  {} {}".format(verb, title))
            if is_crd and len(lines) > CRD_DIFF_LINES:
                omitted = len(lines) - CRD_DIFF_LINES
                lines = lines[:CRD_DIFF_LINES] + ["[{} more CRD diff lines omitted]".format(omitted)]
            (crd_bodies if is_crd else bodies).append(
                "=== {}: {} {}\n{}\n".format(app, verb, title, "\n".join(lines))
            )
    if not summary:
        return "No Argo CD Application renders differently.\n"
    return "\n".join(summary) + "\n\n" + "\n".join(bodies + crd_bodies)


def comment_section(text, results, failed):
    total = sum(len(changes) for changes, _ in results.values())
    if not total and not failed:
        return ""
    if len(text) > COMMENT_LIMIT:
        text = text[:COMMENT_LIMIT].rsplit("\n", 1)[0] + "\n[truncated]"
    # Foreman finds its own hidden markers by searching comment bodies, so
    # rendered text must not be able to contain one.
    text = text.replace("foreman:", "foreman\u200b:")
    fence = "`" * max(3, 1 + max((len(run) for run in re.findall("`+", text)), default=0))
    title = "Rendered changes: {} resource{}".format(total, "" if total == 1 else "s")
    if failed:
        title += " ({} app{} failed to render)".format(len(failed), "" if len(failed) == 1 else "s")
    return "<details><summary>{}</summary>\n\n{}diff\n{}\n{}\n\n</details>\n".format(
        title, fence, text.rstrip("\n"), fence
    )


def compare(base, head):
    base_apps, head_apps = applications(base), applications(head)
    results, failed = {}, []
    with tempfile.TemporaryDirectory(prefix="render-diff-") as temporary:
        env = dict(
            os.environ,
            HELM_CONFIG_HOME=temporary + "/config",
            HELM_CACHE_HOME=temporary + "/cache",
            HELM_DATA_HOME=temporary + "/data",
        )
        for name in affected_apps(base_apps, head_apps, changed_paths(base, head)):
            old, new = base_apps.get(name), head_apps.get(name)
            namespace = (new or old)["spec"].get("destination", {}).get("namespace", "default")
            try:
                changes = diff_app(render_app(base, old, env), render_app(head, new, env), namespace)
            except Exception as error:  # noqa: BLE001 - any failure must be reported, not hidden
                # The message may quote rendered values; the type is enough here.
                print("{}: {}".format(name, type(error).__name__), file=sys.stderr)
                failed.append(name)
                continue
            if changes[0] or changes[1]:
                results[name] = changes
    text = report(results, failed)
    return {"diff": text, "comment": comment_section(text, results, failed), "failed": failed}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path, help="checkout before the change")
    parser.add_argument("head", type=Path, help="checkout after the change")
    args = parser.parse_args()
    json.dump(compare(args.base.resolve(), args.head.resolve()), sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
