# Test world

A copy of the shared world in Docker on this computer. Use it before anything goes live. It cannot be reached by players.

```sh
node lab.mjs start                              # newest backup of the live world
node lab.mjs flat 112 132 -176 -176 300 140     # flattest 112 x 132 sites in an area
node lab.mjs scan ranch                         # did anyone build where the ranch would go?
node lab.mjs place ranch                        # place it and compare every block
node lab.mjs act acts/ranch.mjs 148.5 65 8.5    # a simulated player joins and tries it
node lab.mjs act acts/arena.mjs -292.5 67 -96.5 # every Colosseum wave, at noon (about two minutes)
node lab.mjs repair pisa                        # list what differs from the design, without changing it
node lab.mjs repair pisa place                  # put only those blocks back, in the test world
node lab.mjs repair pisa live                   # the same on the live server
node lab.mjs stop                               # delete the copy
```

- Set `LAB_NAME=bedrock-lab-<name>` on every command to run a second copy beside the first.
- `LAB_PORT=19142 LAB_IP=192.168.1.165` on `start` opens the test world to people at home, to look at something themselves. It has an
  allow list: `node lab.mjs console allowlist add <gamertag>`. The computer's firewall must let the port in, for TCP and UDP.
- Designs are the `LANDMARKS` in `worldgen/landmarks.mjs`. Every command except `start`, `console` and `stop` installs the
  add-ons from the working tree and restarts the test world.
- **Test add-ons with `act`, not a ticking area.** The simulated player loads only the land around it, as a real one
  does. The ranch passed its first tests only because the whole site was kept loaded, and had no horses live.
- A few differences after `place` are natural: a path under a post turns to dirt, and grass spreads.
- `flat` and `scan` read the world as of the backup. Take a new one first if people have been building:
  `ssh root@bedrock bedrock-worlds backup bedrock --label pre-<name>`.
- **Repair a landmark** after an accident: take a backup of the live world, `start` with it, read the list from `repair <design>`, try it
  with `place`, look, then `live`. It compares with that backup, and replaces a block only if it is still the one it saw there, so work
  from a fresh one. Add `missing` to fill only holes and keep what people added. Chests and other blocks that hold things are listed and
  left alone, as are their contents. Snow, growth, doors that stand open, hatches, stations and roads do not count as damage. Run
  `live` when nobody rides a train: they share the ten ticking areas.
- It uses the server image pinned in `docker-compose.yml`. The simulated player needs the beta `server-gametest` module,
  which a game update can break. The `pack/` here is only for the test world.
