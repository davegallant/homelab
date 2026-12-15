#!/usr/bin/env bash
# foreman adapter for Claude Code. Contract (see ../../README.md): prompt
# on stdin, PR checkout as the working directory, review Markdown on stdout.
set -euo pipefail

set -a
# shellcheck disable=SC1091
source "$HOME/.config/foreman/agent.env"
set +a

# Read-only review: no edits and no shell beyond read-only git. The agent reads
# untrusted text (Renovate PRs quote upstream release notes), so it may not
# read where a credential could be: $HOME (the token file), /proc (process
# environments hold the token), /etc, /run, or other users' homes. git diff is
# denied because it reads any file given a path outside the repository; the
# PR's diff is in .agent-context/pr.diff.
# No session persistence: transcripts of untrusted input are not kept on disk.
exec claude -p \
  --no-session-persistence \
  --model "${CLAUDE_MODEL:-claude-opus-5-5}" \
  --output-format text \
  --max-turns 40 \
  --allowedTools "Read,Grep,Glob,WebFetch,WebSearch,Bash(git log:*),Bash(git show:*)" \
  --disallowedTools "Edit,Write,NotebookEdit,Bash(git diff:*),Read(~/**),Read(//proc/**),Read(//sys/**),Read(//etc/**),Read(//run/**),Read(//home/**),Read(//root/**)"
