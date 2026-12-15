#!/usr/bin/env bash
# Ansible Vault password client: prints the Vault password from the Bitwarden
# item "homelab ansible vault" (override with HOMELAB_VAULT_BW_ITEM).
#
#   vault-password.sh              print the password (Ansible runs this)
#   vault-password.sh --run CMD    unlock once, run CMD, lock again; for
#                                  commands that read the password many times
#
# With $BW_SESSION set, an existing unlocked session is used. Otherwise the
# master password is asked for on the terminal and Bitwarden is locked again
# afterwards, so no unlocked session outlives the command. Without a terminal
# (an agent, cron) it fails instead of reading anything.
set -euo pipefail

ITEM="${HOMELAB_VAULT_BW_ITEM:-homelab ansible vault}"

unlock() {
  local BW_PASSWORD
  if ! { : >/dev/tty; } 2>/dev/null; then
    echo "vault-password: Bitwarden is locked and there is no terminal to unlock it" >&2
    exit 1
  fi
  read -rsp "Bitwarden master password: " BW_PASSWORD </dev/tty
  printf '\n' >/dev/tty
  BW_PASSWORD="$BW_PASSWORD" bw unlock --raw --passwordenv BW_PASSWORD
}

if [[ "${1:-}" == --run ]]; then
  shift
  if [[ -z "${BW_SESSION:-}" ]]; then
    BW_SESSION="$(unlock)"
    export BW_SESSION
    trap 'bw lock >/dev/null 2>&1 || true' EXIT
  fi
  "$@"
  exit
fi

if [[ -n "${BW_SESSION:-}" ]]; then
  exec bw get password "$ITEM"
fi
SESSION="$(unlock)"
trap 'bw lock >/dev/null 2>&1 || true' EXIT
bw get password "$ITEM" --session "$SESSION"
