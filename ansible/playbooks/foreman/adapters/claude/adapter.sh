#!/usr/bin/env bash
# foreman adapter for Claude Code. Contract (see ../../README.md): prompt
# on stdin, PR checkout as the working directory, review Markdown on stdout.
set -euo pipefail

set -a
# shellcheck disable=SC1091
source "$HOME/.config/foreman/agent.env"
set +a

# Read-only review: no edits, no shell beyond read-only git, nothing under $HOME
# (the token file lives there).
exec claude -p \
  --model "${CLAUDE_MODEL:-claude-opus-5-5}" \
  --output-format text \
  --max-turns 40 \
  --allowedTools "Read,Grep,Glob,WebFetch,WebSearch,Bash(git log:*),Bash(git show:*),Bash(git diff:*)" \
  --disallowedTools "Edit,Write,NotebookEdit,Read(~/**)"
