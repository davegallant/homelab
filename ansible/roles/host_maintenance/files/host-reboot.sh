#!/usr/bin/env bash
# Managed by Ansible (roles/host_maintenance).
# Reboot if an installed update needs it. Runs only in this host's weekly
# window (host_reboot_windows in group_vars/all/vars.yaml).
set -euo pipefail

REBOOT_REQUIRED="${HOST_REBOOT_FLAG:-/var/run/reboot-required}"

if [[ ! -e "$REBOOT_REQUIRED" ]]; then
  echo "No reboot needed"
  exit 0
fi

# A DNS host reboots only while the other resolver answers. Failing here leaves
# the unit failed, which host-health reports.
if [[ -n "${HOST_REBOOT_REQUIRES_DNS:-}" ]]; then
  if ! python3 - "$HOST_REBOOT_REQUIRES_DNS" <<'PY'
import socket
import struct
import sys

query = struct.pack(">HHHHHH", 0x4852, 0x0100, 1, 0, 0, 0)
query += b"\x07example\x03com\x00" + struct.pack(">HH", 1, 1)
for _ in range(3):
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.settimeout(5)
            sock.sendto(query, (sys.argv[1], 53))
            reply = sock.recv(4096)
        ident, flags, _, answers = struct.unpack(">HHHH", reply[:8])
        if ident == 0x4852 and flags & 0x000F == 0 and answers > 0:
            sys.exit(0)
    except (OSError, struct.error):
        pass
sys.exit(1)
PY
  then
    echo "Not rebooting: DNS server $HOST_REBOOT_REQUIRES_DNS does not answer" >&2
    exit 1
  fi
fi

echo "Rebooting to finish installing updates"
systemctl reboot
