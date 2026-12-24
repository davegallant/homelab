# Bedrock castle generator

Generates the castle, village, coaster and redstone placed by the `pack/` behavior pack.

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
- Colosseum, as it looked in use, at full size: `colosseum.mjs` holds the building and `pack/scripts/colosseum.js` its shape
  and positions, placed like the landmarks (`node place-landmark.mjs colosseum`, about 26,000 commands, 25 minutes; wait 20
  seconds after the four `tickingarea add` lines). It stands west of the castle, x -382..-195, z -202..8. The hypogeum is
  under the sand, down the stairs beside either long-end entrance. A natural dungeon lies below the south stands, so the
  foundation there is shallow. `pack/scripts/arena.js` runs the wave fights; `lab/acts/arena.mjs` tests every wave.
- Buckingham Palace at full size, with furnished rooms, the forecourt and the Victoria Memorial: `palace.mjs`, placed like the
  landmarks as `palace` (about 18,600 commands, 20 minutes), then `road-mall`, which joins it to the castle road. It stands
  south-west of the ranch, x 20..161, z 58..266. `palace.json` is the ground from before, from `lab/acts/survey.mjs`.
  Paintings: `node paintings.mjs files` after a change, deploy, then send `node paintings.mjs commands` once. The marching
  guards are entities: `pack/scripts/guards.js` (where they march), `guardlife.js`, and their looks in `guards/make.mjs`,
  a resource pack that players accept when they join. Without it they do not see the guards.
- Château Frontenac at full size, with Terrasse Dufferin and its ice slide: `frontenac.mjs`, placed like the landmarks as
  `frontenac` (about 29,000 commands, 30 minutes); preview with `node preview-frontenac.mjs out.png 70 22`. It stands on the
  plateau east of the ranch, x 368..560, z -146..0. The outline is from OpenStreetMap (ODbL); the rooms are invented.
  `frontenac.json` is the ground from before. Paintings: send `node frontenac-paintings.mjs` once, with the site loaded; it
  uses the palace's picture files, so the server must already have them. `lab/acts/frontenac.mjs` walks
  through it. `lab.mjs place` reports one "air -> bed" per bed: the game adds the foot of a bed itself.
- Great Pyramid of Giza at full size, as it stands today: `pyramid.mjs`, placed like the landmarks as `pyramid` (about 25,000
  commands, 25 minutes); preview with `node preview-pyramid.mjs out.png 150 18`. It stands in a natural desert 4,300 blocks
  south-west of the castle, x -3333..-3031, z 2742..3065, because only the game's own deserts have desert weather and mobs.
  There is no road: use the World Menu. Inside are the passages and three chambers; outside, a stair winds from the entrance side to
  the top. `pyramid.json` is the ground from before. The desert temple north-west of it is the game's own.
  Five coffins hold mummies, King Khufu among them, that wake when someone comes close and never hurt anybody:
  `pack/scripts/mummies.js` (coffins and behaviour), `mummylife.js`, and their looks in `guards/make-mummy.mjs`, in the same resource
  pack as the guards. `coffins` places only the coffins. A change of looks needs a restart, new behaviour does not.
- Statue of Liberty at one and a half times full size, on its own island in a lake: `liberty.mjs`, placed like the landmarks as
  `liberty` (about 10,100 commands, 10 minutes); preview with `node preview-site.mjs liberty out.png 0 10 135 300 135 -1280`. It stands north of the
  plains, x 224..375, z -1356..-1188. `liberty.json` is the lake bed from before. Inside are a museum, a bubble lift up the
  pedestal, winding stairs to the crown and a ladder to the torch. There is no road or subway: use the World Menu.
- A new large design starts from `grid.mjs` (the site, the ground surveyed before, noise, and the fills), its tests from
  `gridcheck.mjs`, which finds floating blocks and walks the design on foot.
