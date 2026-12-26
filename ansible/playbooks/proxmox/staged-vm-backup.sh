#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox).
# Backs up VMs to a local disk, then copies each finished dump to TrueNAS.
# A live backup makes the guest's disk writes wait for the backup target. Slow
# NFS writes stalled etcd on the Kubernetes control plane that way. A copy of a
# finished dump cannot stall the guest.
#
# Usage: staged-vm-backup <vmid>[:<dump limit in KiB/s>]...
set -euo pipefail

if (($# == 0)); then
  echo "usage: staged-vm-backup <vmid>[:<dump limit in KiB/s>]..." >&2
  exit 1
fi

# One VM per process, so a failure does not skip the VMs after it.
if (($# > 1)); then
  FAILED=()
  for ARG in "$@"; do
    bash "${BASH_SOURCE[0]}" "$ARG" || FAILED+=("$ARG")
  done
  if ((${#FAILED[@]} > 0)); then
    echo "staged-vm-backup: failed for ${FAILED[*]}" >&2
    exit 1
  fi
  exit 0
fi

if [[ ! "$1" =~ ^([0-9]+)(:([0-9]+))?$ ]]; then
  echo "staged-vm-backup: invalid argument: $1" >&2
  exit 1
fi
VMID="${BASH_REMATCH[1]}"
DUMP_LIMIT="${BASH_REMATCH[3]:-81920}"

STAGE_STORAGE="${STAGE_STORAGE:-backup-staging}"
STAGE_PATH="${STAGE_PATH:-/mnt/backup-staging}"
TARGET_STORAGE="${TARGET_STORAGE:-proxmox-backups}"
TARGET_PATH="${TARGET_PATH:-/mnt/pve/proxmox-backups}"
FLEECING_STORAGE="${FLEECING_STORAGE:-local-lvm}"
KEEP_LAST="${KEEP_LAST:-2}"
# KiB/s
COPY_LIMIT="${COPY_LIMIT:-51200}"

# Without this, an unmounted disk would send the dump to the root filesystem.
for MOUNT in "$STAGE_PATH" "$TARGET_PATH"; do
  if ! mountpoint -q "$MOUNT"; then
    echo "staged-vm-backup: $MOUNT is not mounted" >&2
    exit 1
  fi
done

MARKER="$(mktemp)"
trap 'rm -f -- "$MARKER" "$TARGET_PATH/dump/.vzdump-qemu-$VMID-"*.partial' EXIT

# Uncompressed, so restic can deduplicate it (truenas/restic/README.md).
vzdump "$VMID" --storage "$STAGE_STORAGE" --mode snapshot --compress 0 \
  --bwlimit "$DUMP_LIMIT" --fleecing "enabled=1,storage=$FLEECING_STORAGE" \
  --prune-backups keep-last=1 --notes-template '{{guestname}}'

mapfile -t DUMPS < <(find "$STAGE_PATH/dump" -maxdepth 1 -type f \
  -name "vzdump-qemu-$VMID-*.vma" -newer "$MARKER")
if ((${#DUMPS[@]} != 1)); then
  echo "staged-vm-backup: expected one new dump, found ${#DUMPS[@]}" >&2
  exit 1
fi
DUMP="${DUMPS[0]}"

# The hidden name keeps Proxmox from listing or pruning an unfinished copy. The
# dump itself is renamed last.
for FILE in "${DUMP%.vma}.log" "$DUMP.notes" "$DUMP"; do
  if [[ ! -e "$FILE" ]]; then continue; fi
  NAME="$(basename "$FILE")"
  PARTIAL="$TARGET_PATH/dump/.$NAME.partial"
  rsync --times --whole-file --fsync --bwlimit="$COPY_LIMIT" "$FILE" "$PARTIAL"
  if [[ "$(stat -c %s "$FILE")" != "$(stat -c %s "$PARTIAL")" ]]; then
    echo "staged-vm-backup: size mismatch for $NAME" >&2
    exit 1
  fi
  mv -- "$PARTIAL" "$TARGET_PATH/dump/$NAME"
done
echo "copied $(basename "$DUMP") to $TARGET_STORAGE"

pvesm prune-backups "$TARGET_STORAGE" --keep-last "$KEEP_LAST" --type qemu --vmid "$VMID"
