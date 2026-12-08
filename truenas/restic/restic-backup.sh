#!/usr/bin/env bash
# Back up one TrueNAS dataset (or a directory in it) to Google Drive with restic.
#
# Usage: restic-backup.sh <job>
#
# Settings come from CONFIG_DIR/common.env (shared) and CONFIG_DIR/<job>.env
# (per job). Both live on TrueNAS outside this repo; common.env holds secrets.
#
# Each run reads from the dataset's newest periodic ZFS snapshot, bind-mounted
# read-only at a fixed path, so the dataset stays in use and restic records
# the same path every day. Snapshots are crash-consistent.
#
# Every run reports success or failure to a Gatus external endpoint, which
# alerts through Gotify on failure and when no report arrives within its
# heartbeat interval. If Gatus can't be reached, the script posts to Gotify
# directly instead.
set -euo pipefail

if [ $# -ne 1 ] || [[ ! "$1" =~ ^[a-z0-9-]+$ ]]; then
    echo "Usage: $0 <job>   (job: lowercase letters, digits, hyphens)" >&2
    exit 2
fi
JOB="$1"
CONFIG_DIR="${RESTIC_BACKUP_CONFIG_DIR:-/root/.config/restic-backup}"
# shellcheck source=/dev/null
source "$CONFIG_DIR/common.env"
# shellcheck source=/dev/null
source "$CONFIG_DIR/$JOB.env"

# Per job (JOB.env)
: "${DATASET:?set DATASET in $JOB.env}"                      # e.g. tank/backups
: "${SOURCE_DIR:=}"                                          # directory inside the dataset; empty = whole dataset
: "${RESTIC_REPOSITORY:?set RESTIC_REPOSITORY in $JOB.env}"  # e.g. rclone:gdrive:TrueNAS/restic/garage
: "${GATUS_ENDPOINT_KEY:=backups_truenas-$JOB}"              # <group>_<name> in the Gatus config
: "${RESTIC_EXCLUDE_FILE:=}"                                 # optional restic --exclude-file
# Shared (common.env), each overridable per job
: "${RESTIC_PASSWORD_FILE:?set RESTIC_PASSWORD_FILE in common.env}"
: "${RCLONE_CONFIG:?set RCLONE_CONFIG in common.env}"
: "${SNAPSHOT_PREFIX:=auto-}"                                # periodic snapshot naming prefix
: "${MAX_SNAPSHOT_AGE_HOURS:=26}"                            # fail if the newest snapshot is older
: "${KEEP_DAILY:=7}"
: "${KEEP_WEEKLY:=4}"
: "${KEEP_MONTHLY:=6}"
: "${MAX_RUNTIME:=6h}"                                       # per restic command; a hung run fails and alerts
: "${GATUS_URL:=}"                                           # e.g. https://gatus.tail.davegallant.ca
: "${GATUS_TOKEN:=}"
: "${GATUS_PROXY:=}"                                         # e.g. socks5h://127.0.0.1:1055 (userspace tailscaled)
: "${GOTIFY_URL:=}"                                          # fallback only, when Gatus is unreachable
: "${GOTIFY_TOKEN:=}"
# Cron and systemd may not set HOME, which restic needs to find its cache.
: "${RESTIC_CACHE_DIR:=/root/.cache/restic}"

export RESTIC_PASSWORD_FILE RCLONE_CONFIG RESTIC_CACHE_DIR

SNAPSHOT_MOUNT="/run/restic-backup/.snapshot-$JOB"
SOURCE_MOUNT="/run/restic-backup/$JOB"
SNAPSHOT_NAME=""
SNAPSHOT_MOUNTED=false
SOURCE_MOUNTED=false
START_EPOCH=$(date +%s)

# Report the run to Gatus. Returns nonzero if Gatus isn't configured or the
# request fails. The token is passed on stdin so it never appears in argv.
report_gatus() {
    local success=$1 error=$2
    [ -n "$GATUS_URL" ] && [ -n "$GATUS_TOKEN" ] || return 1
    local proxy_args=()
    if [ -n "$GATUS_PROXY" ]; then
        proxy_args=(--proxy "$GATUS_PROXY")
    fi
    printf 'Authorization: Bearer %s\n' "$GATUS_TOKEN" \
        | curl -fsS --max-time 30 "${proxy_args[@]}" -X POST -G \
            -H @- \
            --data-urlencode "success=${success}" \
            --data-urlencode "error=${error}" \
            --data-urlencode "duration=$(( $(date +%s) - START_EPOCH ))s" \
            "${GATUS_URL%/}/api/v1/endpoints/${GATUS_ENDPOINT_KEY}/external" >/dev/null
}

notify_gotify() {
    local title=$1 message=$2
    if [ -n "$GOTIFY_URL" ] && [ -n "$GOTIFY_TOKEN" ]; then
        curl -fsS --max-time 30 -X POST "${GOTIFY_URL%/}/message?token=${GOTIFY_TOKEN}" \
            --form-string "title=${title}" \
            --form-string "message=${message}" \
            --form-string "priority=8" >/dev/null || true
    fi
}

on_exit() {
    local status=$?
    if [ "$SOURCE_MOUNTED" = true ]; then
        cd /
        umount "$SOURCE_MOUNT" || status=1
    fi
    if [ "$SNAPSHOT_MOUNTED" = true ]; then
        cd /
        umount "$SNAPSHOT_MOUNT" || status=1
    fi
    if [ "$status" -eq 0 ]; then
        if ! report_gatus true ""; then
            echo "Backup succeeded but the Gatus report failed" >&2
            notify_gotify "TrueNAS ${JOB} backup: Gatus report failed" \
                "The backup succeeded on $(hostname), but Gatus didn't receive the report; expect a missed-heartbeat alert."
        fi
    else
        local message
        message="${JOB}: exit ${status} on $(hostname), snapshot ${SNAPSHOT_NAME:-none}"
        if ! report_gatus false "$message"; then
            notify_gotify "TrueNAS ${JOB} restic backup failed" "$message"
        fi
    fi
}
trap on_exit EXIT

# One run per job at a time. A run still going when the next one starts is
# itself a stall, so the second run fails and alerts instead of queueing.
exec 9>"/run/restic-backup-$JOB.lock"
if ! flock -n 9; then
    echo "Another ${JOB} run is still in progress" >&2
    exit 1
fi

# Newest periodic snapshot of the dataset, as "<dataset>@<name><TAB><epoch>".
LATEST=$(zfs list -H -p -t snapshot -o name,creation -s creation -d 1 "$DATASET" \
    | awk -F '\t' -v prefix="$DATASET@$SNAPSHOT_PREFIX" 'index($1, prefix) == 1' \
    | tail -n 1)
if [ -z "$LATEST" ]; then
    echo "No ${DATASET}@${SNAPSHOT_PREFIX}* snapshot found" >&2
    exit 1
fi

SNAPSHOT_FULL="${LATEST%%$'\t'*}"
SNAPSHOT_NAME="${SNAPSHOT_FULL#*@}"
SNAPSHOT_CREATED="${LATEST##*$'\t'}"
SNAPSHOT_AGE_HOURS=$(( ($(date +%s) - SNAPSHOT_CREATED) / 3600 ))
if [ "$SNAPSHOT_AGE_HOURS" -gt "$MAX_SNAPSHOT_AGE_HOURS" ]; then
    echo "Newest snapshot ${SNAPSHOT_FULL} is ${SNAPSHOT_AGE_HOURS}h old (limit ${MAX_SNAPSHOT_AGE_HOURS}h)" >&2
    exit 1
fi

# Restic records absolute paths. Bind-mounting the snapshot at a fixed path
# keeps the recorded path the same every day, so restic finds the previous
# backup (no full re-read) and restores land under a predictable path.
# Mount the snapshot explicitly instead of reading through the .zfs automount.
# The automount failed with ELOOP ("Too many levels of symbolic links") when
# another job had the same snapshot mounted (pve, 2026-12-01). An explicit
# mount fails with a clear error and doesn't depend on automount timing.
mkdir -p "$SNAPSHOT_MOUNT"
if mountpoint -q "$SNAPSHOT_MOUNT"; then
    umount "$SNAPSHOT_MOUNT"
fi
mount -t zfs -o ro "$SNAPSHOT_FULL" "$SNAPSHOT_MOUNT"
SNAPSHOT_MOUNTED=true
SNAPSHOT_SOURCE="$SNAPSHOT_MOUNT${SOURCE_DIR:+/$SOURCE_DIR}"
if [ ! -d "$SNAPSHOT_SOURCE" ]; then
    echo "${SNAPSHOT_SOURCE} is not a directory in ${SNAPSHOT_FULL}" >&2
    exit 1
fi
mkdir -p "$SOURCE_MOUNT"
if mountpoint -q "$SOURCE_MOUNT"; then
    umount "$SOURCE_MOUNT"
fi
mount --bind -o ro "$SNAPSHOT_SOURCE" "$SOURCE_MOUNT"
SOURCE_MOUNTED=true

EXCLUDE_ARGS=()
if [ -n "$RESTIC_EXCLUDE_FILE" ]; then
    EXCLUDE_ARGS=(--exclude-file "$RESTIC_EXCLUDE_FILE")
fi

# A run that dies mid-upload (e.g. a DNS outage, pve 2026-12-07) leaves its
# repository lock behind, and the next run's forget then fails. The flock
# above means no other run of this job is live, so remove stale locks first.
# unlock only removes locks whose process is gone or that are over 30m old.
timeout --signal=INT --kill-after=5m "$MAX_RUNTIME" \
    restic -r "$RESTIC_REPOSITORY" unlock

# --time records when the data was frozen. SIGINT lets restic remove its
# repository lock before exiting; timeout exits 124, which the EXIT trap
# reports.
timeout --signal=INT --kill-after=5m "$MAX_RUNTIME" \
    restic -r "$RESTIC_REPOSITORY" backup "$SOURCE_MOUNT" "${EXCLUDE_ARGS[@]}" \
    --tag "$JOB" --host truenas \
    --time "$(date -d "@$SNAPSHOT_CREATED" '+%Y-%m-%d %H:%M:%S')"

# Group by host and tag, not path, so retention covers every snapshot of the job.
timeout --signal=INT --kill-after=5m "$MAX_RUNTIME" \
    restic -r "$RESTIC_REPOSITORY" forget --tag "$JOB" --host truenas --group-by host,tags \
    --keep-daily "$KEEP_DAILY" --keep-weekly "$KEEP_WEEKLY" --keep-monthly "$KEEP_MONTHLY" \
    --prune
