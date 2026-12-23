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
# locked again at once. Without a terminal (a background agent session) it asks
# in a desktop dialog (osascript on macOS, zenity on Linux); with neither (cron)
# it fails instead of reading anything.
set -euo pipefail

ITEM="${HOMELAB_VAULT_BW_ITEM:-homelab ansible vault}"

unlock() {
  local BW_PASSWORD
  if { : >/dev/tty; } 2>/dev/null; then
    read -rsp "Bitwarden master password: " BW_PASSWORD </dev/tty || BW_PASSWORD=""
    printf '\n' >/dev/tty
    if [[ -z "$BW_PASSWORD" ]]; then
      echo "vault-password: Bitwarden unlock cancelled" >&2
      exit 1
    fi
  elif [[ "$(uname -s)" == Darwin ]] && command -v osascript >/dev/null; then
    # No terminal on macOS: the built-in dialog, same contract as zenity below.
    if ! BW_PASSWORD="$(osascript \
      -e 'text returned of (display dialog "Bitwarden master password" with title "homelab Ansible Vault" default answer "" with hidden answer)' \
      2>/dev/null)" || [[ -z "$BW_PASSWORD" ]]; then
      echo "vault-password: Bitwarden unlock cancelled" >&2
      exit 1
    fi
  elif [[ -n "${WAYLAND_DISPLAY:-}${DISPLAY:-}" ]] && command -v zenity >/dev/null; then
    # No terminal (a background agent session): ask on the desktop instead.
    # The password goes straight to bw, never to the calling process.
    if ! BW_PASSWORD="$(zenity --password --title="Bitwarden: homelab Ansible Vault" 2>/dev/null)" \
      || [[ -z "$BW_PASSWORD" ]]; then
      echo "vault-password: Bitwarden unlock cancelled" >&2
      exit 1
    fi
  else
    echo "vault-password: Bitwarden is locked and there is no terminal or desktop to unlock it" >&2
    exit 1
  fi
  if ! BW_PASSWORD="$BW_PASSWORD" bw unlock --raw --passwordenv BW_PASSWORD; then
    echo "vault-password: Bitwarden unlock failed" >&2
    exit 1
  fi
}

# Print the item's password; extra arguments go to bw.
get_password() {
  local PASSWORD
  if ! PASSWORD="$(bw get password "$ITEM" "$@")" || [[ -z "$PASSWORD" ]]; then
    echo "vault-password: could not read \"$ITEM\" from Bitwarden" >&2
    exit 1
  fi
  printf '%s\n' "$PASSWORD"
}

# Check failures explicitly here and above: bash turns off `set -e` inside $(...),
# and --run must never start CMD without a password.
fetch() {
  if [[ -n "${BW_SESSION:-}" ]]; then
    get_password
    return
  fi
  local SESSION
  SESSION="$(unlock)" || exit 1
  trap 'bw lock >/dev/null 2>&1 || true' EXIT
  if [[ -z "$SESSION" ]]; then
    echo "vault-password: Bitwarden unlock failed" >&2
    exit 1
  fi
  get_password --session "$SESSION"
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
