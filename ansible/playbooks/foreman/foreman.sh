#!/usr/bin/env bash
# Review each new head commit of the open pull requests with the configured
# agent adapter, post the adapter's output as a PR comment, and tell Dave
# through Gotify that the PR is waiting on him.
#
# This script knows nothing about any particular agent. It runs as root, holds
# the GitHub token, and does all GitHub I/O. The adapter runs as an
# unprivileged user with a scrubbed environment, so it never sees the token.
# See README.md for the adapter contract.
set -euo pipefail

: "${FOREMAN_REPO:?owner/name of the repository to review}"
: "${FOREMAN_ADAPTER:?path to the agent adapter executable}"
: "${FOREMAN_PROMPT:?path to the prompt file}"
: "${CREDENTIALS_DIRECTORY:?run through systemd with LoadCredential=github-token}"

AGENT_USER="${FOREMAN_AGENT_USER:-agent}"
AGENT_NAME="${FOREMAN_AGENT_NAME:-agent}"
AUTHORS="${FOREMAN_AUTHORS:-}"
MAX_PRS="${FOREMAN_MAX_PRS:-5}"
TIMEOUT="${FOREMAN_TIMEOUT:-20m}"
STATE_DIR="${STATE_DIRECTORY:-/var/lib/foreman}"
MIRROR="$STATE_DIR/repo.git"
WORK_ROOT="$STATE_DIR/work"
AGENT_HOME="$(getent passwd "$AGENT_USER" | cut -d: -f6)"

GH_TOKEN="$(cat "$CREDENTIALS_DIRECTORY/github-token")"
export GH_TOKEN
GOTIFY_TOKEN="$(cat "$CREDENTIALS_DIRECTORY/gotify-token")"

# Send a Gotify message. Best effort: a Gotify outage must not stop reviews.
notify() {
  local TITLE="$1" MESSAGE="$2" PRIORITY="$3"
  [[ -n "${FOREMAN_GOTIFY_URL:-}" ]] || return 0
  # The header comes from a file descriptor, so the token stays out of argv.
  curl -fsS --max-time 30 -o /dev/null -X POST "${FOREMAN_GOTIFY_URL%/}/message" \
    -H @<(printf 'X-Gotify-Key: %s\n' "$GOTIFY_TOKEN") \
    --form-string "title=$TITLE" \
    --form-string "message=$MESSAGE" \
    --form-string "priority=$PRIORITY" ||
    echo "Gotify notification failed: $TITLE" >&2
}

# Notify about a failure once per PR commit, not on every hourly retry.
notify_failure_once() {
  local PR="$1" SHA="$2" MESSAGE="$3"
  local MARK="$STATE_DIR/failed-$PR-$SHA"
  [[ -e "$MARK" ]] && return 0
  touch "$MARK"
  notify "Foreman: review of PR #$PR failed" "$MESSAGE" 8
}

git_auth() {
  git -c credential.helper= -c credential.helper='!gh auth git-credential' "$@"
}

cleanup() {
  rm -rf "${WORK_ROOT:?}"/pr-*
}
trap cleanup EXIT

already_reviewed() {
  local PR="$1" SHA="$2" BODIES
  # Capture first: grep -q exiting early would SIGPIPE gh, and pipefail would
  # then report "not reviewed" and post a duplicate.
  BODIES="$(gh api --paginate "repos/$FOREMAN_REPO/issues/$PR/comments" --jq '.[].body')"
  grep -qF "foreman:review sha=$SHA" <<<"$BODIES"
}

