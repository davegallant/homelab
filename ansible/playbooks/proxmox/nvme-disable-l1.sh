#!/usr/bin/env bash
# Managed by Ansible (playbooks/proxmox). Turns off the PCIe L1 power state
# between the WD Black SN750 and its root port. Finds the drive by ID, because
# PCI addresses can change when hardware does.
set -euo pipefail

DRIVE_ID="15b7:5006"
ASPM_CONTROL="CAP_EXP+10.w"

FOUND=false
for DEVICE in /sys/bus/pci/devices/*; do
  ID="$(<"$DEVICE/vendor"):$(<"$DEVICE/device")"
  [[ "${ID//0x/}" == "$DRIVE_ID" ]] || continue
  FOUND=true
  DRIVE="$(basename "$DEVICE")"
  PORT="$(basename "$(dirname "$(readlink -f "$DEVICE")")")"
  # The PCIe spec wants L1 off at the drive before the port.
  for ADDRESS in "$DRIVE" "$PORT"; do
    setpci -s "$ADDRESS" "$ASPM_CONTROL=0:3"
    VALUE="$(setpci -s "$ADDRESS" "$ASPM_CONTROL")"
    if (( (16#$VALUE & 3) != 0 )); then
      echo "ASPM is still on at $ADDRESS ($VALUE)" >&2
      exit 1
    fi
    echo "ASPM is off at $ADDRESS ($VALUE)"
  done
done

if [[ "$FOUND" == false ]]; then
  echo "no drive with ID $DRIVE_ID" >&2
  exit 1
fi
