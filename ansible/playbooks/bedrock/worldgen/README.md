# Bedrock castle generator

Generates the castle, village, coaster, arena, parkour and redstone placed by the `pack/` behavior pack.

- `node generate.mjs` rebuilds `pack/scripts/data.js` and the firework structure after any design change.
- `node --test` checks the design. `node preview.mjs out.png 60 25` renders it.
- The playbook installs the pack. Building is manual and happens once, on the host:
  `docker exec bedrock send-command "scriptevent pimp:build"`. It resumes after a restart. Rebuild over the
  top with `scriptevent pimp:build force`, which overwrites anything players changed on the site.
- Castle site: x -176..-17, z -176..-17, ground y 67. Nothing outside it is touched.
- Mount Fuji: `pack/scripts/fuji.js` holds the shape, trail and animals; preview with `node preview-fuji.mjs out.png 25 15`.
  Build once with `scriptevent pimp:fuji` (resumes, `force` rebuilds). Region x -176..271, z -672..-177. It also opens
  the castle's north gate, so run `pimp:fuji force` again after a forced castle rebuild. Backup from before it:
  `/root/world-backup-pre-fuji-20261223`.
- Giant crab claw (after the statue in Monbetsu, Hokkaido): `pack/scripts/crab.js` holds the shape; preview with
  `node preview-crab.mjs out.png 270 5`. Build once with `scriptevent pimp:crab` (`force` rebuilds). It stands on the
  shore north-west of Fuji, x -125..-66, z -674..-628. Backup from before it: the `pre-crab` snapshot in
  `/root/world-backups/bedrock`.
- Landmarks (floating torii, Kusama's pumpkin, Fushimi Inari gates, CN Tower): `landmarks.mjs` holds the shapes; preview with
  `node preview-landmark.mjs torii out.png 285 12`. `node place-landmark.mjs torii` prints the console commands that
  build one. Send them to the server in order, waiting a few seconds after `tickingarea add` for the area to load. No
  restart is needed. Labels are in `pack/scripts/signs.js`, the CN Tower elevator in `pack/scripts/elevator.js`; those
  need a deploy. The gates stand on Fuji, so place `inari` again after `pimp:fuji force`. Each build has `pre-` and `post-` snapshots in `/root/world-backups/bedrock`.
- Lon Lon Ranch (Ocarina of Time): `ranch.mjs` holds the shape, placed like the landmarks (`node place-landmark.mjs ranch`,
  about 6,000 commands; the server runs 20 a second, so allow 5 minutes). It stands south-east of the CN Tower, x 93..203,
  z -71..65. `pack/scripts/ranch.js` holds positions, horses and race rules, and `pack/scripts/ranchlife.js` runs them.
  Missing horses are replaced; one that a player names with a name tag becomes theirs. Placing it again overwrites
  anything players changed inside the wall.
- The ranch as an add-on for another world, such as one on an iPad: `node pack-ranch.mjs <empty folder>`, then zip the
  folder's contents as `LonLonRanch.mcpack`. `ranchpack/` holds its menu, which builds the ranch around the player and can
  put the land back. Raise both versions in its `manifest.json` before giving out a changed file.
- World backup from before the first build: `/root/world-backup-pre-pimp-20261223` on the host.
