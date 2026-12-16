#!/usr/bin/env bash
# Scan all Git history and uncommitted changes for leaked secrets (the
# repository is public). Findings are redacted. secrets.yaml is scanned as
# ciphertext: the local ansible-vault diff textconv driver is overridden so
# gitleaks never decrypts it.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
export GIT_CONFIG_COUNT=1
export GIT_CONFIG_KEY_0=diff.ansible-vault.textconv
export GIT_CONFIG_VALUE_0=cat

gitleaks git --redact --no-banner --log-level warn .
gitleaks git --pre-commit --redact --no-banner --log-level warn .
gitleaks git --staged --redact --no-banner --log-level warn .
