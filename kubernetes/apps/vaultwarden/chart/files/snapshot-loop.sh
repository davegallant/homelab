#!/usr/bin/env bash
# Hourly consistent SQLite copy (Vaultwarden's own `backup` command) so the
# daily Velero file-level backup always holds a transactionally consistent
# database, not just a live WAL-mode file.
set -euo pipefail
trap 'exit 0' TERM INT
KEEP="${HOURLY_KEEP:-48}"
DIR=/data/backups/hourly
while :; do
  sleep 3600 &
  wait $!
  if /vaultwarden backup; then
    for f in /data/db_*.sqlite3; do
      [ -f "$f" ] && mv "$f" "$DIR/"
    done
  else
    echo "ERROR: hourly database backup failed" >&2
  fi
  COUNT="$(find "$DIR" -mindepth 1 -maxdepth 1 -type f | wc -l)"
  if [ "$COUNT" -gt "$KEEP" ]; then
    find "$DIR" -mindepth 1 -maxdepth 1 -type f -printf '%f\n' | sort | head -n "$((COUNT - KEEP))" | while read -r old; do
      rm -f "${DIR:?}/$old"
    done
  fi
done
