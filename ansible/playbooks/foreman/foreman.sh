#!/usr/bin/env bash
# Foreman runs an agent adapter over the repository and reports to Dave.
#
#   foreman review   Review each new head commit of the open pull requests and
#                    post the review as a PR comment. A low-risk PR from an
#                    auto-merge author (Renovate) that only touches allowed
#                    paths is merged, and its Argo CD apps are synced and
#                    checked. Dave hears through Gotify only when a PR needs
#                    him or a merge or sync fails. (Twice daily.)
#   foreman commands Act on Dave's PR commands (every few minutes). Today:
#                    "/foreman merge" merges and syncs a PR Foreman held back.
#   foreman digest   Send a morning report through Gotify: what changed in the
#                    last 24 hours, what may need deploying, and which PRs are
#                    waiting. (Daily.)
#
# This script knows nothing about any particular agent. It runs as root, holds
# the GitHub and Gotify tokens, and does all GitHub and Gotify I/O. The adapter
# runs as an unprivileged user with a scrubbed environment, so it never sees
# the tokens. See README.md for the adapter contract.
set -euo pipefail

: "${FOREMAN_REPO:?owner/name of the repository}"
: "${FOREMAN_ADAPTER:?path to the agent adapter executable}"
: "${FOREMAN_PROMPT_DIR:?directory holding the prompt files}"
: "${CREDENTIALS_DIRECTORY:?run through systemd with LoadCredential=}"
: "${FOREMAN_GITHUB_INSTALLATION_ID:?the GitHub App installation ID}"

AGENT_USER="${FOREMAN_AGENT_USER:-agent}"
AGENT_NAME="${FOREMAN_AGENT_NAME:-agent}"
AUTHORS="${FOREMAN_AUTHORS:-}"
MAX_PRS="${FOREMAN_MAX_PRS:-5}"
TIMEOUT="${FOREMAN_TIMEOUT:-20m}"
STATE_DIR="${STATE_DIRECTORY:-/var/lib/foreman}"
MIRROR="$STATE_DIR/repo.git"
WORK_ROOT="$STATE_DIR/work"
AGENT_HOME="$(getent passwd "$AGENT_USER" | cut -d: -f6)"
AUTOMERGE_AUTHORS="${FOREMAN_AUTOMERGE_AUTHORS:-}"
# Renovate update types (comma-separated) that may auto-merge.
AUTOMERGE_UPDATE_TYPES="${FOREMAN_AUTOMERGE_UPDATE_TYPES:-}"
SYNC_TIMEOUT="${FOREMAN_SYNC_TIMEOUT:-600}"
# Updates Foreman reviews but never merges, even on Dave's /foreman merge:
# path prefixes (comma-separated), and an extended regex matched against the
# PR title and branch.
PROTECTED_PATHS="${FOREMAN_PROTECTED_PATHS:-}"
PROTECTED_PATTERN="${FOREMAN_PROTECTED_PATTERN:-}"

APPROVERS="${FOREMAN_APPROVERS:-}"
# Runs the repository checks on a PR; holds no credentials.
CHECK_USER="${FOREMAN_CHECK_USER:-}"
# Auto-merge hours in FOREMAN_TIMEZONE, "START-END" (END exclusive). Outside
# them, auto-merge authors' PRs wait unreviewed, so a bad sync never lands
# while Dave sleeps.
MERGE_HOURS="${FOREMAN_MERGE_HOURS:-}"
# Days a digest PR's head commit must age before Foreman reviews (and so may
# auto-merge) it. A newer digest is a new commit and restarts the wait.
DIGEST_MIN_AGE_DAYS="${FOREMAN_DIGEST_MIN_AGE_DAYS:-3}"
# Problems in this run that mean Foreman itself is broken (reported to Gatus).
ERRORS="$WORK_ROOT/errors"
GITHUB_APP_KEY="$CREDENTIALS_DIRECTORY/github-app-key"
GH_TOKEN_AT=-1
# review_one exit status when the PR head moved before the review started.
HEAD_MOVED=3

# Mint a GitHub App installation token (valid one hour) from the app's key.
mint_app_token() {
  local NOW HEADER PAYLOAD UNSIGNED SIG
  b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }
  NOW=$(date +%s)
  HEADER=$(printf '{"alg":"RS256","typ":"JWT"}' | b64url)
  PAYLOAD=$(printf '{"iat":%s,"exp":%s,"iss":"%s"}' "$((NOW - 60))" "$((NOW + 540))" \
    "$FOREMAN_GITHUB_APP_ID" | b64url)
  UNSIGNED="$HEADER.$PAYLOAD"
  SIG=$(printf '%s' "$UNSIGNED" | openssl dgst -sha256 -sign "$GITHUB_APP_KEY" -binary | b64url)
  curl -fsS --max-time 30 -X POST \
    -H @<(printf 'Authorization: Bearer %s.%s\n' "$UNSIGNED" "$SIG") \
    -H 'Accept: application/vnd.github+json' \
    "https://api.github.com/app/installations/$FOREMAN_GITHUB_INSTALLATION_ID/access_tokens" |
    jq -er .token
}

# Act as the GitHub App (shows as <app>[bot]). App tokens expire after an
# hour; renew after 45 minutes.
refresh_github_token() {
  if [[ -z "${FOREMAN_GITHUB_APP_ID:-}" || ! -s "$GITHUB_APP_KEY" ]]; then
    echo "The GitHub App is not configured; run setup/github-app.sh" >&2
    exit 1
  fi
  if ((GH_TOKEN_AT < 0 || SECONDS - GH_TOKEN_AT > 2700)); then
    GH_TOKEN="$(mint_app_token)"
    GH_TOKEN_AT=$SECONDS
  fi
  export GH_TOKEN
}
refresh_github_token
GOTIFY_TOKEN="$(cat "$CREDENTIALS_DIRECTORY/gotify-token")"
ARGOCD_TOKEN=""
if [[ -n "${FOREMAN_ARGOCD_URL:-}" && -s "$CREDENTIALS_DIRECTORY/argocd-token" ]]; then
  ARGOCD_TOKEN="$(cat "$CREDENTIALS_DIRECTORY/argocd-token")"
fi

