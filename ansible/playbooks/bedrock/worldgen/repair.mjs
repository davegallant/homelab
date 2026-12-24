// Puts one landmark back as designed by placing only the blocks that differ. Used by: node lab/lab.mjs repair <design> [place|live] [missing]
import { spawnSync } from "node:child_process";
import { design, NAMES } from "./designs.mjs";
import { Cells, boxes } from "./landmarks.mjs";
import { SHAFT, SHAFT_TOP, TOWER } from "../pack/scripts/tower.js";
import { GATES } from "../pack/scripts/colosseum.js";

// The finished blocks of a design by world coordinates
const memo = new Map();
export function finished(name) {
  if (memo.has(name)) return memo.get(name); const m = new Map(); for (const [x1, y1, z1, x2, y2, z2, b] of design(name).boxes) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) m.set(`${x},${y},${z}`, b);
  if (memo.size > 1) memo.clear(); memo.set(name, m); return m;
}
export const gridcells = (name) => { const m = finished(name); return (x, y, z) => m.get(`${x},${y},${z}`); };
// Parts that move by themselves, and designs that others cut into on purpose: a repair must not close a hidden shaft, a road, or a neighbour that came later
const within = (x, y, z, [a, b, c, d, e, f]) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f;
const MOVES = { cntower: [[SHAFT.x1 - 1, TOWER.ground, SHAFT.z1 - 1, SHAFT.door, SHAFT_TOP, SHAFT.z2 + 1]], colosseum: GATES.map(({ from, to }) => [0, 1].flatMap((i) => ["x", "y", "z"].map((k) => Math[i ? "max" : "min"](from[k], to[k])))) };
const PART = /^(exit-|express-|road-|bunker$|coffins$)/;
const cutting = new Map();
function cuts(name) {
  if (cutting.has(name)) return cutting.get(name); const mine = design(name).bounds, c = new Set(), touch = (b) => [0, 1, 2].every((i) => b.min[i] <= mine.max[i] && b.max[i] >= mine.min[i]);
  for (const n of NAMES.filter((q, i) => q !== name && (PART.test(q) ? !PART.test(name) : i > NAMES.indexOf(name)))) { const d = design(n); if (touch(d.bounds)) for (const [x1, y1, z1, x2, y2, z2] of d.boxes) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) c.add(`${x},${y},${z}`); }
  cutting.set(name, c); return c;
}
// The sea comes back up to the edge of the pyramid's land
let land; const sea = (name, x, y, z) => { if (name !== "pyramid" || y < 59 || y > 62) return false; const { min, max } = (land ??= design(name).bounds); return Math.min(x - min[0], max[0] - x, z - min[2], max[2] - z) < 36; };
// Differences that weather, growth and use make by themselves, and none that matter: a door that stands open has the same name
const GROWN = /^(snow_layer|short_grass|tall_grass|fern|leaf_litter|vine|brown_mushroom|red_mushroom|bubble_column|flowing_water|fire|light_block.*|bed|.*_door)$/, SOIL = /^(grass_block|dirt|farmland|grass_path|podzol|mycelium|coarse_dirt)$/, STORE = /chest$|barrel|shulker_box|furnace|smoker|hopper|dispenser|dropper|bookshelf|brewing_stand|jukebox|lectern|decorated_pot|crafter/;
// Snow falls on wild flowers, animals eat the grass, ponds freeze, gravel slides down a slope
const WILD = /^(short_grass|tall_grass|fern|cornflower|poppy|dandelion|allium|oxeye_daisy|azure_bluet|lily_of_the_valley|.*_tulip)$/;
// found: [[x, y, z, block there now]]. Gives what to place, what is left alone, and why
export function plan(name, found, { missing = false } = {}) {
  const want = finished(name), cut = cuts(name), moves = MOVES[name] ?? [], todo = [], kept = [];
  for (const [x, y, z, has] of found) {
    const b = want.get(`${x},${y},${z}`), id = b.split("|")[0]; if (has === id || cut.has(`${x},${y},${z}`) || moves.some((m) => within(x, y, z, m))) continue;
    if ((id === "air" && (GROWN.test(has) || has === "gravel")) || (id === "water" && /water|bubble|^ice$/.test(has)) || (WILD.test(id) && has === "snow_layer") || (id === "short_grass" && has === "air") || (SOIL.test(id) && SOIL.test(has))) continue;
    if (id === "air" && /water$/.test(has) && sea(name, x, y, z)) continue;
    if (STORE.test(has)) { kept.push([x, y, z, has]); continue; } if (missing && !/^(air|.*water|fire)$/.test(has)) continue; // something else was put here: leave it
    todo.push([x, y, z, has, b]);
  }
  return { todo, kept };
}
export const table = (list) => { const t = {}; for (const [x, y, z, has, b] of list) (t[`${has} -> ${b?.split("|")[0] ?? "left alone"}`] ??= { n: 0, at: `${x} ${y} ${z}` }).n++; return Object.entries(t).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `  ${v.n} ${k}, first at ${v.at}`).join("\n"); };
const state = (b) => { const [id, st] = b.split("|"); return st ? `${id} [${st.split(",").map((s) => { const i = s.lastIndexOf("="), v = s.slice(i + 1); return `"${s.slice(0, i)}"=${/^(true|false|-?\d+)$/.test(v) ? v : `"${v}"`}`; }).join(",")}]` : id; };
// Each fill names what it replaces: a block that somebody changed after the comparison stays. Walls first, then what hangs on them, water last
const LATE = /torch|lantern|button|lever|sign|carpet|ladder|rail|door|vine|candle|flower|tulip|poppy|sapling|_bed|^bed|banner|redstone_wire|tripwire/, rank = (b) => (b === "air" ? 0 : b === "water" ? 3 : LATE.test(b) && !/sea_lantern|chiseled/.test(b) ? 2 : 1);
export function fills(todo) {
  const by = new Map(); for (const [x, y, z, has, b] of todo) { const k = `${rank(b)} ${b} ${has}`; if (!by.has(k)) by.set(k, { b, has, c: new Cells() }); by.get(k).c.set(`${x},${y},${z}`, b); }
  return [...by.entries()].sort((a, b) => a[0][0] - b[0][0]).flatMap(([, { b, has, c }]) => boxes(c).map((q) => `fill ${q.slice(0, 6).join(" ")} ${state(b)} replace ${has}`));
}
/* ---- Sending: the same console commands for the test world and the live one ---- */
export function console_(target) {
  const run = (args, input) => { const r = target.ssh ? spawnSync("ssh", ["-o", "BatchMode=yes", "-o", "ConnectTimeout=5", target.ssh, ["docker", ...args].map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(" ")], { input, encoding: "utf8", timeout: 300000, maxBuffer: 1 << 28 }) : spawnSync("docker", args, { input, encoding: "utf8", timeout: 300000, maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(r.stderr || `${args[0]} failed`); return r.stdout + r.stderr; };
  return { send: (lines) => run(["exec", "-i", target.name, "bash", "-c", 'while IFS= read -r l; do send-command "$l"; sleep 0.05; done'], lines.join("\n") + "\n"), since: (t) => run(["logs", "--since", t, target.name]) };
}
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export async function send(target, name, list) {
  const c = console_(target), { areas } = design(name), id = (i) => `repair${i}`, count = (t, r) => (c.since(t).match(r) ?? []).length;
  const used = areas.filter(([x1, z1, x2, z2]) => list.some((f) => { const [, a, , b, d, , e] = f.split(" "); return +d >= x1 - 16 && +a <= x2 + 16 && +e >= z1 - 16 && +b <= z2 + 16; }));
  try {
    let t = new Date().toISOString(); c.send(used.map(([x1, z1, x2, z2], i) => `tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} ${id(i)} true`)); await nap(1500); if (count(t, /Added ticking area/g) < used.length) throw new Error("the land could not be loaded: is somebody on a train? Try again later");
    const pts = used.flatMap(([x1, z1, x2, z2]) => { const out = []; for (let x = x1; ; x = Math.min(x + 16, x2)) { for (let z = z1; ; z = Math.min(z + 16, z2)) { out.push(`testforblock ${x} -64 ${z} bedrock`); if (z === z2) break; } if (x === x2) return out; } });
    for (let k = 0; ; k++) { await nap(3000); t = new Date().toISOString(); c.send(pts); await nap(2000); if (count(t, /Successfully found the block/g) >= pts.length) break; if (k > 8) throw new Error("the land did not load"); }
    t = new Date().toISOString(); c.send(list); await nap(3000); const log = c.since(t), n = [...log.matchAll(/(\d+) blocks? filled/g)].reduce((s, q) => s + +q[1], 0), odd = log.split("\n").filter((l) => /ERROR/.test(l) && !/No blocks|0 blocks|not filled/i.test(l)); return { n, odd };
  } finally { c.send(used.map((_, i) => `tickingarea remove ${id(i)}`)); }
}
