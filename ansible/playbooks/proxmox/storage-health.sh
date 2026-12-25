#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# Warns through Gotify when an LVM thin pool fills up or an NVMe drive wears
# out. smartd covers disk failures; it does not watch either of these. A pool
# that reaches 100% gives every guest on it write errors.
#
# Each problem is reported once per level below, not on every run. A pool that
# drains and fills up again is reported again.
set -euo pipefail

POOL_LEVELS=(85 90 95)
WEAR_LEVELS=(70 80 90 100 120 140 160 180 200)

# Overridden by tests.
STATE_DIR="${STATE_DIR:-/var/lib/storage-health}"
NOTIFY="${NOTIFY:-/etc/smartmontools/run.d/20gotify}"
NVME_GLOB="${NVME_GLOB:-/dev/nvme[0-9]}"

FAILED=0
mkdir -p "$STATE_DIR"

# report <key> <level> <priority> <title> <message>
# Notify when level rose since the last run. The level is saved only after the
# push worked, so a failed push is retried on the next run.
report() {
  local FILE="$STATE_DIR/$1" LAST=0
  if [[ -s "$FILE" ]]; then LAST="$(<"$FILE")"; fi
  if (($2 > LAST)); then
    echo "$4: $5"
    if ! GOTIFY_PRIORITY="$3" SMARTD_SUBJECT="$4" SMARTD_FULLMESSAGE="$5" "$NOTIFY"; then
      echo "storage-health: could not send the warning, will retry" >&2
      FAILED=1
      return 0
    fi
  fi
  echo "$2" >"$FILE"
}

# Print the highest of the levels $2... that the value $1 has reached, or 0.
level() {
  local VALUE="$1" REACHED=0 STEP
  shift
  for STEP in "$@"; do
    if ((VALUE >= STEP)); then REACHED="$STEP"; fi
  done
  echo "$REACHED"
}

HOST="$(hostname)"
UNREADABLE=""

POOLS="$(lvs --noheadings --separator ' ' -o vg_name,lv_name,data_percent,metadata_percent -S 'lv_attr=~^t')" || POOLS=""
if [[ -z "$POOLS" ]]; then UNREADABLE+=" thin pools"; fi
while read -r VG LV DATA META; do
  if [[ -z "$VG" ]]; then continue; fi
  if [[ ! "$DATA" =~ ^[0-9.]+$ || ! "$META" =~ ^[0-9.]+$ ]]; then
    UNREADABLE+=" $VG/$LV"
    continue
  fi
  # A full metadata volume breaks the pool just like full data does.
  USED="${DATA%.*}"
  if ((${META%.*} > USED)); then USED="${META%.*}"; fi
  LEVEL="$(level "$USED" "${POOL_LEVELS[@]}")"
  # 10 sounds on a muted phone (see smartd-gotify.sh).
  PRIORITY=8
  if ((LEVEL >= 95)); then PRIORITY=10; fi
  echo "pool $VG/$LV data=$DATA% metadata=$META%"
  report "pool-$VG-$LV" "$LEVEL" "$PRIORITY" "Storage pool $VG/$LV on $HOST is $USED% full" \
    "Data $DATA%, metadata $META%. Guests on it get write errors at 100%. Free space or move a guest."
done <<<"$POOLS"

for DEVICE in $NVME_GLOB; do
  if [[ ! -e "$DEVICE" ]]; then continue; fi
  # smartctl's exit status also reports old disk errors, so check its output.
  JSON="$(smartctl -j -i -A "$DEVICE" || true)"
  INFO="$(jq -r '[.nvme_smart_health_information_log.percentage_used, .serial_number, .model_name] | select(all(. != null)) | map(tostring) | join("\t")' <<<"$JSON" 2>/dev/null)" || INFO=""
  if [[ -z "$INFO" ]]; then
    UNREADABLE+=" $DEVICE"
    continue
  fi
  IFS=$'\t' read -r WEAR SERIAL MODEL <<<"$INFO"
  echo "nvme $DEVICE wear=$WEAR%"
  report "wear-${SERIAL//[^A-Za-z0-9_-]/_}" "$(level "$WEAR" "${WEAR_LEVELS[@]}")" 8 \
    "SSD in $HOST has used $WEAR% of its rated life" \
    "$MODEL ($DEVICE). Plan a replacement before 100%; drives often outlast it, but without a guarantee."
done

if [[ -n "$UNREADABLE" ]]; then
  FAILED=1
  report unreadable 1 8 "Storage checks on $HOST are not working" "Could not read:$UNREADABLE. See journalctl -u storage-health."
else
  report unreadable 0 8 "" ""
fi
exit "$FAILED"