# Send a Gotify message. MESSAGE is Markdown; URL, if given, opens when the
# notification is tapped. Best effort: a Gotify outage must not stop the work.
notify() {
  local TITLE="$1" MESSAGE="$2" PRIORITY="$3" URL="${4:-}"
  [[ -n "${FOREMAN_GOTIFY_URL:-}" ]] || return 0
  # The header comes from a file descriptor, so the token stays out of argv.
  jq -n --arg title "$TITLE" --arg message "$MESSAGE" --argjson priority "$PRIORITY" \
    --arg url "$URL" \
    '{title: $title, message: $message, priority: $priority,
      extras: ({"client::display": {contentType: "text/markdown"}}
               + if $url != "" then {"client::notification": {click: {url: $url}}} else {} end)}' |
    curl -fsS --max-time 30 -o /dev/null -X POST "${FOREMAN_GOTIFY_URL%/}/message" \
      -H @<(printf 'X-Gotify-Key: %s\n' "$GOTIFY_TOKEN") \
      -H 'Content-Type: application/json' \
      --data-binary @- ||
    echo "Gotify notification failed: $TITLE" >&2
}

# Notify about a failure once per key, not on every retry.
notify_failure_once() {
  local KEY="$1" TITLE="$2" MESSAGE="$3" URL="${4:-}"
  local MARK="$STATE_DIR/failed-$KEY"
  [[ -e "$MARK" ]] && return 0
  touch "$MARK"
  notify "$TITLE" "$MESSAGE" 8 "$URL"
}

# A Markdown link to a PR: "[title](url)".
pr_link() {
  local TEXT="$1" URL="$2"
  TEXT="${TEXT//[/\\[}"
  TEXT="${TEXT//]/\\]}"
  printf '[%s](%s)' "$TEXT" "$URL"
}

pr_url() { printf 'https://github.com/%s/pull/%s' "$FOREMAN_REPO" "$1"; }

git_auth() {
  git -c credential.helper= -c credential.helper='!gh auth git-credential' "$@"
}

refresh_mirror() {
  if [[ ! -d "$MIRROR" ]]; then
    git_auth clone --quiet --bare "https://github.com/$FOREMAN_REPO.git" "$MIRROR"
  fi
  git_auth -C "$MIRROR" fetch --quiet --prune origin "+refs/heads/*:refs/heads/*" "$@"
}

# Clone the mirror into $1/repo at commit $2 and create its context directory.
prepare_checkout() {
  local DIR="$1" REF="$2"
  # Chained, because set -e does not apply when a caller tests the result.
  rm -rf "$DIR" &&
    mkdir -p "$DIR" &&
    git clone --quiet --no-hardlinks --no-checkout "$MIRROR" "$DIR/repo" &&
    git -C "$DIR/repo" fetch --quiet origin "$REF" &&
    git -C "$DIR/repo" checkout --quiet --detach FETCH_HEAD &&
    printf '.agent-context/\n' >>"$DIR/repo/.git/info/exclude" &&
    mkdir -p "$DIR/repo/.agent-context"
}

# Record a problem that means Foreman itself is broken, not a PR.
record_error() {
  echo "$1" >&2
  echo "$1" >>"$ERRORS"
}

