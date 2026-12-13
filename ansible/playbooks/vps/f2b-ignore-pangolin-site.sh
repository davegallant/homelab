#!/usr/bin/env bash
# fail2ban ignorecommand (playbooks/vps/edge-bans.yml). Exit 0 means "never
# ban this IP". Pangolin sites (Newt) reach the VPS from their WAN address, and
# people at home share it, so banning a site endpoint would cut every public
# app routed through it. Gerbil's WireGuard peers are the live list of sites.
# If Gerbil cannot be queried the check fails open: no edge bans until it is
# back, rather than a ban that could take the home site down.
set -euo pipefail

IP="$1"
if ! ENDPOINTS="$(timeout 10 docker exec gerbil wg show all endpoints 2>/dev/null)"; then
  exit 0
fi
# Lines are "<iface> <pubkey> <ip>:<port>" or "[<ipv6>]:<port>".
awk '{print $3}' <<<"$ENDPOINTS" | sed -E 's/:[0-9]+$//; s/^\[//; s/\]$//' | grep -Fxq -- "$IP"
