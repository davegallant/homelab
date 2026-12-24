# Bedrock worlds

One shared Minecraft Bedrock world and one creative, peaceful world per kid, all on the `bedrock` LXC.
Add-ons: the shared world's castle (`worldgen/README.md`) and snow (`snow/README.md`), the kids' worlds' build kit (`buildkit/README.md`), and the
World Menu with trips between the worlds (`worldmenu/README.md`).

| World | Container | TCP | UDP | Data on host |
|---|---|---|---|---|
| Shared | `bedrock` | 19132 | 19140-19155 | `~/data` |
| H World | `bedrock-kid1` | 19133 | 19160-19175 | `~/worlds/kid1/data` |
| E World | `bedrock-kid2` | 19134 | 19180-19195 | `~/worlds/kid2/data` |

A kid's world exists once it is listed in `bedrock_kids` (`main.yml`). The game ports are open to the home LAN and Wi-Fi only.

On an iPad: Play, Servers, Add Server, address `192.168.1.141`, and the world's TCP port.

## Before you touch anything

- **Changes to `pack/scripts/` alone disconnect nobody.** The playbook applies them with the server's `reload` command.
  Other pack files, the kids' packs and images still need a restart. With people online, run a code-only change with
  `-e bedrock_kick_players=true`: it skips the check below, and only a restart kicks anyone.
- **The playbook refuses to run while someone is playing**, because it can restart worlds. To see who is on, look for
  `"players"` on each port: `curl -s http://127.0.0.1:19132/v1/join`. `-e bedrock_kick_players=true` overrides it.
- **Try changes on a copy first** with the test world in `lab/README.md`.
- **Data folders must stay owned by root.** Otherwise `send-command` cannot find the server, and backups fail.
- **Updates do not refresh script libraries.** `server_library` and `server_ui_library` in an existing data folder
  keep their old version, which can break script add-ons after a game update.

## Backups and restore

Every night at 01:30 each world is archived to `/root/world-backups/<container>/` and kept for 14 days. Nobody is
disconnected. Snapshots with your own label are kept until there are more than 10 per world.

```sh
bedrock-worlds backup                                  # all worlds
bedrock-worlds backup bedrock-kid1 --label pre-build   # one named snapshot
bedrock-worlds restore bedrock-kid1 /root/world-backups/bedrock-kid1/<archive>.tar.gz
```

A restore stops only that world. The replaced world stays beside it as `<level>.before-restore-<time>`; delete it by
hand when it is no longer needed. Archives hold the world and its pack lists, not player lists or add-on files.

## Updates

Each container start fetches the latest game version. At 03:15 all worlds restart together if all are empty; if anyone
is playing, or a world does not answer, it tries again at 03:30 and 03:45, then waits for the next night.
If a world still does not answer at 03:45, `bedrock-update` fails and the host health check reports it.
See `journalctl -u bedrock-backup -u bedrock-update`.

## Player lists

Gamertags and xuids live only on the host. Never commit them, encrypted or not.

For a new kid's world, on the host:

1. `cp ~/data/allowlist.json ~/worlds/<id>/data/allowlist.json`
2. Write `~/worlds/<id>/data/permissions.json` with that kid and Dave. Everyone else is a visitor and cannot build.

   ```json
   [
     { "permission": "operator", "xuid": "<Dave>" },
     { "permission": "operator", "xuid": "<this kid>" }
   ]
   ```

3. `docker exec bedrock-<id> send-command allowlist reload`
4. `docker exec bedrock-<id> send-command permission reload`

## Adding or removing a world

To add one, append it to `bedrock_kids` with a free TCP port and UDP range, add both to
`ufw_docker_allowed_source_ports`, deploy, then set up its player lists.

To remove one, take it out of `bedrock_kids`, deploy, then run `docker rm -f bedrock-<id>`, because Compose leaves
removed services running. Its data folder stays.