review() {
  local PR="$1" SHA="$2"
  local DIR="$WORK_ROOT/pr-$PR"
  local REPO_DIR="$DIR/repo"
  local CONTEXT_DIR="$REPO_DIR/.agent-context"
  local OUTPUT BODY

  rm -rf "$DIR"
  mkdir -p "$DIR"
  git_auth -C "$MIRROR" fetch --quiet --prune origin \
    "+refs/heads/*:refs/heads/*" "+refs/pull/$PR/head:refs/pr/$PR"
  git clone --quiet --no-hardlinks --no-checkout "$MIRROR" "$REPO_DIR"
  git -C "$REPO_DIR" fetch --quiet origin "refs/pr/$PR"
  git -C "$REPO_DIR" checkout --quiet --detach "$SHA"
  printf '.agent-context/\n' >>"$REPO_DIR/.git/info/exclude"

  mkdir -p "$CONTEXT_DIR"
  gh pr view "$PR" --repo "$FOREMAN_REPO" \
    --json number,title,body,author,url,baseRefName,headRefName,files,labels \
    >"$CONTEXT_DIR/pr.json"
  gh pr diff "$PR" --repo "$FOREMAN_REPO" >"$CONTEXT_DIR/pr.diff"
  chown -R "$AGENT_USER:" "$DIR"

  echo "Reviewing PR #$PR at $SHA with $AGENT_NAME"
  if ! OUTPUT="$(
    cd "$REPO_DIR" &&
      timeout --kill-after=1m "$TIMEOUT" \
        setpriv --reuid="$AGENT_USER" --regid="$AGENT_USER" --init-groups \
        env -i \
        HOME="$AGENT_HOME" \
        PATH=/usr/local/bin:/usr/bin:/bin \
        LANG=C.UTF-8 \
        AGENT_CONTEXT_DIR="$CONTEXT_DIR" \
        "$FOREMAN_ADAPTER" <"$FOREMAN_PROMPT"
  )"; then
    echo "Adapter failed for PR #$PR; will retry next run" >&2
    notify_failure_once "$PR" "$SHA" "The $AGENT_NAME adapter failed or timed out. Foreman retries hourly. Check: journalctl -u foreman"
    return 0
  fi
  if [[ -z "${OUTPUT//[[:space:]]/}" ]]; then
    echo "Adapter returned nothing for PR #$PR; will retry next run" >&2
    notify_failure_once "$PR" "$SHA" "The $AGENT_NAME adapter returned no review. Foreman retries hourly. Check: journalctl -u foreman"
    return 0
  fi

  BODY="$DIR/comment.md"
  {
    printf '%s\n\n---\n' "$OUTPUT"
    printf '<sub>Automated review by foreman (%s) of %s.</sub>\n' "$AGENT_NAME" "$SHA"
    printf '<!-- foreman:review sha=%s -->\n' "$SHA"
  } >"$BODY"
  gh pr comment "$PR" --repo "$FOREMAN_REPO" --body-file "$BODY" >/dev/null
  echo "Posted review on PR #$PR"

  # Every PR waits on Dave's merge; the risk line sets how loudly to say so.
  local RISK PRIORITY TITLE URL
  RISK="$(head -n 1 <<<"$OUTPUT" | tr '[:upper:]' '[:lower:]' | grep -oE 'low|medium|high' | head -n 1 || true)"
  case "$RISK" in
    low) PRIORITY=2 ;;
    medium) PRIORITY=5 ;;
    high) PRIORITY=8 ;;
    *) RISK="unknown" PRIORITY=5 ;;
  esac
  TITLE="$(jq -r .title "$CONTEXT_DIR/pr.json")"
  URL="$(jq -r .url "$CONTEXT_DIR/pr.json")"
  notify "PR #$PR needs approval ($RISK risk)" "$TITLE"$'\n'"$URL" "$PRIORITY"
  rm -rf "$DIR"
}

# Each review runs in its own process so one failing PR (for example, a push
# between listing and fetching) does not stop the others.
if [[ "${1:-}" == "--review" ]]; then
  review "$2" "$3"
  exit 0
fi

mkdir -p "$WORK_ROOT"
chmod 0711 "$STATE_DIR" "$WORK_ROOT"
if [[ ! -d "$MIRROR" ]]; then
  git_auth clone --quiet --bare "https://github.com/$FOREMAN_REPO.git" "$MIRROR"
fi

COUNT=0
while read -r PR SHA AUTHOR; do
  if [[ -n "$AUTHORS" && ",$AUTHORS," != *",$AUTHOR,"* ]]; then
    continue
  fi
  if already_reviewed "$PR" "$SHA"; then
    continue
  fi
  if ((COUNT >= MAX_PRS)); then
    echo "Reached $MAX_PRS reviews this run; the rest wait for the next run"
    break
  fi
  COUNT=$((COUNT + 1))
  if ! "$0" --review "$PR" "$SHA"; then
    echo "Review of PR #$PR failed; will retry next run" >&2
    notify_failure_once "$PR" "$SHA" "Foreman could not prepare or post the review. Foreman retries hourly. Check: journalctl -u foreman"
  fi
done < <(
  gh pr list --repo "$FOREMAN_REPO" --state open --limit 100 \
    --json number,headRefOid,author,isDraft \
    --jq '.[] | select(.isDraft | not) | "\(.number) \(.headRefOid) \(.author.login)"'
)
