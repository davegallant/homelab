#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# Returns space freed inside running containers to the thin pool. Debian's
# fstrim.timer skips containers, and an unprivileged one cannot trim its own
# disk. VMs trim themselves through discard=on.
set -euo pipefail

LIST="$(pct list)"
mapfile -t VMIDS < <(awk 'NR > 1 && $2 == "running" { print $1 }' <<<"$LIST")

FAILED=()
# One at a time, to limit the disk load.
for VMID in "${VMIDS[@]}"; do
  if ! timeout 10m pct fstrim "$VMID" </dev/null; then
    FAILED+=("$VMID")
  fi
done

echo "container-trim: ${#VMIDS[@]} running, ${#FAILED[@]} failed${FAILED[*]:+ (${FAILED[*]})}"
((${#FAILED[@]} == 0))
