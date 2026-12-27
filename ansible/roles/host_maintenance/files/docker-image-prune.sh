#!/usr/bin/env bash
# Managed by Ansible (roles/host_maintenance).
# Removes images no container uses that were pulled over 30 days ago. Keeps the
# newest unused image of every repository still in use, for rollback.
# Set DRY_RUN=1 to only list what would go.
set -euo pipefail

KEEP_DAYS="${KEEP_DAYS:-30}"
DRY_RUN="${DRY_RUN:-}"
CUTOFF="$(date -u -d "$KEEP_DAYS days ago" '+%Y-%m-%d %H:%M:%S')"

declare -A USED_IDS=() USED_REPOS=() ROLLBACK_KEPT=()
CONTAINERS="$(docker ps --all --quiet --no-trunc)"
for CONTAINER in $CONTAINERS; do
  ID="$(docker inspect --format '{{.Image}}' "$CONTAINER")"
  USED_IDS["$ID"]=1
done

# "<pull time>|<repository>|<reference>|<image id>", newest pull first. Pull
# time, because some images carry a fixed or upstream build date.
IMAGES="$(docker image ls --no-trunc --digests --format '{{.Repository}}|{{.Tag}}|{{.Digest}}|{{.ID}}')"
ROWS=()
while IFS='|' read -r REPO TAG DIGEST ID; do
  [[ -n "$ID" ]] || continue
  if [[ -n "${USED_IDS[$ID]:-}" ]]; then
    USED_REPOS["$REPO"]=1
    continue
  fi
  if [[ "$REPO" == "<none>" ]]; then
    REF="$ID"
  elif [[ "$TAG" != "<none>" ]]; then
    REF="$REPO:$TAG"
  else
    REF="$REPO@$DIGEST"
  fi
  PULLED="$(docker image inspect --format '{{.Metadata.LastTagTime}}' "$ID")"
  ROWS+=("${PULLED:0:19}|$REPO|$REF")
done <<<"$IMAGES"

REMOVED=0
FAILED=0
if ((${#ROWS[@]} > 0)); then
  while IFS='|' read -r PULLED REPO REF; do
    if [[ -n "${USED_REPOS[$REPO]:-}" && -z "${ROLLBACK_KEPT[$REPO]:-}" ]]; then
      ROLLBACK_KEPT["$REPO"]=1
      continue
    fi
    # Year 1 means Docker does not know the pull time: leave the image alone.
    if [[ "$PULLED" == 0001-* || ! "$PULLED" < "$CUTOFF" ]]; then
      continue
    fi
    echo "${DRY_RUN:+would remove }$REF (pulled $PULLED)"
    if [[ -z "$DRY_RUN" ]] && ! docker image rm "$REF" >/dev/null; then
      FAILED=$((FAILED + 1))
      continue
    fi
    REMOVED=$((REMOVED + 1))
  done < <(printf '%s\n' "${ROWS[@]}" | sort -r)
fi

echo "docker-image-prune ${DRY_RUN:+dry-run }removed=$REMOVED failed=$FAILED"
((FAILED == 0))
