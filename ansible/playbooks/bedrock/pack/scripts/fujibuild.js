import { world, system, BlockPermutation, BlockVolume } from "@minecraft/server";
import { REGION as R, PEAK, FLOOR, column, weight, key, STRUCTURES, TREES, treeCells } from "./fuji.js";

const AREA = "pimp_fuji", TILE = 64, OPS_PER_TICK = 120, CLEAR_TO = 160;
const PLANTS = /air|leaves|log|grass$|fern|flower|bush|vine|mushroom|snow_layer|dandelion|poppy|tulip|daisy|bluet|lilac|peony|allium|cornflower|lily|petals|litter|bamboo|sapling|bee_nest|cactus|reeds/;
const dim = () => world.getDimension("overworld");
const get = (k, d) => world.getDynamicProperty(`fuji:${k}`) ?? d;
const put = (k, v) => world.setDynamicProperty(`fuji:${k}`, v);
const wait = (t) => new Promise((r) => system.runTimeout(r, t));
const say = (m) => { console.warn(`[pimp] fuji ${m}`); world.sendMessage(`§f[Fuji]§r ${m}`); };
let running = false;
export const fujiDone = () => get("status") === "done";

export function startFuji(force) {
  if (running || get("status") === "building") return console.warn("[pimp] fuji already building");
  if (fujiDone() && !force) return console.warn("[pimp] fuji already built; use: scriptevent pimp:fuji force");
  put("status", "building"); put("tile", 0); run();
}
export function resumeFuji() { if (get("status") === "building" && !running) { console.warn("[pimp] fuji resuming"); run(); } }

// Outermost tiles first, so the mountain rises towards its peak
const tiles = [];
for (let z = R.z; z < R.z + R.d; z += TILE) for (let x = R.x; x < R.x + R.w; x += TILE) tiles.push({ x, z, x2: Math.min(x + TILE, R.x + R.w) - 1, z2: Math.min(z + TILE, R.z + R.d) - 1 });
tiles.sort((a, b) => Math.hypot(b.x + 32 - PEAK.x, b.z + 32 - PEAK.z) - Math.hypot(a.x + 32 - PEAK.x, a.z + 32 - PEAK.z));
const GATE = { x: -160, z: -176, x2: -145, z2: -145 };

const perms = new Map();
export function perm(b) {
  if (!perms.has(b)) { const [id, st] = b.split("|"), s = {}; for (const kv of st?.split(",") ?? []) { const [k, v] = kv.split("="); s[k] = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? +v : v; } perms.set(b, BlockPermutation.resolve(`minecraft:${id}`, s)); }
  return perms.get(b);
}
let ops = 0;
export async function fill(x1, y1, z1, x2, y2, z2, b) {
  if (y2 < y1) return;
  if (x1 === x2 && y1 === y2 && z1 === z2) dim().setBlockPermutation({ x: x1, y: y1, z: z1 }, perm(b));
  else dim().fillBlocks(new BlockVolume({ x: x1, y: y1, z: z1 }, { x: x2, y: y2, z: z2 }), perm(b));
  if (++ops % OPS_PER_TICK === 0) await wait(1);
}
function ground(x, z) {
  let b = dim().getTopmostBlock({ x, z });
  while (b && b.y > FLOOR && PLANTS.test(b.typeId)) b = b.below();
  return b?.y ?? 66;
}

