#!/usr/bin/env python3
"""Fail when a Helm values `digest:` pin is invisible to Renovate.

Renovate's helm-values manager ignores separate digest fields, so each one must
be captured by a regex custom manager in renovate.json, or be exempt here with
a reason. A stray comment between tag and digest is enough to break the regex
and silently stop updates.
"""

from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DIGEST = re.compile(r"^[ \t]*digest:[ \t]*[\"']?(sha256:[a-f0-9]{64})", re.MULTILINE)
EXEMPT = {
    "kubernetes/apps/arca/values.production.yaml": "tagged by commit SHA; bumped by hand",
    "kubernetes/apps/rfd-enrich/values.production.yaml": "tagged by commit SHA; bumped by hand",
}


def python_regex(pattern: str) -> re.Pattern:
    """Compile a Renovate (JavaScript-style) regex."""
    return re.compile(re.sub(r"\(\?<(?![=!])", "(?P<", pattern))


def tracked_digests(path: str, text: str, managers: list[dict]) -> set[int]:
    """Offsets of the digests that a custom manager captures in this file."""
    offsets = set()
    for manager in managers:
        if not any(python_regex(p.strip("/")).search(path) for p in manager["managerFilePatterns"]):
            continue
        for pattern in map(python_regex, manager["matchStrings"]):
            if "currentDigest" in pattern.groupindex:
                offsets.update(match.start("currentDigest") for match in pattern.finditer(text))
    return offsets


def check(root: Path, exempt: dict[str, str]) -> list[str]:
    managers = json.loads((root / "renovate.json").read_text())["customManagers"]
    errors = []
    unused = set(exempt)
    for file in sorted((root / "kubernetes/apps").rglob("values*.yaml")):
        path = file.relative_to(root).as_posix()
        text = file.read_text()
        tracked = tracked_digests(path, text, managers)
        for match in DIGEST.finditer(text):
            if match.start(1) in tracked:
                continue
            if path in exempt:
                unused.discard(path)
                continue
            line = text.count("\n", 0, match.start(1)) + 1
            errors.append(f"{path}:{line}: no renovate.json custom manager captures this digest")
    errors += [f"{path}: stale exemption" for path in sorted(unused)]
    return errors


def main() -> None:
    errors = check(ROOT, EXEMPT)
    for error in errors:
        print(f"Renovate digest coverage: {error}", file=sys.stderr)
    if errors:
        raise SystemExit(1)
    print("Renovate tracks every Helm values digest that is not exempt")


if __name__ == "__main__":
    main()
