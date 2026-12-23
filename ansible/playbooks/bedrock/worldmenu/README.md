# World Menu

The nether star in each kid's world, and the portals between all the worlds.

- **Operators** (that kid and Dave): saved places, time, weather, animals, fireworks, travel, and putting up portals.
- **Visitors**: fireworks and travel only.
- **Shared world**: the castle pack keeps its own menu and only gains "Visit another world". `../pack/scripts/travel.js`
  and `rules.js` are symlinks to the files here.

`config.js` does not exist here: the playbook writes it for each world from `bedrock_shared` and `bedrock_kids`
(`../world-config.js.j2`). `pack/structures/worldmenu/launcher.mcstructure` is a copy of the castle's launcher.

Add-ons may not move players to another server; only the server console may. So a trip is a log line, and the
`bedrock-travel` service on the host (`../files/bedrock_travel.py`) runs `/transfer` for it. If portals say "Off to..."
and nothing happens, look at `systemctl status bedrock-travel`. It sends nobody to a world that is down.
Trips go to the host's LAN address, so they work at home only, and only for players on the other world's allowlist.

A portal is remembered by the world, not by its blocks: remove it with the menu, standing next to it. Breaking the frame
by hand leaves the doorway working.

Limits: 20 places, 6 portals per world, 60 menu animals at a time. "Send the nearby ones home" keeps animals that
are named, tamed, saddled or leashed.

Tests: `node --test *.test.mjs`. The rest needs a running server and a player.