async function land(t) {
  const W = t.x2 - t.x + 1, cols = [];
  for (let z = t.z; z <= t.z2; z++) {
    for (let x = t.x; x <= t.x2; x++) {
      const w = weight(x, z), c = w > 0 ? column(x, z) : {};
      if (w > 0 && w < 1) { const g = ground(x, z); c.g = g; c.y = Math.round(g + (c.y - g) * w); c.top = c.zone === "low" ? "grass_block" : c.top; delete c.water; delete c.deck; delete c.slab; }
      c.w = w; cols.push(c);
    }
    if (z % 2 === 0) await wait(1);
  }
  const at = (x, z) => cols[(z - t.z) * W + x - t.x], S = 8;
  for (let z = t.z; z <= t.z2; z += S) for (let x = t.x; x <= t.x2; x += S) {
    const cell = []; for (let b = z; b < z + S; b++) for (let a = x; a < x + S; a++) cell.push(at(a, b));
    if (cell.some((c) => c.w < 1)) continue;
    const lo = Math.min(...cell.map((c) => c.y));
    await fill(x, lo + 1, z, x + S - 1, Math.max(lo + 1, CLEAR_TO), z + S - 1, "air");
    for (const c of cell) c.clear = true;
    if (lo - 4 > FLOOR) { await fill(x, FLOOR, z, x + S - 1, lo - 4, z + S - 1, "stone"); for (const c of cell) c.from = lo - 3; }
  }
  for (let z = t.z; z <= t.z2; z++) for (let x = t.x; x <= t.x2; ) {
    const c = at(x, z); let e = x;
    if (!c.w) { x++; continue; }
    if (c.w < 1) {
      await fill(x, c.y + 1, z, x, Math.max(c.y, c.g) + 24, z, "air");
      if (c.y > c.g) await fill(x, c.g, z, x, c.y - 1, z, "dirt");
      if (c.y !== c.g || c.w > 0.3) await fill(x, c.y, z, x, c.y, z, c.top);
      x++; continue;
    }
    if (!c.clear && c.y < CLEAR_TO) await fill(x, c.y + 1, z, x, CLEAR_TO, z, "air");
    const same = (q) => q.w === 1 && q.clear && c.clear && q.y === c.y && q.top === c.top && q.under === c.under && q.water === c.water && q.from === c.from && !q.deck && !q.slab;
    if (!c.deck && !c.slab) while (e < t.x2 && same(at(e + 1, z))) e++;
    await fill(x, c.from ?? FLOOR, z, e, c.y - 1, z, c.under);
    await fill(x, c.y, z, e, c.y, z, c.top);
    if (c.water) await fill(x, c.y + 1, z, e, c.water, z, "water");
    if (c.slab) await fill(x, c.y + 1, z, x, c.y + 1, z, "smooth_stone_slab|minecraft:vertical_half=bottom");
    if (c.deck) await fill(x, Math.floor(c.deck), z, x, Math.floor(c.deck), z, "spruce_planks"), c.deck % 1 && (await fill(x, Math.floor(c.deck) + 1, z, x, Math.floor(c.deck) + 1, z, "smooth_stone_slab|minecraft:vertical_half=bottom"));
    x = e + 1;
  }
}
async function details(t) {
  const within = (x, z) => x >= t.x && x <= t.x2 && z >= t.z && z <= t.z2;
  for (const q of TREES) if (q.x > t.x - 6 && q.x < t.x2 + 6 && q.z > t.z - 6 && q.z < t.z2 + 6) for (const [x, y, z, b] of treeCells(q)) if (within(x, z)) await fill(x, y, z, x, y, z, b);
  for (const [k, b] of STRUCTURES) { const [x, y, z] = k.split(",").map(Number); if (within(x, z)) await fill(x, y, z, x, y, z, b); }
}

// Re-creating an area under a name that was just removed can lose it, so every load gets its own name.
let loads = 0, area;
function unload() { const m = world.tickingAreaManager; for (const a of m.getAllTickingAreas()) if (a.identifier.startsWith(AREA)) m.removeTickingArea(a); area = undefined; }
async function load(t) {
  for (let tries = 0; tries < 5; tries++) {
    unload(); await wait(2);
    area = `${AREA}_${system.currentTick}_${loads++}`;
    const made = world.tickingAreaManager.createTickingArea(area, { dimension: dim(), from: { x: t.x, y: 0, z: t.z }, to: { x: t.x2, y: 0, z: t.z2 } }).then(() => true);
    if (await Promise.race([made, wait(400).then(() => false)])) return;
    console.warn(`[pimp] fuji area at ${t.x},${t.z} did not load, retrying`);
  }
  throw new Error(`could not load ${t.x},${t.z}`);
}

async function run() {
  running = true;
  const all = [...tiles, GATE];
  try {
    for (let i = get("tile", 0); i < all.length; i++) {
      const t = all[i];
      if (i === 0 || Math.floor((i * 10) / all.length) !== Math.floor(((i - 1) * 10) / all.length)) say(i ? `${Math.floor((i * 10) / all.length) * 10}% built` : "Mount Fuji is rising north of the castle");
      await load(t);
      if (t !== GATE) await land(t);
      await details(t);
      await wait(2);
      for (const e of dim().getEntities({ type: "minecraft:item", location: { x: t.x, y: 40, z: t.z }, volume: { x: TILE, y: 260, z: TILE } })) e.remove();
      put("tile", i + 1);
    }
    put("status", "done"); say("Finished. The trail starts at the castle's north gate.");
  } catch (e) { console.error(`[pimp] fuji stopped at tile ${get("tile")}: ${e} ${e.stack}`); }
  finally { running = false; unload(); }
}
