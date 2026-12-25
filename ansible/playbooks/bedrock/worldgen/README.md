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
  restart is needed. Labels are in `pack/scripts/signpoints.js`, the CN Tower elevator in `pack/scripts/elevator.js`; those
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
  A path leads to Petra; the train goes everywhere else. Inside are the passages and three chambers; outside, a stair winds from the entrance side to
  the top. `pyramid.json` is the ground from before. The desert temple north-west of it is the game's own.
  Five coffins hold mummies, King Khufu among them, that wake when someone comes close and never hurt anybody:
  `pack/scripts/mummies.js` (coffins and behaviour), `mummylife.js`, and their looks in `guards/make-mummy.mjs`, in the same resource
  pack as the guards. `coffins` places only the coffins. A change of looks needs a restart, new behaviour does not.
- Statue of Liberty at one and a half times full size, on its own island in a lake: `liberty.mjs`, placed like the landmarks as
  `liberty` (about 10,100 commands, 10 minutes); preview with `node preview-site.mjs liberty out.png 0 10 135 300 135 -1280`. It stands north of the
  plains, x 224..375, z -1356..-1188. `liberty.json` is the lake bed from before. Inside are a museum, a bubble lift up the
  pedestal, winding stairs to the crown and a ladder to the torch. There is no station: a path leads there.
- A new large design starts from `grid.mjs` (the site, the ground surveyed before, noise, and the fills), its tests from
  `gridcheck.mjs`, which finds floating blocks and walks the design on foot.
- Six more far landmarks, each with a `.json` of the ground from before, a hidden way down to its own Shinkansen station, and
  a preview: `node preview-site.mjs <name> out.png <yaw> <pitch> <radius> <x y z>`. Place each in this order: `<name>`,
  `express-<name>`, `exit-<name>`, and after placing one again, its `exit-` again.
  - `machupicchu.mjs`: Machu Picchu at two fifths of its size, x 482..668, z -968..-664 (30,000 commands, 28 minutes). The
    trail climbs from the guardhouse through the city to the top of Huayna Picchu without a jump. The way down is in the storehouse.
  - `pisa.mjs`: the Leaning Tower at one and a half times its size, with cathedral and baptistery, x -1108..-952, z -74..22
    (6,400 commands). The stair in the tower's wall leads to every gallery. The way down is in the ticket office.
  - `tajmahal.mjs`: the Taj Mahal with its gardens, x -1000..-860, z -262..-52 (7,000 commands).
  - `greatwall.mjs`: 360 blocks of the Great Wall on a ridge, x -799..-402, z -106..-38 (8,600 commands): six watchtowers, and
    a ramp from the meadow at the west end. The way down is in the fourth tower from the west.
  - `himeji.mjs`: Himeji Castle on a hill by a lake, x -661..-556, z 203..337 (6,900 commands), with every floor of the keep
    open. The way down is in the turret in the south-west corner. The tents by the shore, x -519..-507, are not part of it.
  - `bigben.mjs`: Big Ben with the Palace of Westminster on a river of its own, x -332..-212, z 598..750 (7,900 commands), with
    a stair to the belfry. The dials follow the game's time and strike the hour (`pack/scripts/bigben.js`, `bigbenlife.js`,
    tried by `lab/acts/bigben.mjs`), which needs `dodaylightcycle` on. The way down is in the Victoria Tower.
- Concert ground: `concert.mjs`, x -52..9, z -39..44 (1,100 commands), south of the castle road by the lake. Place it as `concert`; it
  has no station: a path leads through the castle's outer wall to the castle road (rebuilding the castle closes it: place this again), and the bunker's hatch is in the castle. `pack/scripts/concert.js` holds the stage, the
  songs' parts, the dances' order and `plan()`, the whole show as a list; `concertlife.js` runs it. VOXELLE and its songs are made up
  here. `guards/make-idols.mjs` draws the five (`pimp:idol`), their dances and the show's particles, `make-kpop.mjs` makes the music.
  The crowd (`pimp:fan`, `guards/make-fans.mjs`) stands at `FANS` and dances to the group's moves; `fanMove` says who does what.
  A formation is only drawn, by the players' own games: the members' entities stay in their row. `lab/acts/concert.mjs` tries a show.