# Whether auto-merge may run now.
in_merge_window() {
  [[ -n "$MERGE_HOURS" ]] || return 0
  local HOUR
  HOUR="$(TZ="${FOREMAN_TIMEZONE:-UTC}" date +%-H)"
  ((HOUR >= ${MERGE_HOURS%-*} && HOUR < ${MERGE_HOURS#*-}))
}

# Report a job's run to its Gatus external endpoint foreman_<job>. Gatus
# alerts when a run fails or none arrives within the heartbeat interval.
report_heartbeat() {
  local JOB="$1" ERROR="$2" SUCCESS=true TOKEN
  [[ -n "${FOREMAN_GATUS_URL:-}" && -s "$CREDENTIALS_DIRECTORY/gatus-token" ]] || return 0
  [[ -z "$ERROR" ]] || SUCCESS=false
  TOKEN="$(cat "$CREDENTIALS_DIRECTORY/gatus-token")"
  curl -fsS --max-time 30 -o /dev/null -X POST -G \
    -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") \
    --data-urlencode "success=$SUCCESS" --data-urlencode "error=$ERROR" \
    "${FOREMAN_GATUS_URL%/}/api/v1/endpoints/foreman_$JOB/external" ||
    echo "Gatus heartbeat failed" >&2
}

default_branch() { git -C "$MIRROR" symbolic-ref --short HEAD; }

# Check out in $1/repo what merging commit $2 would produce: the default branch
# with $2 merged in. Fails when it does not merge cleanly.
prepare_merged() {
  local DIR="$1" SHA="$2"
  prepare_checkout "$DIR" "refs/heads/$(default_branch)" &&
    git -C "$DIR/repo" fetch --quiet origin "$SHA" &&
    git -C "$DIR/repo" -c user.name=foreman -c user.email=foreman@localhost \
      merge --quiet --no-edit FETCH_HEAD >/dev/null
}

# Render the Argo CD apps commit $2 affects, before and after merging it, and
# save the difference as rendered.diff in context directory $3 for the agent.
# Sets RENDER_COMMENT to the section for the PR comment, and RENDER_PROBLEM when
# the difference is missing or incomplete. $1 is the PR's work directory.
# The script comes from the default branch and runs as the check user, so a PR
# can neither change it nor reach a credential through it.
render_changes() {
  local DIR="$1/render" SHA="$2" CONTEXT_DIR="$3" RESULT="$1/render.json"
  RENDER_PROBLEM=""
  RENDER_COMMENT=""
  if [[ -z "$CHECK_USER" ]]; then
    RENDER_PROBLEM="no check user is configured to render it"
  elif ! prepare_checkout "$DIR/base" "refs/heads/$(default_branch)" ||
    ! prepare_merged "$DIR/head" "$SHA"; then
    RENDER_PROBLEM="it does not merge cleanly into $(default_branch)"
  else
    chown -R "$CHECK_USER:" "$DIR"
    if (cd "$DIR" &&
      timeout --kill-after=1m "$TIMEOUT" \
        setpriv --reuid="$CHECK_USER" --regid="$CHECK_USER" --init-groups \
        env -i HOME="$DIR" PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
        PYTHONDONTWRITEBYTECODE=1 \
        python3 "$DIR/base/repo/scripts/render_diff.py" "$DIR/base/repo" "$DIR/head/repo") >"$RESULT" &&
      jq -ej .diff "$RESULT" >"$CONTEXT_DIR/rendered.diff" &&
      RENDER_COMMENT="$(jq -r .comment "$RESULT")"; then
      RENDER_PROBLEM="$(jq -r 'if .failed == [] then "" else "these apps did not render: " + (.failed | join(", ")) end' "$RESULT")"
    else
      RENDER_PROBLEM="rendering its manifests failed"
    fi
  fi
  if [[ -n "$RENDER_PROBLEM" ]]; then
    echo "Rendered diff of $SHA is incomplete: $RENDER_PROBLEM" >&2
    printf '\nRENDER INCOMPLETE: %s\n' "$RENDER_PROBLEM" >>"$CONTEXT_DIR/rendered.diff"
  fi
  rm -rf "$DIR" "$RESULT"
}

# Run the repository's Vault-free checks (`just check`) as the check user on
# the default branch with commit $2 merged in. Sets PLAN_REASON when they
# fail. $1 is the PR's work directory.
run_checks() {
  local DIR="$1/check" SHA="$2" LOG BRANCH
  [[ -n "$CHECK_USER" ]] || return 0
  BRANCH="$(default_branch)"
  if ! prepare_merged "$DIR" "$SHA"; then
    PLAN_REASON="it does not merge cleanly into $BRANCH"
    rm -rf "$DIR"
    return 1
  fi
  chown -R "$CHECK_USER:" "$DIR"
  LOG="$1/check.log"
  echo "Running just check on $BRANCH with $SHA merged"
  if (cd "$DIR/repo" &&
    timeout --kill-after=1m "$TIMEOUT" \
      setpriv --reuid="$CHECK_USER" --regid="$CHECK_USER" --init-groups \
      env -i HOME="$DIR" PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 \
      PYTHONDONTWRITEBYTECODE=1 just check) >"$LOG" 2>&1; then
    rm -rf "$DIR"
    return 0
  fi
  echo "just check failed at $SHA:" >&2
  tail -n 30 "$LOG" >&2
  PLAN_REASON="the repository checks (\`just check\`) failed; see \`journalctl -u 'foreman*'\`"
  rm -rf "$DIR"
  return 1
}

# Run the adapter as the agent user in $1/repo with prompt $2; print its output.
run_agent() {
  local DIR="$1" PROMPT="$2"
  chown -R "$AGENT_USER:" "$DIR"
  cd "$DIR/repo" &&
    timeout --kill-after=1m "$TIMEOUT" \
      setpriv --reuid="$AGENT_USER" --regid="$AGENT_USER" --init-groups \
      env -i \
      HOME="$AGENT_HOME" \
      PATH=/usr/local/bin:/usr/bin:/bin \
      LANG=C.UTF-8 \
      AGENT_CONTEXT_DIR="$DIR/repo/.agent-context" \
      "$FOREMAN_ADAPTER" <"$PROMPT"
}

# Whether text $1 contains a credential value from the agent's env file.
# Reviews are posted publicly, so one that echoes a credential (say, steered
# by text in upstream release notes) is never sent anywhere.
leaks_agent_secret() {
  local TEXT="$1" LINE VALUE ENV_FILE="$AGENT_HOME/.config/foreman/agent.env"
  [[ -r "$ENV_FILE" ]] || return 1
  while IFS= read -r LINE; do
    VALUE="${LINE#*=}"
    # Short values are settings (the model name), not secrets.
    ((${#VALUE} >= 20)) || continue
    [[ "$TEXT" == *"$VALUE"* ]] && return 0
  done <"$ENV_FILE"
  return 1
}

# Call the Argo CD API: argo <path> [curl args...]. The token is read from a
# file descriptor, so it stays out of argv.
argo() {
  local API_PATH="$1"
  shift
  curl -fsS --max-time 30 -H @<(printf 'Authorization: Bearer %s\n' "$ARGOCD_TOKEN") \
    "${FOREMAN_ARGOCD_URL%/}/api/v1/$API_PATH" "$@"
}

# "<sync> <health> <operation phase> <revisions...>" for an app, after asking
# Argo CD to re-read Git.
app_state() {
  argo "applications/$1?refresh=normal" |
    jq -r '[.status.sync.status // "Unknown", .status.health.status // "Unknown",
            .status.operationState.phase // "None"]
           + ([.status.sync.revision // empty] + (.status.sync.revisions // []))
           | join(" ")'
}

# Decide whether Foreman may merge a PR without Dave. Sets PLAN_APPS to the
# Argo CD apps the PR deploys, or PLAN_REASON to why Dave must decide.
# $1 author, $2 risk, $3 PR checkout, $4 pr.json, $5 head commit.
plan_automerge() {
  local AUTHOR="$1" RISK="$2" REPO_DIR="$3" PR_JSON="$4" SHA="$5"
  PLAN_APPS=()
  PLAN_REASON=""
  if [[ -z "$ARGOCD_TOKEN" || -z "$AUTOMERGE_AUTHORS" ]]; then
    PLAN_REASON="auto-merge is not configured"
    return 1
  fi
  if [[ ",$AUTOMERGE_AUTHORS," != *",$AUTHOR,"* ]]; then
    PLAN_REASON="$AUTHOR's PRs are not auto-merged"
    return 1
  fi
  if [[ "$RISK" != low ]]; then
    PLAN_REASON="the review rated it $RISK risk"
    return 1
  fi
  # The reviewer did not see everything the merge would deploy.
  if [[ -n "${RENDER_PROBLEM:-}" ]]; then
    PLAN_REASON="its rendered diff is incomplete: $RENDER_PROBLEM"
    return 1
  fi
  # The rating comes from an agent that reads untrusted release notes, so a
  # fixed limit sits under it: the PR's update-type labels (added by
  # renovate.json) must all be allowed types.
  local TYPE TYPES
  TYPES="$(jq -r '[.labels[].name | select(startswith("update:")) | ltrimstr("update:")] | join(" ")' "$PR_JSON")"
  if [[ -z "$TYPES" ]]; then
    PLAN_REASON="it has no update-type label"
    return 1
  fi
  for TYPE in $TYPES; do
    if [[ ",$AUTOMERGE_UPDATE_TYPES," != *",$TYPE,"* ]]; then
      PLAN_REASON="$TYPE updates are not auto-merged"
      return 1
    fi
  done
  # Every status on the head must have passed, including Renovate's
  # renovate/stability-days release-age check.
  local PENDING
  PENDING="$(jq -r '[.statusCheckRollup[]?
      | {name: (.context // .name),
         state: (if .__typename == "CheckRun"
                 then (if .status == "COMPLETED" then .conclusion else .status end)
                 else .state end)}
      | select(.state | IN("SUCCESS", "NEUTRAL", "SKIPPED") | not)
      | "\(.name) (\(.state | ascii_downcase))"] | join(", ")' "$PR_JSON")"
  if [[ -n "$PENDING" ]]; then
    PLAN_REASON="its status checks have not passed: $PENDING"
    return 1
  fi
  plan_deploy "$REPO_DIR" "$PR_JSON" "$SHA"
}

# Whether a PR is one Foreman never merges (Talos, Kubernetes, Cilium). Sets
# PLAN_REASON when it is.
is_protected() {
  local PR_JSON="$1" FILE PREFIX NAMES
  local -a PREFIXES
  IFS=, read -r -a PREFIXES <<<"$PROTECTED_PATHS"
  while read -r FILE; do
    for PREFIX in "${PREFIXES[@]}"; do
      if [[ -n "$PREFIX" && "$FILE" == "$PREFIX"* ]]; then
        PLAN_REASON="it changes $FILE, which Foreman never merges"
        return 0
      fi
    done
  done < <(jq -r '.files[].path' "$PR_JSON")
  NAMES="$(jq -r '"\(.title // "") \(.headRefName // "")"' "$PR_JSON")"
  if [[ -n "$PROTECTED_PATTERN" ]] && grep -qiE "$PROTECTED_PATTERN" <<<"$NAMES"; then
    PLAN_REASON="it updates Talos, Kubernetes, Cilium or Semaphore, which Foreman never merges"
    return 0
  fi
  return 1
}

# Work out which Argo CD apps a PR deploys, check each can be synced now, and
# run the repository checks. Sets PLAN_APPS, or PLAN_REASON and fails.
# $1 PR checkout, $2 pr.json, $3 head commit.
plan_deploy() {
  local REPO_DIR="$1" PR_JSON="$2" SHA="$3"
  local FILE APP_DIR MANIFEST NAME STATE
  local -A APPS=()
  PLAN_APPS=()
  PLAN_REASON=""
  if [[ -z "$ARGOCD_TOKEN" ]]; then
    PLAN_REASON="Foreman has no Argo CD token"
    return 1
  fi
  if is_protected "$PR_JSON"; then
    return 1
  fi
  while read -r FILE; do
    case "$FILE" in
      ansible/*)
        # Merged only: Dave runs playbooks (listed in the morning report).
        ;;
      kubernetes/apps/argocd/applications/*.yaml)
        # An Application manifest (often a chart bump): the argocd app applies
        # it, then the Application itself syncs.
        APPS[argocd]=1
        NAME="$(awk '/^metadata:/ {m = 1; next} m && /^  name:/ {print $2; exit}' "$REPO_DIR/$FILE")"
        if [[ -z "$NAME" ]]; then
          PLAN_REASON="Foreman could not read the Application name in $FILE"
          return 1
        fi
        APPS["$NAME"]=1
        ;;
      kubernetes/apps/argocd/*)
        APPS[argocd]=1
        ;;
      kubernetes/apps/*/*)
        APP_DIR="${FILE#kubernetes/apps/}"
        APP_DIR="${APP_DIR%%/*}"
        NAME=""
        for MANIFEST in "$REPO_DIR"/kubernetes/apps/argocd/applications/*.yaml; do
          # Helm apps reference files inside the directory; directory apps
          # end with "path: kubernetes/apps/<dir>" and no trailing slash.
          grep -qE "kubernetes/apps/$APP_DIR(/|[\"']?[[:space:]]*\$)" "$MANIFEST" || continue
          NAME="$(awk '/^metadata:/ {m = 1; next} m && /^  name:/ {print $2; exit}' "$MANIFEST")"
          APPS["$NAME"]=1
        done
        if [[ -z "$NAME" ]]; then
          PLAN_REASON="no Argo CD Application deploys $FILE"
          return 1
        fi
        ;;
      *)
        PLAN_REASON="$FILE is outside the paths Foreman merges"
        return 1
        ;;
    esac
  done < <(jq -r '.files[].path' "$PR_JSON")

  # Syncing an app deploys everything pending for it, so only merge when each
  # app is in sync and healthy now; otherwise Dave's own unsynced change would
  # ride along. The argocd app goes first: it applies Application manifests.
  local -a ORDER=()
  [[ -n "${APPS[argocd]:-}" ]] && ORDER+=(argocd)
  for NAME in "${!APPS[@]}"; do
    [[ "$NAME" == argocd ]] || ORDER+=("$NAME")
  done
  for NAME in "${ORDER[@]}"; do
    if ! STATE="$(app_state "$NAME")"; then
      PLAN_REASON="Foreman could not read $NAME from Argo CD"
      return 1
    fi
    if [[ ",${FOREMAN_ARGOCD_EXCLUDED_APPS:-}," == *",$NAME,"* ]]; then
      PLAN_REASON="$NAME syncs need Dave's approval"
      return 1
    fi
    if [[ "$STATE" != "Synced Healthy "* || "$STATE" == *" Running "* ]]; then
      PLAN_REASON="$NAME is not synced and healthy before the merge (${STATE%% [0-9a-f]*})"
      return 1
    fi
    PLAN_APPS+=("$NAME")
  done
  run_checks "$(dirname "$REPO_DIR")" "$SHA"
}

# Wait until an app has synced a revision containing $2 and is healthy,
# requesting a sync (without pruning) if Argo CD has not started one.
deploy_app() {
  local APP="$1" MERGE_SHA="$2"
  local DEADLINE=$((SECONDS + SYNC_TIMEOUT)) REQUESTED=0 STATE SYNC HEALTH PHASE REV HAS_MERGE
  local -a REVS
  while ((SECONDS < DEADLINE)); do
    STATE="$(app_state "$APP" || true)"
    read -r SYNC HEALTH PHASE <<<"$STATE"
    read -r -a REVS <<<"$STATE"
    # Multi-source apps list a revision per source (chart versions too); the
    # merge has reached the app once any Git revision contains it.
    HAS_MERGE=0
    for REV in "${REVS[@]:3}"; do
      if [[ "$REV" =~ ^[0-9a-f]{40}$ ]] && contains_commit "$REV" "$MERGE_SHA"; then
        HAS_MERGE=1
        break
      fi
    done
    if ((HAS_MERGE)); then
      if [[ "$SYNC" == Synced && "$HEALTH" == Healthy && "$PHASE" != Running ]]; then
        return 0
      fi
      if [[ "$PHASE" == Failed || "$PHASE" == Error ]]; then
        DEPLOY_ERROR="the sync of $APP ended $PHASE"
        return 1
      fi
      # A second request covers the argocd app syncing itself: its first sync
      # renders the old Application spec (e.g. the previous chart version) and
      # only applies the new one, leaving it OutOfSync until synced again.
      # Only accepted requests count: Argo CD refuses them while it restarts.
      if [[ "$SYNC" == OutOfSync && "$PHASE" != Running ]] && ((REQUESTED < 2)); then
        if argo "applications/$APP/sync" -X POST -H 'Content-Type: application/json' \
          --data '{"prune": false, "strategy": {"hook": {}}}' >/dev/null; then
          REQUESTED=$((REQUESTED + 1))
        else
          echo "Sync request for $APP was refused; retrying" >&2
        fi
      fi
    fi
    sleep 15
  done
  DEPLOY_ERROR="$APP was not synced and healthy within ${SYNC_TIMEOUT}s (last: ${STATE:-unknown})"
  return 1
}

# Whether commit $1 is $2 or contains it.
contains_commit() {
  [[ "$1" == "$2" ]] && return 0
  git -C "$MIRROR" cat-file -e "$1^{commit}" 2>/dev/null || refresh_mirror
  git -C "$MIRROR" merge-base --is-ancestor "$2" "$1" 2>/dev/null
}

# Merge a PR and deploy its apps. Posts the outcome on the PR; notifies Dave
# only on failure.
merge_and_deploy() {
  local PR="$1" SHA="$2" URL="$3" TITLE="$4" EXTRA_MARKER="${5:-}"
  local MERGE_SHA APP DONE=() NOTE
  if ! gh pr merge "$PR" --repo "$FOREMAN_REPO" --squash --match-head-commit "$SHA" >/dev/null; then
    notify "Foreman: could not merge PR #$PR" "$(pr_link "$TITLE" "$URL")"$'\n\n'"The PR is low risk but the merge failed. Check \`journalctl -u foreman\`." 8 "$URL"
    return 1
  fi
  MERGE_SHA="$(gh pr view "$PR" --repo "$FOREMAN_REPO" --json mergeCommit --jq .mergeCommit.oid)"
  echo "Merged PR #$PR as $MERGE_SHA"
  refresh_mirror
  for APP in "${PLAN_APPS[@]}"; do
    DEPLOY_ERROR=""
    if ! deploy_app "$APP" "$MERGE_SHA"; then
      NOTE="Merged as $MERGE_SHA. Synced: ${DONE[*]:-none}. Failed: $DEPLOY_ERROR. Foreman left the app as it is for you to inspect."
      gh pr comment "$PR" --repo "$FOREMAN_REPO" \
        --body "Foreman: $NOTE"$'\n\n'"<!-- foreman:deploy-failed sha=$MERGE_SHA -->$EXTRA_MARKER" >/dev/null || true
      notify "Foreman: sync failed after merging PR #$PR" "$(pr_link "$TITLE" "$URL")"$'\n\n'"$NOTE" 8 "$URL"
      return 1
    fi
    DONE+=("$APP")
    echo "Synced $APP at $MERGE_SHA"
  done
  NOTE="merged as $MERGE_SHA"
  if ((${#DONE[@]})); then
    NOTE+="; synced and healthy: ${DONE[*]}"
  else
    NOTE+="; no Argo CD app to sync"
  fi
  gh pr comment "$PR" --repo "$FOREMAN_REPO" \
    --body "Foreman: $NOTE."$'\n\n'"<!-- foreman:deployed sha=$MERGE_SHA -->$EXTRA_MARKER" >/dev/null || true
}

already_reviewed() {
  local PR="$1" SHA="$2" BODIES
  # Capture first: grep -q exiting early would SIGPIPE gh, and pipefail would
  # then report "not reviewed" and post a duplicate.
  BODIES="$(gh api --paginate "repos/$FOREMAN_REPO/issues/$PR/comments" --jq '.[].body')"
  grep -qF "foreman:review sha=$SHA" <<<"$BODIES"
}

# Review one PR commit. MODE "requested" (from /foreman review) only posts the
# review and tells Dave it is ready: auto-merge happens only on the first review
# of a commit, so asking again can never turn into a merge.
review_one() {
  local PR="$1" SHA="$2" MODE="${3:-scheduled}"
  local DIR="$WORK_ROOT/pr-$PR"
  local CONTEXT_DIR="$DIR/repo/.agent-context"
  local OUTPUT BODY

  refresh_mirror "+refs/pull/$PR/head:refs/pr/$PR"
  prepare_checkout "$DIR" "$SHA"
  # Fetch the diff first, then confirm the head is still $SHA: GitHub serves
  # both for the live head, so a push after listing would otherwise pair this
  # checkout with a newer commit's diff and metadata.
  gh pr diff "$PR" --repo "$FOREMAN_REPO" >"$CONTEXT_DIR/pr.diff"
  gh pr view "$PR" --repo "$FOREMAN_REPO" \
    --json number,title,body,author,url,baseRefName,headRefName,headRefOid,files,labels,statusCheckRollup \
    >"$CONTEXT_DIR/pr.json"
  local LIVE_HEAD
  LIVE_HEAD="$(jq -r .headRefOid "$CONTEXT_DIR/pr.json")"
  if [[ "$LIVE_HEAD" != "$SHA" ]]; then
    echo "PR #$PR moved from $SHA to $LIVE_HEAD; skipping this review"
    rm -rf "$DIR"
    return "$HEAD_MOVED"
  fi

  render_changes "$DIR" "$SHA" "$CONTEXT_DIR"
  echo "Reviewing PR #$PR at $SHA with $AGENT_NAME"
  if ! OUTPUT="$(run_agent "$DIR" "$FOREMAN_PROMPT_DIR/pr-review.md")"; then
    record_error "The $AGENT_NAME adapter failed for PR #$PR"
    notify_failure_once "$PR-$SHA" "Foreman: review of PR #$PR failed" \
      "[PR #$PR]($(pr_url "$PR")): The $AGENT_NAME adapter failed or timed out. Foreman retries at the next scheduled review. Check \`journalctl -u foreman\`." "$(pr_url "$PR")"
    return 0
  fi
  if [[ -z "${OUTPUT//[[:space:]]/}" ]]; then
    record_error "The $AGENT_NAME adapter returned nothing for PR #$PR"
    notify_failure_once "$PR-$SHA" "Foreman: review of PR #$PR failed" \
      "[PR #$PR]($(pr_url "$PR")): The $AGENT_NAME adapter returned no review. Foreman retries at the next scheduled review. Check \`journalctl -u foreman\`." "$(pr_url "$PR")"
    return 0
  fi
  if leaks_agent_secret "$OUTPUT"; then
    record_error "The review of PR #$PR contains an agent credential; not posted"
    notify_failure_once "$PR-$SHA-leak" "Foreman: review of PR #$PR leaked a credential" \
      "[PR #$PR]($(pr_url "$PR")): The review contained a value from the agent's credentials, so Foreman did not post it. The PR may carry a prompt injection; rotate the agent token and inspect the PR." "$(pr_url "$PR")"
    return 0
  fi

  BODY="$DIR/comment.md"
  # GitHub rejects comments over 65,536 characters; the review matters more.
  if ((${#OUTPUT} + ${#RENDER_COMMENT} > 65000)); then
    RENDER_COMMENT="_Rendered changes left out: the comment would be too long._"
  fi
  {
    printf '%s\n\n' "$OUTPUT"
    [[ -z "$RENDER_COMMENT" ]] || printf '%s\n\n' "$RENDER_COMMENT"
    printf -- '---\n'
    printf '<sub>Automated review by foreman (%s) of %s.</sub>\n' "$AGENT_NAME" "$SHA"
    printf '<!-- foreman:review sha=%s -->\n' "$SHA"
  } >"$BODY"
  gh pr comment "$PR" --repo "$FOREMAN_REPO" --body-file "$BODY" >/dev/null
  echo "Posted review on PR #$PR"

  local RISK TITLE URL AUTHOR
  # Only the exact first line the prompt asks for counts; anything else is
  # "unknown" and waits for Dave.
  RISK="$(head -n 1 <<<"$OUTPUT" | tr -d '\r' | sed -nE 's/^Risk: (low|medium|high)[[:space:]]*$/\1/p')"
  RISK="${RISK:-unknown}"
  TITLE="$(jq -r .title "$CONTEXT_DIR/pr.json")"
  URL="$(jq -r .url "$CONTEXT_DIR/pr.json")"
  AUTHOR="$(jq -r .author.login "$CONTEXT_DIR/pr.json")"

  if [[ "$MODE" == requested ]]; then
    # Dave asked on the PR; command_review's reply there is his answer.
    :
  elif plan_automerge "$AUTHOR" "$RISK" "$DIR/repo" "$CONTEXT_DIR/pr.json" "$SHA"; then
    merge_and_deploy "$PR" "$SHA" "$URL" "$TITLE" || true
  else
    echo "Not auto-merging PR #$PR: $PLAN_REASON"
    # Dave hears about a PR only when it needs him: anything not low risk, or
    # a low-risk Renovate PR Foreman may not merge on its own. His own
    # low-risk PRs are already in his hands.
    case "$RISK" in
      high) notify "PR #$PR is not safe to merge (high risk)" "$(pr_link "$TITLE" "$URL")" 8 "$URL" ;;
      medium | unknown) notify "PR #$PR needs your review ($RISK risk)" "$(pr_link "$TITLE" "$URL")" 5 "$URL" ;;
      low)
        if [[ ",$AUTOMERGE_AUTHORS," == *",$AUTHOR,"* ]]; then
          notify "PR #$PR needs you" "$(pr_link "$TITLE" "$URL")"$'\n\n'"Low risk, but $PLAN_REASON." 4 "$URL"
        fi
        ;;
    esac
  fi
  rm -rf "$DIR"
}

# Whether commit $1 is at least DIGEST_MIN_AGE_DAYS old. Fails closed: a commit
# whose date cannot be read counts as too new.
digest_cooled_down() {
  local SHA="$1" DATE COMMITTED
  DATE="$(gh api "repos/$FOREMAN_REPO/commits/$SHA" --jq .commit.committer.date)" || return 1
  [[ -n "$DATE" ]] || return 1
  COMMITTED="$(date -d "$DATE" +%s)" || return 1
  (($(date +%s) - COMMITTED >= DIGEST_MIN_AGE_DAYS * 86400))
}

review_all() {
  local COUNT=0 PR SHA AUTHOR IS_DIGEST
  while read -r PR SHA AUTHOR IS_DIGEST; do
    if [[ -n "$AUTHORS" && ",$AUTHORS," != *",$AUTHOR,"* ]]; then
      continue
    fi
    if [[ ",$AUTOMERGE_AUTHORS," == *",$AUTHOR,"* ]] && ! in_merge_window; then
      echo "PR #$PR waits for the merge window ($MERGE_HOURS $FOREMAN_TIMEZONE)"
      continue
    fi
    if already_reviewed "$PR" "$SHA"; then
      continue
    fi
    if [[ "$IS_DIGEST" == true && ",$AUTOMERGE_AUTHORS," == *",$AUTHOR,"* ]] &&
      ! digest_cooled_down "$SHA"; then
      echo "PR #$PR waits until its digest is $DIGEST_MIN_AGE_DAYS days old"
      continue
    fi
    if ((COUNT >= MAX_PRS)); then
      echo "Reached $MAX_PRS reviews this run; the rest wait for the next run"
      break
    fi
    COUNT=$((COUNT + 1))
    refresh_github_token
    # Each review runs in its own process so one failing PR (for example, a
    # push between listing and fetching) does not stop the others.
    local STATUS=0
    "$0" --review-one "$PR" "$SHA" || STATUS=$?
    if ((STATUS == HEAD_MOVED)); then
      # A newer commit landed; the next run reviews it.
      continue
    elif ((STATUS != 0)); then
      record_error "Review of PR #$PR failed"
      notify_failure_once "$PR-$SHA" "Foreman: review of PR #$PR failed" \
        "[PR #$PR]($(pr_url "$PR")): Foreman could not prepare or post the review. Foreman retries at the next scheduled review. Check \`journalctl -u foreman\`." "$(pr_url "$PR")"
    fi
  done < <(
    gh pr list --repo "$FOREMAN_REPO" --state open --limit 100 \
      --json number,headRefOid,author,isDraft,labels \
      --jq '.[] | select(.isDraft | not) | "\(.number) \(.headRefOid) \(.author.login) \(any(.labels[]; .name == "update:digest"))"'
  )
}

# Reply on a PR to a command comment, marking the command handled.
reply_command() {
  local PR="$1" COMMENT_ID="$2" MESSAGE="$3"
  gh pr comment "$PR" --repo "$FOREMAN_REPO" \
    --body "Foreman: $MESSAGE"$'\n\n'"<!-- foreman:command id=$COMMENT_ID -->" >/dev/null
}

# Carry out one "/foreman merge" from an approver: merge the head commit
# Foreman last reviewed and sync its apps, with the same deploy checks as
# auto-merge. The approval covers what Dave read, so a newer push needs a new
# command.
command_merge() {
  local PR="$1" COMMENT_ID="$2"
  local DIR="$WORK_ROOT/pr-$PR" PR_JSON HEAD REVIEWED TITLE URL STATE
  PR_JSON="$(gh pr view "$PR" --repo "$FOREMAN_REPO" \
    --json number,title,url,state,headRefOid,headRefName,files,comments)"
  STATE="$(jq -r .state <<<"$PR_JSON")"
  HEAD="$(jq -r .headRefOid <<<"$PR_JSON")"
  TITLE="$(jq -r .title <<<"$PR_JSON")"
  URL="$(jq -r .url <<<"$PR_JSON")"
  REVIEWED="$(jq -r '[.comments[].body | capture("foreman:review sha=(?<sha>[0-9a-f]{40})").sha] | last // ""' <<<"$PR_JSON")"
  if [[ "$STATE" != OPEN ]]; then
    reply_command "$PR" "$COMMENT_ID" "not merging: the PR is ${STATE,,}."
    return 0
  fi
  if [[ "$HEAD" != "$REVIEWED" ]]; then
    reply_command "$PR" "$COMMENT_ID" "not merging: the PR changed since the review you approved. Foreman will review $HEAD; comment \`/foreman merge\` again after that."
    return 0
  fi
  refresh_mirror "+refs/pull/$PR/head:refs/pr/$PR"
  prepare_checkout "$DIR" "$HEAD"
  jq '{files, title, headRefName}' <<<"$PR_JSON" >"$DIR/pr.json"
  if ! plan_deploy "$DIR/repo" "$DIR/pr.json" "$HEAD"; then
    reply_command "$PR" "$COMMENT_ID" "not merging: $PLAN_REASON."
    notify "Foreman: could not merge PR #$PR" "$(pr_link "$TITLE" "$URL")"$'\n\n'"$PLAN_REASON." 5 "$URL"
    return 0
  fi
  echo "Merging PR #$PR at $HEAD on Dave's command"
  merge_and_deploy "$PR" "$HEAD" "$URL" "$TITLE" $'\n'"<!-- foreman:command id=$COMMENT_ID -->" || true
  rm -rf "$DIR"
}

# Carry out one "/foreman review": review the current head again, without
# auto-merging. A later "/foreman merge" then merges this reviewed commit.
command_review() {
  local PR="$1" COMMENT_ID="$2" HEAD
  HEAD="$(gh pr view "$PR" --repo "$FOREMAN_REPO" --json headRefOid --jq .headRefOid)"
  echo "Re-reviewing PR #$PR at $HEAD on Dave's command"
  local STATUS=0
  "$0" --review-one "$PR" "$HEAD" requested || STATUS=$?
  if ((STATUS == 0)); then
    reply_command "$PR" "$COMMENT_ID" "re-reviewed $HEAD (review above). Comment \`/foreman merge\` to merge it."
  elif ((STATUS == HEAD_MOVED)); then
    reply_command "$PR" "$COMMENT_ID" "a new commit was pushed while I prepared the review of $HEAD, so I skipped it. Comment \`/foreman review\` again to review the new head."
  else
    record_error "Requested review of PR #$PR failed"
    reply_command "$PR" "$COMMENT_ID" "the review of $HEAD failed. Check \`journalctl -u foreman-commands\`."
  fi
}

# Find approvers' unhandled "/foreman <command>" comments on open PRs. MODE
# "ack" only adds an 👀 reaction (done before waiting for the lock, so Dave
# sees the command was seen even while a review runs); "run" carries them out.
commands() {
  local MODE="${1:-run}" PR COMMENTS
  [[ -n "$APPROVERS" ]] || return 0
  while read -r PR; do
    COMMENTS="$(gh api --paginate "repos/$FOREMAN_REPO/issues/$PR/comments" | jq -s 'add // []')"
    while IFS=$'\t' read -r COMMENT_ID AUTHOR COMMAND; do
      [[ ",$APPROVERS," == *",$AUTHOR,"* ]] || continue
      if jq -e --arg m "foreman:command id=$COMMENT_ID " \
        'any(.[]; (.body + " ") | contains($m))' <<<"$COMMENTS" >/dev/null; then
        continue
      fi
      if [[ "$MODE" == ack ]]; then
        gh api -X POST "repos/$FOREMAN_REPO/issues/comments/$COMMENT_ID/reactions" \
          -f content=eyes >/dev/null || echo "Could not react to comment $COMMENT_ID" >&2
        continue
      fi
      case "$COMMAND" in
        merge) command_merge "$PR" "$COMMENT_ID" ;;
        review) command_review "$PR" "$COMMENT_ID" ;;
        *) reply_command "$PR" "$COMMENT_ID" "unknown command \`/foreman $COMMAND\`. Try \`/foreman merge\` or \`/foreman review\`." ;;
      esac
    done < <(jq -r '.[] | select(.body | test("^\\s*/foreman\\b"; "i"))
                    | [.id, .user.login,
                       (.body | capture("^\\s*/foreman[\\s-]*(?<c>[a-z]*)"; "i").c | ascii_downcase)]
                    | @tsv' <<<"$COMMENTS")
  done < <(gh pr list --repo "$FOREMAN_REPO" --state open --limit 100 --json number --jq '.[].number')
}

# The first line of the latest PR comment containing marker $2, or nothing.
# Markers: "foreman:review" (line is "Risk: low"), "foreman:deploy" (the
# merge and sync outcome).
latest_marker_line() {
  local BODIES
  BODIES="$(gh api --paginate "repos/$FOREMAN_REPO/issues/$1/comments" |
    jq -r -s --arg m "$2" 'add // [] | .[] | select(.body | contains($m)) | .body | split("\n")[0]')"
  tail -n 1 <<<"$BODIES"
}

# Add field $3 to each PR in JSON file $1 from latest_marker_line with marker $2.
annotate_prs() {
  local FILE="$1" MARKER="$2" FIELD="$3" PR
  while read -r PR; do
    jq -n --argjson number "$PR" --arg value "$(latest_marker_line "$PR" "$MARKER")" \
      '{number: $number, value: $value}'
  done < <(jq -r '.[].number' "$FILE") |
    jq -s --slurpfile prs "$FILE" --arg field "$FIELD" \
      '(map({(.number | tostring): .value}) | add // {}) as $v
       | $prs[0] | map(. + {($field): ($v[.number | tostring] // "")})'
}

digest() {
  local DIR="$WORK_ROOT/digest"
  local CONTEXT_DIR="$DIR/repo/.agent-context"
  local BRANCH SINCE NOW OUTPUT TODAY

  refresh_mirror
  BRANCH="$(git -C "$MIRROR" symbolic-ref --short HEAD)"
  prepare_checkout "$DIR" "refs/heads/$BRANCH"
  SINCE="$(date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%SZ)"
  NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  TODAY="$(TZ="${FOREMAN_TIMEZONE:-UTC}" date '+%a %b %-d')"

  printf 'from %s\nto   %s\nbranch %s\n' "$SINCE" "$NOW" "$BRANCH" >"$CONTEXT_DIR/window.txt"
  git -C "$DIR/repo" log --since="$SINCE" --pretty='%h %ad %an: %s' --date=iso-strict \
    >"$CONTEXT_DIR/commits.txt"
  gh pr list --repo "$FOREMAN_REPO" --state merged --limit 100 --search "merged:>=$SINCE" \
    --json number,title,url,author,mergedAt >"$DIR/merged.json"
  annotate_prs "$DIR/merged.json" "foreman:deploy" foreman >"$CONTEXT_DIR/merged-prs.json"
  gh pr list --repo "$FOREMAN_REPO" --state open --limit 100 \
    --json number,title,url,author,isDraft,createdAt >"$DIR/open.json"
  annotate_prs "$DIR/open.json" "foreman:review sha=" risk >"$CONTEXT_DIR/open-prs.json"
  if [[ -n "$ARGOCD_TOKEN" ]]; then
    argo applications |
      jq '[.items[] | {name: .metadata.name, project: .spec.project,
                       sync: .status.sync.status, health: .status.health.status}
           | select(.sync != "Synced" or .health != "Healthy")]' \
        >"$CONTEXT_DIR/argocd-apps.json" ||
      echo '[]' >"$CONTEXT_DIR/argocd-apps.json"
  fi

  if [[ ! -s "$CONTEXT_DIR/commits.txt" ]] && [[ "$(jq length "$CONTEXT_DIR/open-prs.json")" == 0 ]]; then
    echo "Quiet day; sending a short report without the agent"
    notify "Foreman morning report · $TODAY" \
      "Nothing changed in the last 24 hours, and no PRs are waiting." 1
    rm -rf "$DIR"
    return 0
  fi

  echo "Writing the morning report with $AGENT_NAME"
  if ! OUTPUT="$(run_agent "$DIR" "$FOREMAN_PROMPT_DIR/digest.md")" ||
    [[ -z "${OUTPUT//[[:space:]]/}" ]]; then
    record_error "The $AGENT_NAME adapter failed to write the morning report"
    notify "Foreman: morning report failed" \
      "The $AGENT_NAME adapter failed, timed out, or wrote nothing. Check \`journalctl -u foreman-digest\`." 5
    return 1
  fi
  if leaks_agent_secret "$OUTPUT"; then
    record_error "The morning report contains an agent credential; not sent"
    notify "Foreman: morning report withheld" \
      "The report contained a value from the agent's credentials, so Foreman did not send it. Rotate the agent token and check \`journalctl -u foreman-digest\`." 8
    return 1
  fi
  notify "Foreman morning report · $TODAY" "$OUTPUT" 4
  echo "Sent the morning report"
  rm -rf "$DIR"
}

case "${1:-review}" in
  --review-one)
    review_one "$2" "$3" "${4:-scheduled}"
    ;;
  review | digest | commands)
    mkdir -p "$WORK_ROOT"
    chmod 0711 "$STATE_DIR" "$WORK_ROOT"
    [[ "$1" == commands ]] && commands ack
    # One job at a time: both use the mirror and the agent's home.
    exec 9>"$STATE_DIR/lock"
    flock 9
    : >"$ERRORS"
    JOB="$1"
    finish() {
      local STATUS="$1" ERROR=""
      rm -rf "${WORK_ROOT:?}"/pr-* "$WORK_ROOT/digest"
      # Failure marks only stop repeat alerts for one PR commit; that commit
      # is long gone after a month.
      find "$STATE_DIR" -maxdepth 1 -name 'failed-*' -mtime +30 -delete || true
      [[ -s "$ERRORS" ]] && ERROR="$(tail -n 1 "$ERRORS")"
      ((STATUS == 0)) || ERROR="${ERROR:-foreman $JOB exited $STATUS}"
      report_heartbeat "$JOB" "$ERROR"
    }
    trap 'finish $?' EXIT
    trap 'exit 143' TERM
    case "$1" in
      digest) digest ;;
      commands) commands run ;;
      *) review_all ;;
    esac
    ;;
  *)
    echo "usage: foreman [review|digest|commands]" >&2
    exit 2
    ;;
esac
