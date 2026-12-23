#!/usr/bin/env bash
# Managed by Ansible (roles/host_maintenance).
# Report whether this host is patching and rebooting itself. Prints one line,
# "host-health host=<name> status=OK|FAIL reasons=<...>", which Grafana alerts on
# (kubernetes/apps/grafana/chart/provisioning/alerting/host-health.yaml).
# Always exits 0 after reporting, so the report is the only signal.
set -euo pipefail

: "${HOST_HEALTH_NAME:?}"
# HOST_HEALTH_ROOT is a path prefix for tests.
ROOT="${HOST_HEALTH_ROOT:-}"
STAMP="$ROOT/var/lib/apt/periodic/unattended-upgrades-stamp"
APT_CONFIG="$ROOT/etc/apt/apt.conf.d/20auto-upgrades"
# dpkg writes this at install; the config file keeps the package's build date.
INSTALLED="$ROOT/var/lib/dpkg/info/unattended-upgrades.list"
REBOOT_REQUIRED="$ROOT/var/run/reboot-required"
IGNORED=" ${HOST_HEALTH_IGNORED_UNITS:-} "
# The DNS hosts install every second or third day (host_update_days).
MAX_PATCH_AGE_DAYS=4
# Reboot windows are weekly; one missed window is a failure.
MAX_REBOOT_AGE_DAYS=8

older_than_days() {
  [[ -n "$(find "$1" -maxdepth 0 -mmin "+$(($2 * 1440))" 2>/dev/null)" ]]
}

REASONS=()
if [[ ! -e "$APT_CONFIG" ]]; then
  REASONS+=("unattended upgrades are not configured")
elif [[ ! -e "$STAMP" ]]; then
  # A new host has no stamp until its first daily run.
  if [[ ! -e "$INSTALLED" ]] || older_than_days "$INSTALLED" "$MAX_PATCH_AGE_DAYS"; then
    REASONS+=("unattended upgrades have never run")
  fi
elif older_than_days "$STAMP" "$MAX_PATCH_AGE_DAYS"; then
  REASONS+=("unattended upgrades last ran over $MAX_PATCH_AGE_DAYS days ago")
fi

if [[ -e "$REBOOT_REQUIRED" ]] && older_than_days "$REBOOT_REQUIRED" "$MAX_REBOOT_AGE_DAYS"; then
  REASONS+=("a reboot has been pending for over $MAX_REBOOT_AGE_DAYS days")
fi

if FAILED="$(systemctl list-units --state=failed --plain --no-legend --no-pager)"; then
  while read -r UNIT _; do
    if [[ -n "$UNIT" && "$IGNORED" != *" $UNIT "* ]]; then
      REASONS+=("$UNIT failed")
    fi
  done <<<"$FAILED"
else
  REASONS+=("systemctl could not list failed units")
fi

if ((${#REASONS[@]} == 0)); then
  echo "host-health host=$HOST_HEALTH_NAME status=OK"
  exit 0
fi
TEXT="$(printf '%s; ' "${REASONS[@]}")"
TEXT="${TEXT%; }"
echo "host-health host=$HOST_HEALTH_NAME status=FAIL reasons=\"$TEXT\""

if [[ -n "${HOST_HEALTH_GOTIFY_HEADER:-}" ]]; then
  # The token comes from a file, so it stays out of argv.
  curl -fsS -m 20 -o /dev/null -H "@$HOST_HEALTH_GOTIFY_HEADER" \
    --form-string "title=Host health: $HOST_HEALTH_NAME" \
    --form-string "message=$TEXT" \
    --form-string "priority=6" \
    "${HOST_HEALTH_GOTIFY_URL%/}/message" || echo "host-health could not reach Gotify" >&2
fi
