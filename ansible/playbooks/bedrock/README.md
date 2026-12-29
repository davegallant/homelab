# Bedrock worlds

One shared Minecraft Bedrock world runs on the `bedrock` LXC. The two unused kid worlds and their cross-world travel
links have been removed. The shared world's Nether Star menu remains for teleport, adventures and other castle features.
Add-ons: the shared world's castle (`worldgen/README.md`) and snow (`snow/README.md`).

| World | Container | TCP | UDP | Data on host |
|---|---|---|---|---|
| Shared | `bedrock` | 19132 | 19140-19155 | `~/data` |

On an iPad: Play, Servers, Add Server, address `192.168.1.141`, and the world's TCP port.

## Before you touch anything

- **Changes to `pack/scripts/` alone disconnect nobody.** The playbook applies them with the server's `reload` command.
  Other pack files and images still need a restart. With people online, run a code-only change with
  `-e bedrock_kick_players=true`: it skips the check below, and only a restart kicks anyone.
- **The playbook refuses to run while someone is playing**, because it can restart worlds. To see who is on, look for
  `"players"` on each port: `curl -s http://127.0.0.1:19132/v1/join`. `-e bedrock_kick_players=true` overrides it.
- **Try changes on a copy first** with the test world in `lab/README.md`.
- **Data folders must stay owned by root.** Otherwise `send-command` cannot find the server, and backups fail.
- **Updates do not refresh script libraries.** `server_library` and `server_ui_library` in an existing data folder
  keep their old version, which can break script add-ons after a game update.

## Backups and restore

Every night at 01:30 the shared world is archived to `/root/world-backups/bedrock/` and kept for 14 days. Nobody is
disconnected. Snapshots with your own label are kept until there are more than 10.

```sh
bedrock-worlds backup
bedrock-worlds backup bedrock --label before-change
bedrock-worlds restore bedrock /root/world-backups/bedrock/<archive>.tar.gz
```

A restore stops only that world. The replaced world stays beside it as `<level>.before-restore-<time>`; delete it by
hand when it is no longer needed. Archives hold the world and its pack lists, not player lists or add-on files.

## Updates

Each container start fetches the latest game version. At 03:15 the shared world restarts if empty; if someone is playing,
or it does not answer, it tries again at 03:30 and 03:45, then waits for the next night. If the world still does not
answer at 03:45, `bedrock-update` fails and the host health check reports it.
See `journalctl -u bedrock-backup -u bedrock-update`.

## Adding more worlds later

For each additional world, add its Compose service, then update the playbook's player checks, pack setup and backup list.
Also add its TCP and UDP ports in the VPS UFW rules, published ports and Traefik entrypoints, and add a Gatus check.
Keep a single per-world definition list so those settings stay in sync.
