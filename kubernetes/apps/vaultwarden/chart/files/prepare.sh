#!/usr/bin/env bash
# Runs as an initContainer before every Vaultwarden start. The Deployment uses
# the Recreate strategy, so no other process has the database open here.
#  1. Quarantine DATA_FOLDER/config.json: admin-page settings override env vars,
#     and this deployment is env-only.
#  2. Snapshot the database and RSA key as the previous version left them.
#  3. If the guardian requested a rollback, restore the snapshot taken when the
#     failing image first started. The rolled-back database is moved aside,
#     never deleted.
#  4. Prune old pre-start snapshots.
set -euo pipefail
DATA=/data
PRE="$DATA/backups/pre-start"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$PRE" "$DATA/backups/hourly" "$DATA/backups/quarantine" "$DATA/backups/rolled-back"

if [ -e "$DATA/config.json" ]; then
  mv "$DATA/config.json" "$DATA/backups/quarantine/config.json.$TS"
  echo "WARNING: moved $DATA/config.json to backups/quarantine/config.json.$TS (env-only config)"
fi

if [ -f "$DATA/db.sqlite3" ]; then
  mkdir "$PRE/$TS"
  for f in db.sqlite3 db.sqlite3-wal db.sqlite3-shm rsa_key.pem; do
    [ -f "$DATA/$f" ] && cp -p "$DATA/$f" "$PRE/$TS/$f"
  done
  printf '%s\n' "$VAULTWARDEN_IMAGE" > "$PRE/$TS/image"
  echo "pre-start snapshot $TS for $VAULTWARDEN_IMAGE"
fi

if [ -n "${RESTORE_FROM_IMAGE:-}" ] && [ -n "${RESTORE_AFTER:-}" ]; then
  REQUEST="$(printf '%s %s' "$RESTORE_FROM_IMAGE" "$RESTORE_AFTER" | sha256sum | cut -c1-16)"
  MARKER="$DATA/backups/restore-done-$REQUEST"
fi
if [ -n "${MARKER:-}" ] && [ -e "$MARKER" ]; then
  echo "rollback restore already applied ($(cat "$MARKER"))"
elif [ -n "${MARKER:-}" ]; then
  TARGET=""
  for dir in $(find "$PRE" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort); do
    [[ "$dir" > "$RESTORE_AFTER" ]] || continue
    [ "$(cat "$PRE/$dir/image" 2>/dev/null)" = "$RESTORE_FROM_IMAGE" ] || continue
    TARGET="$dir"
    break
  done
  if [ -z "$TARGET" ]; then
    # No snapshot means this initContainer never succeeded with the failing
    # image, so that version never ran against the database: nothing to undo.
    echo "no pre-start snapshot for $RESTORE_FROM_IMAGE after $RESTORE_AFTER; the failing version never started, database left as is"
    printf '%s never started; no restore at %s\n' "$RESTORE_FROM_IMAGE" "$TS" > "$MARKER"
  else
    mkdir "$DATA/backups/rolled-back/$TS"
    for f in db.sqlite3 db.sqlite3-wal db.sqlite3-shm; do
      [ -f "$DATA/$f" ] && mv "$DATA/$f" "$DATA/backups/rolled-back/$TS/$f"
    done
    for f in db.sqlite3 db.sqlite3-wal db.sqlite3-shm; do
      [ -f "$PRE/$TARGET/$f" ] && cp -p "$PRE/$TARGET/$f" "$DATA/$f"
    done
    printf '%s from %s at %s\n' "$RESTORE_FROM_IMAGE" "$TARGET" "$TS" > "$MARKER"
    echo "restored database from pre-start snapshot $TARGET; failed-version database kept in backups/rolled-back/$TS"
  fi
fi

KEEP="${PRE_START_KEEP:-10}"
COUNT="$(find "$PRE" -mindepth 1 -maxdepth 1 -type d | wc -l)"
if [ "$COUNT" -gt "$KEEP" ]; then
  find "$PRE" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort | head -n "$((COUNT - KEEP))" | while read -r old; do
    rm -rf "${PRE:?}/$old"
  done
fi
