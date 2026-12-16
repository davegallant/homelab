#!/usr/bin/env bash
# Ansible Vault password client: prints the Vault password from the Bitwarden
# item "homelab ansible vault" (override with HOMELAB_VAULT_BW_ITEM).
#
#   vault-password.sh              print the password (Ansible runs this)
#   vault-password.sh --run CMD    fetch the password once, lock Bitwarden,
#                                  then run CMD with it in the environment;
#                                  for commands that read it many times
#
# --run matters for ansible-lint, which syntax-checks every playbook in its own
# process: one Bitwarden request per playbook trips Vaultwarden's login rate
# limit, and the 429s count toward the edge fail2ban jail. CMD gets only
# HOMELAB_VAULT_PASSWORD, never a BW_SESSION that unlocks the whole vault.
#
# With $BW_SESSION set, that existing session is used and left unlocked.
# Otherwise the master password is asked for on the terminal and Bitwarden is
# locked again at once. Without a terminal (an agent, cron) it fails instead
# of reading anything.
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

fetch() {
  if [[ -n "${BW_SESSION:-}" ]]; then
    bw get password "$ITEM"
    return
  fi
  local SESSION
  SESSION="$(unlock)"
  trap 'bw lock >/dev/null 2>&1 || true' EXIT
  bw get password "$ITEM" --session "$SESSION"
  bw lock >/dev/null 2>&1 || true
  trap - EXIT
}

if [[ -n "${HOMELAB_VAULT_PASSWORD:-}" && "${1:-}" != --run ]]; then
  printf '%s\n' "$HOMELAB_VAULT_PASSWORD"
  exit
fi

if [[ "${1:-}" == --run ]]; then
  shift
  if [[ -z "${HOMELAB_VAULT_PASSWORD:-}" ]]; then
    HOMELAB_VAULT_PASSWORD="$(fetch)"
    export HOMELAB_VAULT_PASSWORD
  fi
  exec env -u BW_SESSION "$@"
fi

fetch