- Five more far landmarks, each with a `.json` of the ground from before, a hidden way down to its own Shinkansen station, and
  a preview: `node preview-site.mjs <name> out.png <yaw> <pitch> <radius> <x y z>`. Place each in this order: `<name>`,
  `express-<name>`, `subway-exit-<name>`, and after placing one again, its `subway-exit-` again.
  - `machupicchu.mjs`: Machu Picchu at two fifths of its size, x 482..668, z -968..-664 (30,000 commands, 28 minutes). The
    trail climbs from the guardhouse through the city to the top of Huayna Picchu without a jump. The way down is in the storehouse.
  - `pisa.mjs`: the Leaning Tower at one and a half times its size, with cathedral and baptistery, x -1108..-952, z -74..22
    (6,400 commands). The stair in the tower's wall leads to every gallery. The way down is in the ticket office.
  - `tajmahal.mjs`: the Taj Mahal with its gardens, x -1000..-860, z -262..-52 (7,000 commands).
  - `greatwall.mjs`: 360 blocks of the Great Wall on a ridge, x -799..-402, z -106..-38 (8,600 commands): six watchtowers, and
    a ramp from the meadow at the west end. The way down is in the fourth tower from the west.
  - `himeji.mjs`: Himeji Castle on a hill by a lake, x -661..-556, z 203..337 (6,900 commands), with every floor of the keep
    open. The way down is in the turret in the south-west corner. The tents by the shore, x -519..-507, are not part of it.
- Roads and bridges between the sites: `roads.mjs`, placed like the landmarks as `road-west` (Colosseum to the castle's west
  gate and village), `road-east` (east gate to the CN Tower and over the lake to the ranch), `road-coast`, and
  `road-chateau` (ranch gate along the lake and up the grand staircase to Terrasse Dufferin; its ground is in
  `chateau.json`). They follow the ground in `roads.json`, recorded before they were built. `pimp:build force` closes both gates; place the roads again.
- Secret bunker and subway, on purpose on no menu and without labels: `pack/scripts/subway.js` holds every position,
  `subway.mjs` the tunnels and stations, `bunker.mjs` the bunker and the hidden ways out, `pack/scripts/subwaylife.js` the
  carts and hatches. Floors are at y 12. Placed like the landmarks, in this order: `subway-red-north`, `subway-red-west`,
  `subway-blue-west`, `subway-blue-east`, `subway-yellow`, `subway-bunker`, then `subway-exit-<station>` for all eight (the others belong to the Shinkansen below).
  At the very end send the bunker's `farmland`, `wheat` and `carrots` fills once more: crops pop off until the light settles.
  Preview with `node preview-bunker.mjs out.png`. After placing a landmark again, or `pimp:build force`, place its
  `subway-exit-` again. After placing one of the lines or the bunker again, place everything after it in that order again:
  each closes its walls first. Wait until all the land is loaded; a fill into land that is not loaded does nothing. A new site must stay above y 24 or clear of the lines. `lab/acts/subway.mjs` rides every line.
- Shinkansen between Bunker Central, the Great Pyramid and the five landmarks above. The first to board picks where to go; every
  ride takes 19 to 21 seconds at 60 blocks a second, with the middle left out in the dark. Stations, positions and speed are in
  `pack/scripts/shinkansen.js`, the driver in `shinkansenlife.js`, halls and tunnel in `shinkansen.mjs`, the train in
  `guards/make-shinkansen.mjs` and its sounds in `guards/make-sounds.mjs`. The model and sounds need a restart; the driver does not.
  Place it after the subway and the bunker, in this order: `express-bunker`, `express-pyramid`, `express-1` to `express-5`, then
  `subway-exit-pyramid`. After placing the pyramid again, place `subway-exit-pyramid` again. `lab/acts/shinkansen.mjs` rides it.
  A new station needs a line in `STATIONS`, one in `THEMES` in `shinkansen.mjs`, a hatch in `subway.js`, and its announcements. It
  gets 414 blocks of tunnel of its own, which must stay clear of the others; the tests check that. Place a station before you
  deploy the script that names it, or the menu sends people into solid rock.
- World Builds, one add-on for another world, such as one on an iPad: `node pack-builds.mjs <folder>` writes
  `WorldBuilds.mcaddon`. `buildpack/scripts/buildings.js` lists what its menu offers: the ranch and Buckingham Palace. The
  menu builds around the player and can put the land back. It is version 2 of the older Lon Lon Ranch pack: keep its pack id
  and the `lonlon:` names, or ranches built with either stop working. To give out a change, raise every version in
  `buildpack/manifest.json` and `looks.manifest.json`.
- World backup from before the first build: `/root/world-backup-pre-pimp-20261223` on the host.