- Snow village: `northpole.mjs`, x -25..57, z 286..369 (3,000 commands), a Christmas tree with six cottages, a rink and a sleigh.
  Place it as `northpole`; it has no station. `pack/scripts/northpole.js` says where people stand and what Santa gives, and
  `northpolelife.js` runs him (one present each a day), the elves, the snow, the carols and the fireworks at night. The people come
  from `guards/make-people.mjs`, where another person is one entry in `PEOPLE`; the particles from `make-sparks.mjs`, the carols
  from `make-carols.mjs`. `lab/acts/northpole.mjs` walks through it.
  - `petra.mjs`: Petra in the badlands south-east of the Great Pyramid, x -2706..-2602, z 3081..3204 (9,200 commands). A winding
    canyon leads from the river to the Treasury; a street of tombs and a theatre lie west of it. The way down is in the middle tomb.
  - `niagara.mjs`: Niagara Falls in a gorge south-west of Himeji, x -724..-510, z 598..746 (8,000 commands). The water is real: falling
    blocks (`liquid_depth=9`) with the pool below, so nothing keeps flowing. It is cold there: `niagaralife.js` melts ice on the river
    and in the boat's way. The tunnel behind the falls starts in the house on Table Rock; the way down to the train is in the ticket
    house. `guards/make-maid.mjs` draws the boat, the mist and the rainbow, and makes the roar.
- Roads and bridges between the sites: `roads.mjs`, placed like the landmarks as `road-west` (Colosseum to the castle's west
  gate and village), `road-east` (east gate to the CN Tower and over the lake to the ranch), `road-coast`, and
  `road-chateau` (ranch gate along the lake and up the grand staircase to Terrasse Dufferin; its ground is in
  `chateau.json`). They follow the ground in `roads.json`, recorded before they were built. `pimp:build force` closes both gates; place the roads again.
- Footpaths from the roads to every other landmark: `paths.mjs`, designs `path-<name>` (27,000 commands together, 30 minutes). `PLAN`
  names each path's look, `paths.json` its line and `paths-ground.json` the ground from before. They leave blocks alone that a landmark
  put there. `paths.test.mjs` walks them, and fails for a landmark without a path. The pyramid and Petra have a path between them, but
  only the train goes from there to the others.
- Station signs: `pack/scripts/stationsigns.js` finds the nearest way down to a train, `stationsignlife.js` hangs a label over every
  one and adds the distance to each landmark's sign; "Find the nearest train" in the World Menu leads there with a trail of sparks.
- "Teleport" in the World Menu is in alphabetical order. It jumps only to places in the first build and to the concert, which has no station (`features.js`). For every station it puts
  the player on board at the nearest one, and the train takes them there (`rideTo` in `shinkansenlife.js`, tried by `lab/acts/booked.mjs`).
- Kruger National Park: `kruger.mjs` (the Sabie, Skukuza camp, the Selati bridge, a waterhole with a hide, Lake Panic, a koppie), over
  the savanna recorded in `kruger.json` and `kruger-trees.json`. `kruger-data.mjs` prints `pack/scripts/krugerdata.js`: the drive's line and
  where animals can stand; print it again after a change to the land. `pack/scripts/kruger.js` lists the animals (`KINDS`, `HERDS`),
  `krugerlife.js` keeps them in place and runs the game drive, the voices and each player's list with the Big Five. Their models, coats and
  movements come from `guards/make-wildlife.mjs`, the car and the sounds from `guards/make-safari.mjs` (needs ffmpeg). `lab/acts/kruger.mjs`
  counts the animals and rides the whole drive.
- Great Wolf Lodge: `lodge.mjs` (a log hotel, and a glass hall with a water park), on the land recorded in `lodge.json`, north of Niagara
  Falls. `pack/scripts/lodge.js` has every position and the ways of the slides, around which the design builds the tubes, so a change there
  changes both: place it again and deploy. `lodgelife.js` moves the rafts, opens the floor of Wolf Tail's capsule and runs the big bucket, the waves, the hot tubs, the wand quest,
  the arcade and the animals; water that the bucket and the waves pour is taken away again, after a restart too. Place `exit-lodge` after
  `lodge`, or the hatch loses its button. Models and sounds come from `guards/make-lodge.mjs` (needs ffmpeg and Kokoro). `lab/acts/rafts.mjs` falls
  out of every raft, starting where only part of the lodge is loaded. `lab/acts/lodge.mjs` tries
  everything once.
- Secret bunker: `bunker.mjs` has its rooms and the hidden ways down to every station,
  `pack/scripts/hatches.js` their positions, `hatchlife.js` the hatches that open and close. Floors are at y 12. Preview with
  `node preview-bunker.mjs out.png`. At the very end send the `bunker` design's `farmland`, `wheat` and `carrots` fills once more:
  crops pop off until the light settles. After placing a landmark again, or `pimp:build force`, place its `exit-` again.
  `lab/acts/hatches.mjs` goes up and down one of them.
