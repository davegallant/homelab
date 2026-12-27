#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# Warns through Gotify when a guest has no recent backup on TrueNAS, or its
# newest one is much smaller than the one before. A job that never runs reports
# no failure, so nothing else would notice.
#
# Usage: backup-check <vmid>...
set -euo pipefail

if (($# == 0)); then
  echo "usage: backup-check <vmid>..." >&2
  exit 1
fi

# Overridden by tests.
TARGET_PATH="${TARGET_PATH:-/mnt/pve/proxmox-backups}"
NODES_DIR="${NODES_DIR:-/etc/pve/nodes}"
NOTIFY="${NOTIFY:-/etc/smartmontools/run.d/20gotify}"
# At 07:00 last night's backups are under 8 hours old and those of the night
# before are over 24.
MAX_AGE_HOURS="${MAX_AGE_HOURS:-20}"
MIN_PERCENT="${MIN_PERCENT:-70}"
# Set to "TEST: " to try the alert.
ALERT_PREFIX="${ALERT_PREFIX:-}"

# Print "<vmid> (<name>)", or only the ID for an unknown guest.
label() {
  local NAME
  NAME="$(cat "$NODES_DIR"/*/{qemu-server,lxc}/"$1.conf" 2>/dev/null \
    | awk '/^\[/ { exit } $1 == "name:" || $1 == "hostname:" { print $2; exit }')" || true
  echo "$1${NAME:+ ($NAME)}"
}

PROBLEMS=()
if ! mountpoint -q "$TARGET_PATH"; then
  PROBLEMS+=("$TARGET_PATH is not mounted, so no backup could be checked.")
else
  NOW="$(date +%s)"
  for VMID in "$@"; do
    # Newest first: "<mtime> <size>". Logs, notes and unfinished files do not match.
    mapfile -t DUMPS < <(find "$TARGET_PATH/dump" -maxdepth 1 -type f -regextype posix-extended \
      -regex ".*/vzdump-(qemu|lxc)-$VMID-[0-9_-]+\.(vma|tar)(\.(zst|gz|lzo))?" \
      -printf '%Ts %s\n' | sort -rn)
    if ((${#DUMPS[@]} == 0)); then
      PROBLEMS+=("$(label "$VMID"): no backup")
      continue
    fi
    read -r TIME SIZE <<<"${DUMPS[0]}"
    AGE=$(((NOW - TIME) / 3600))
    echo "$VMID age=${AGE}h size=$SIZE"
    if ((AGE >= MAX_AGE_HOURS)); then
      PROBLEMS+=("$(label "$VMID"): newest backup is $AGE hours old")
    elif ((${#DUMPS[@]} > 1)); then
      read -r _ PREVIOUS <<<"${DUMPS[1]}"
      if ((SIZE * 100 < PREVIOUS * MIN_PERCENT)); then
        PROBLEMS+=("$(label "$VMID"): newest backup is $((SIZE * 100 / PREVIOUS))% of the previous size")
      fi
    fi
  done
fi

if ((${#PROBLEMS[@]} == 0)); then
  echo "all $# guests have a recent backup"
  exit 0
fi
MESSAGE="$(printf '%s\n' "${PROBLEMS[@]}")"
echo "$MESSAGE"
GOTIFY_PRIORITY=8 SMARTD_SUBJECT="${ALERT_PREFIX}VM backups need attention" \
  SMARTD_FULLMESSAGE="$MESSAGE" "$NOTIFY"
