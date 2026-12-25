#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# smartd runs this for every disk warning, next to 10mail. Proxmox forwards the
# mail at a priority that makes no sound, so this pushes the warning to Gotify
# directly, with the server and token of Proxmox's own "gotify" target.
set -euo pipefail

# PVE_CONFIG_DIR is overridden by tests.
CONFIG_DIR="${PVE_CONFIG_DIR:-/etc/pve}"
TARGET=gotify
# iGotify sends exactly 10 as an iOS critical alert, which sounds even when the
# phone is muted or in Do Not Disturb. 8 and 9 stay silent on a muted phone.
# storage-health.sh also sends through this script and lowers the priority.
PRIORITY="${GOTIFY_PRIORITY:-10}"

# Print setting $2 of the gotify target in the section config file $1.
setting() {
  awk -v section="gotify: $TARGET" -v key="$2" '
    /^[^[:space:]]/ { found = ($0 == section) }
    found && $1 == key { print $2; exit }' "$1"
}

SERVER="$(setting "$CONFIG_DIR/notifications.cfg" server)"
TOKEN="$(setting "$CONFIG_DIR/priv/notifications.cfg" token)"
if [[ -z "$SERVER" || -z "$TOKEN" ]]; then
  echo "smartd-gotify: Proxmox has no usable $TARGET target" >&2
  exit 1
fi

# The token comes from a file descriptor, so it stays out of argv.
curl -fsS --max-time 20 --retry 3 -o /dev/null \
  -H @<(printf 'X-Gotify-Key: %s\n' "$TOKEN") \
  --form-string "title=${SMARTD_SUBJECT:-Disk warning on $(hostname)}" \
  --form-string "message=${SMARTD_FULLMESSAGE:-${SMARTD_MESSAGE:-smartd gave no details}}" \
  --form-string "priority=$PRIORITY" \
  "${SERVER%/}/message"
