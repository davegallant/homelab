import { world, system, BlockPermutation, BlockVolume } from "@minecraft/server";
import { ORIGIN as O, SIZE, STAGES, PALETTE, OPS, LAUNCHER } from "./data.js";

const AREA = "pimp_site", OPS_PER_TICK = 3, SAVE_EVERY = 20;
const HOLES = { blockFilter: { includeTypes: ["air", "water", "flowing_water", "lava", "flowing_lava", "short_grass", "tall_grass", "fern", "large_fern", "seagrass", "snow_layer", "leaf_litter", "cave_vines", "vine"].map((b) => `minecraft:${b}`) } };
const dim = () => world.getDimension("overworld");
const get = (k, d) => world.getDynamicProperty(`pimp:${k}`) ?? d;
const put = (k, v) => world.setDynamicProperty(`pimp:${k}`, v);
const wait = (t) => new Promise((r) => system.runTimeout(r, t));
const say = (m) => { console.warn(`[pimp] ${m}`); world.sendMessage(`§b[Castle]§r ${m}`); };
let running = false;

export const isDone = () => get("status") === "done";

export function startBuild(force) {
  if (running || get("status") === "building") return console.warn("[pimp] already building");
  if (isDone() && !force) return console.warn("[pimp] already built; use: scriptevent pimp:build force");
  put("status", "building"); put("stage", -1); put("index", 0);
  run();
}
export function resumeBuild() {
  if (get("status") === "building" && !running) { console.warn("[pimp] resuming"); run(); }
}

const volume = (x1, y1, z1, x2, y2, z2) => new BlockVolume({ x: O.x + x1, y: O.y + y1, z: O.z + z1 }, { x: O.x + x2, y: O.y + y2, z: O.z + z2 });

async function terrain(from) {
  const d = dim();
  for (let i = from; i < 100; i++) {
    const x = (i % 10) * 16, z = Math.floor(i / 10) * 16;
    const fill = (y1, y2, block, opt) => d.fillBlocks(volume(x, y1, z, x + 15, y2, z + 15), `minecraft:${block}`, { ignoreChunkBoundErrors: false, ...opt });
    fill(0, 60, "air"); fill(-24, -5, "stone", HOLES); fill(-4, -2, "dirt", HOLES); fill(-1, -1, "grass_block");
    put("index", i + 1);
    await wait(2);
  }
}

async function run() {
  running = true;
  const areas = world.tickingAreaManager;
  try {
    if (areas.hasTickingArea(AREA)) areas.removeTickingArea(AREA);
    await areas.createTickingArea(AREA, { dimension: dim(), from: { x: O.x, y: 0, z: O.z }, to: { x: O.x + SIZE - 1, y: 0, z: O.z + SIZE - 1 } });
    if (get("stage") === -1) { say("Clearing the building site"); await terrain(get("index")); put("stage", 0); put("index", 0); }
    const perms = PALETTE.map(([id, states]) => BlockPermutation.resolve(id, states));
    for (let s = get("stage"); s < STAGES.length; s++) {
      say(`Stage ${s + 1} of ${STAGES.length}: ${STAGES[s]}`);
      const ops = OPS[s], n = ops.length / 7;
      for (let i = get("index"); i < n; ) {
        for (let k = 0; k < OPS_PER_TICK && i < n; k++, i++) {
          const [x1, y1, z1, x2, y2, z2, b] = ops.slice(i * 7, i * 7 + 7);
          if (x1 === x2 && y1 === y2 && z1 === z2) dim().setBlockPermutation({ x: O.x + x1, y: O.y + y1, z: O.z + z1 }, perms[b]);
          else dim().fillBlocks(volume(x1, y1, z1, x2, y2, z2), perms[b]);
        }
        if (i % (OPS_PER_TICK * SAVE_EVERY) === 0) put("index", i);
        await wait(1);
      }
      put("stage", s + 1); put("index", 0);
    }
    loadLauncher();
    await wait(40);
    for (const e of dim().getEntities({ type: "minecraft:item", location: { x: O.x, y: -64, z: O.z }, volume: { x: SIZE, y: 380, z: SIZE } })) e.remove();
    put("status", "done"); say("Finished. Use the nether star in your inventory to get around.");
  } catch (e) {
    console.error(`[pimp] build stopped at stage ${get("stage")} index ${get("index")}: ${e}`);
  } finally {
    running = false;
    if (isDone() && areas.hasTickingArea(AREA)) areas.removeTickingArea(AREA);
  }
}

export function loadLauncher() {
  world.structureManager.place("pimp:launcher", dim(), { x: O.x + LAUNCHER.z, y: O.y, z: O.z + SIZE - LAUNCHER.x - LAUNCHER.count });
}
