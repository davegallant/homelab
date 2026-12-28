#!/usr/bin/env bash
# Foreman adapter for the Codex CLI. Prompt on stdin, Markdown on stdout.
set -euo pipefail

set -a
# shellcheck disable=SC1091
source "$HOME/.config/foreman/agent.env"
set +a

# Reviews must not change the checkout or persist transcripts. The CLI uses
# saved ChatGPT authentication for the unprivileged agent account.
exec codex exec - \
  --ephemeral \
  --sandbox read-only \
  --model "${CODEX_MODEL:-gpt-6-luna}"