- Shinkansen between Bunker Central and every landmark but the Statue of Liberty: 18 stations. The first to board picks where to go;
  every ride takes 20 to 23 seconds at 60 blocks a second, with the middle left out in the dark. Stations, positions and speed are in
  `pack/scripts/shinkansen.js`, the driver in `shinkansenlife.js`, halls and tunnel in `shinkansen.mjs`. The train is made by
  `guards/make-shinkansen.mjs`, its sounds by `make-sounds.mjs`, and the line map in every station by `make-map.mjs`; a change of
  those needs a restart, the driver does not. `lab/acts/shinkansen.mjs` rides it.
  Place it like the landmarks, in this order: `bunker`, `express-bunker`, `express-pyramid`, `express-1` to `express-5`, then
  `express-<name>` and `exit-<name>` for each of the others, and `exit-bunker` and `exit-pyramid`. After placing the bunker or a hall
  again, place its `exit-` again. Wait until all the land is loaded; a fill into land that is not loaded does nothing.
  A new station needs a line in `STATIONS`, one in `THEMES` in `shinkansen.mjs`, a hatch in `hatches.js`, its announcements and a
  place on the map. It gets 414 blocks of tunnel of its own, which must stay clear of the others; the tests check that, and
  `lab.mjs scan express-<name>` shows what people built there. A new site must stay above y 24. Place a station before you deploy
  the script that names it, or the menu sends people into solid rock.
  Until 24 December 2026 seven of the landmarks had a subway with minecarts instead. Its tunnels are filled in.
- Adventures in the World Menu (`pack/scripts/adventures.js`; the rules are in the three files below): nothing is placed, the script
  uses what stands there. For a new landmark add a line to `GOALS` in `passport.js` (a spot where no teleport lands); the
  last trail always needs all of them, but whoever has it keeps it. `RACES` in `races.js` holds start, checkpoints and end;
  `HUNTS` in `hunts.js` the riddles and chests, which the script puts back when they are gone. Whoever changes a landmark
  runs `adventures.test.mjs`: it checks every spot against the designs. `lab/acts/adventures.mjs` plays all of it.
- Tricks round the castle, `tricks.mjs`: design `pads` is the floors of eight launch pads, `secrets` three rooms dug in walls that
  were solid. `pack/scripts/pads.js` has the pads and their arcs, `padlife.js` flies people along them; `secrets.js` has the doors,
  riddles and what opens them, `secretlife.js` moves them. Both leave a pad or room alone that is not placed. Building the castle
  again removes them: place them again. `fetch.js` and `fetchlife.js` let tamed wolves fetch a stick; they need no blocks.
  `lab/acts/pads.mjs`, `secrets.mjs` and `fetch.mjs` try them. The game does not tell add-ons whether a wolf sits, so that is worked
  out from its owner's touch and from whether it walks.
- People and animals at the far landmarks: `pack/scripts/guides.js` says who stands where, what they tell and how large each herd is;
  `guidelife.js` makes them appear when somebody is near, and lets them talk when tapped. Their looks are in `guards/make-guides.mjs`,
  in the guards' resource pack. `lab/acts/guides.mjs` visits them.
- Landmarks are protected: only operators can break or place there, and explosions do no damage. Doors, buttons, chests, beds and rides
  work, and scripts and console commands are not affected. The areas are `pack/scripts/zones.js`, printed by `node zones.mjs` from the
  designs: after adding or moving a landmark, name its zone there and paste the output, or a test fails. The village, the plots, the
  coaster, Mount Fuji and the roads are free for all. What members may still do is in `protect.js`. Operators switch one landmark off
  and on in the World Menu, or in the console with `scriptevent pimp:protect <zone>`. `lab/acts/protect.mjs` tries it.
- Repair of one landmark: `lab/lab.mjs repair <design>`, see `lab/README.md`.
- World Builds, one add-on for another world, such as one on an iPad: `node pack-builds.mjs <folder>` writes
  `WorldBuilds.mcaddon`. `buildpack/scripts/buildings.js` lists what its menu offers: the ranch and Buckingham Palace. The
  menu builds around the player and can put the land back. It is version 2 of the older Lon Lon Ranch pack: keep its pack id
  and the `lonlon:` names, or ranches built with either stop working. To give out a change, raise every version in
  `buildpack/manifest.json` and `looks.manifest.json`.
- World backup from before the first build: `/root/world-backup-pre-pimp-20261223` on the host.
