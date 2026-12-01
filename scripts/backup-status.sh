#!/usr/bin/env bash
# Print the latest result of each TrueNAS restic backup job from Gatus.
#
# Usage: scripts/backup-status.sh
# Override the Gatus address with GATUS_URL. Needs network access to Gatus
# (tailnet).
set -euo pipefail

GATUS_URL="${GATUS_URL:-https://gatus.tail.davegallant.ca}"

curl -fsS --max-time 20 "${GATUS_URL%/}/api/v1/endpoints/statuses?page=1&pageSize=100" \
    | python3 -c '
import json
import sys

rows = []
for endpoint in json.load(sys.stdin):
    if endpoint.get("group") != "backups":
        continue
    results = endpoint.get("results") or []
    if not results:
        rows.append((endpoint["name"], "NO RUNS", "", "", ""))
        continue
    last = results[-1]
    # Gatus reports duration in nanoseconds.
    seconds = round(last.get("duration", 0) / 1e9)
    hours, rest = divmod(seconds, 3600)
    minutes, secs = divmod(rest, 60)
    if hours:
        duration = f"{hours}h{minutes:02d}m"
    elif minutes:
        duration = f"{minutes}m{secs:02d}s"
    else:
        duration = f"{secs}s"
    rows.append((
        endpoint["name"].removeprefix("truenas-"),
        "OK" if last["success"] else "FAIL",
        last["timestamp"][:16].replace("T", " ") + " UTC",
        duration,
        (last.get("errors") or [""])[0][:80],
    ))

if not rows:
    sys.exit("no backups endpoints found in Gatus")

print("{:24} {:8} {:20} {:10} {}".format("JOB", "RESULT", "LAST RUN", "DURATION", "ERROR"))
for name, result, when, duration, error in rows:
    print("{:24} {:8} {:20} {:10} {}".format(name, result, when, duration, error))
'
