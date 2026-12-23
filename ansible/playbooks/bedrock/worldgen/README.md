# Bedrock castle generator

Generates the castle, village, coaster, arena, parkour and redstone placed by the `pack/` behavior pack.

- `node generate.mjs` rebuilds `pack/scripts/data.js` and the firework structure after any design change.
- `node --test` checks the design. `node preview.mjs out.png 60 25` renders it.
- The playbook installs the pack. Building is manual and happens once, on the host:
  `docker exec bedrock send-command "scriptevent pimp:build"`. It resumes after a restart. Rebuild over the
  top with `scriptevent pimp:build force`, which overwrites anything players changed on the site.
- Site: x -176..-17, z -176..-17, ground y 67. Nothing outside it is touched.
- World backup from before the first build: `/root/world-backup-pre-pimp-20261223` on the host.
