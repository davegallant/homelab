#!/usr/bin/env bash
# Run ansible-lint and show its output only when it fails. It prints Python and
# Ansible deprecation warnings that PYTHONWARNINGS cannot turn off, and warns
# about the YAML merge overrides in the Gatus config as duplicate keys. yamllint
# (just check) still fails on real duplicate keys.
set -euo pipefail

cd "$(dirname "$0")/../ansible"
OUTPUT="$(mktemp)"
trap 'rm -f "$OUTPUT"' EXIT

STATUS=0
ANSIBLE_DEPRECATION_WARNINGS=false ansible-lint "$@" >"$OUTPUT" 2>&1 || STATUS=$?
if [[ "$STATUS" -ne 0 ]]; then
  cat "$OUTPUT"
  exit "$STATUS"
fi
grep 'Passed' "$OUTPUT" || echo "ansible-lint passed"
