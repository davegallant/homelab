#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# apcupsd runs this under the name of the event: onbattery, offbattery or
# doshutdown. It must never delay a shutdown for long, so every step is bounded
# and a failed push is ignored.
set -uo pipefail

# Overridden by tests.
CONFIG="${UPS_CONFIG:-/etc/apcupsd/apcupsd.conf}"
NOTIFY="${NOTIFY:-/etc/smartmontools/run.d/20gotify}"
# Set to "TEST: " to try the alerts.
ALERT_PREFIX="${ALERT_PREFIX:-}"

EVENT="$(basename "$0")"
HOST="$(hostname)"

push() {
  GOTIFY_PRIORITY=8 SMARTD_SUBJECT="$ALERT_PREFIX$1" SMARTD_FULLMESSAGE="$2" \
    timeout 15 "$NOTIFY" || echo "ups-event: could not send: $1" >&2
}

# Both hosts see every event. Only the one with the USB cable reports these two.
if [[ "$EVENT" != doshutdown ]] && ! grep -q '^UPSTYPE usb' "$CONFIG"; then
  exit 0
fi

case "$EVENT" in
  onbattery)
    STATUS="$(timeout 5 apcaccess status 2>/dev/null | grep -E '^(BCHARGE|TIMELEFT|LOADPCT)')"
    push "Power is out" "The Proxmox hosts are on UPS battery. $STATUS"
    ;;
  offbattery)
    # First, because the other host may already have shut down.
    if [[ -z "$ALERT_PREFIX" ]]; then
      systemctl start --no-block ups-wake-peer.service
    fi
    push "Power is back" "The UPS is on mains again."
    ;;
  doshutdown)
    push "$HOST is shutting down" "The power is still out, so the UPS software is shutting $HOST down."
    ;;
esac
exit 0
