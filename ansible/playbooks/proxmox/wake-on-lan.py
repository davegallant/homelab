#!/usr/bin/env python3
# Managed by Ansible (playbooks/proxmox).
"""Send Wake-on-LAN packets to a MAC address for 10 minutes.

A host that is still shutting down misses a packet, so this repeats. A packet
does nothing to a host that is already on.

Usage: wake-on-lan <mac> <broadcast address>
"""

import socket
import sys
import time


def packet(mac):
    address = bytes.fromhex(mac.replace(":", ""))
    if len(address) != 6:
        raise ValueError(f"invalid MAC address: {mac}")
    return b"\xff" * 6 + address * 16


def main():
    data = packet(sys.argv[1])
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        for _ in range(20):
            sock.sendto(data, (sys.argv[2], 9))
            time.sleep(30)


if __name__ == "__main__":
    main()
