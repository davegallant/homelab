// Runs the one job lab.mjs left in job.js, then answers with "[lab] {json}" log lines.
import { world, system, BlockPermutation, BlockVolume, GameMode } from "@minecraft/server";
import { spawnSimulatedPlayer } from "@minecraft/server-gametest";
import { JOB } from "./job.js";
import act from "./act.js";

const say = (kind, data) => console.warn(`[lab] ${JSON.stringify({ kind, data })}`), wait = (ticks) => new Promise((r) => system.runTimeout(r, ticks)), dim = () => world.getDimension("overworld");
const PLANT = /leaves|_log|vine|grass$|fern|flower|mushroom|poppy|dandelion|snow_layer|bush|leaf_litter/, WET = /water|kelp|seagrass|ice$/;
const NATURAL = /^(air|stone|dirt|grass_block|podzol|coarse_dirt|gravel|sand|sandstone|clay|water|flowing_water|lava|flowing_lava|obsidian|andesite|diorite|granite|calcite|deepslate|tuff|bedrock|.*_ore|.*leaves|.*_log|.*moss.*|leaf_litter|short_grass|tall_grass|fern|large_fern|.*mushroom.*|dandelion|poppy|vine|kelp|seagrass|snow_layer|snow|ice|packed_ice|bubble_column|dirt_with_roots|reeds|cactus|sweet_berry_bush|bush|firefly_bush|wildflowers|lilac|rose_bush|peony|sunflower|.*tulip|oxeye_daisy|azure_bluet|cornflower|allium|lily_of_the_valley|waterlily|bee_nest|cave_vines.*|glow_lichen|dripstone_block|pointed_dripstone|pink_petals|magma)$/;
const short = (id) => id.replace("minecraft:", "");

// Loads the chunks from x1,z1 to x2,z2 (100 at most), runs f, and lets them go
async function loaded(name, [x1, z1, x2, z2], f) {
  const drop = () => dim().runCommand(`tickingarea remove ${name}`), add = () => dim().runCommand(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} ${name} true`);
  add();
  const waiting = () => { let n = 0; for (let x = x1; ; x = Math.min(x + 16, x2)) { for (let z = z1; ; z = Math.min(z + 16, z2)) { if (!dim().isChunkLoaded({ x, y: 64, z })) n++; if (z === z2) break; } if (x === x2) return n; } };
  try {
    // New land sometimes stalls with a few chunks missing, and loads once it is asked for again
    for (let left = waiting(), still = 0, tries = 0; left; ) {
      await wait(10); const n = waiting(); still = n < left ? 0 : still + 1; left = n;
      if (still > 12) { if (++tries > 6) throw new Error(`land not loaded: ${n} chunks in ${x1},${z1}..${x2},${z2}`); drop(); await wait(20); add(); still = 0; }
    }
    await wait(20); return await f();
  } finally { drop(); }
}
const permutation = (text) => {
  const [id, st] = text.split("|"), states = {};
  for (const q of st ? st.split(",") : []) { const i = q.indexOf("="), v = q.slice(i + 1); states[q.slice(0, i)] = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? +v : v; }
  return BlockPermutation.resolve(`minecraft:${id}`, states);
};
// All of a design's land at once
const site = (areas, f) => areas.reduceRight((inner, a, i) => () => loaded(`lab${i}`, a, inner), f)();
const jobs = {
  // Ground height and water, every fourth block. Reported in rows: [x, z, "height" or "w"...]
  async flat({ tiles }) {
    const work = tiles.map((t, i) => [t, i]);
    const worker = async () => { for (let q; (q = work.pop()); ) { const [[x1, z1, x2, z2], i] = q; await loaded(`lab${i}`, q[0], async () => {
      for (let z = z1; z <= z2; z += 4) { const row = []; for (let x = x1; x <= x2; x += 4) { let b = dim().getTopmostBlock({ x, z }); while (b && (b.isAir || PLANT.test(b.typeId))) b = b.below(); const wet = b && WET.test(b.above()?.typeId ?? ""); row.push(!b ? "?" : wet ? "w" : NATURAL.test(short(b.typeId)) ? b.y : "b"); } say("row", [x1, z, row]); if (z % 16 === 0) await wait(1); }
    }); } };
    await Promise.all([1, 2, 3, 4].map(worker));
  },
  // What people built, and who lives, in the space a design would replace
  async scan({ box, areas }) {
    await site(areas, async () => {
      const odd = {}, { min, max } = box; let n = 0;
      for (const [x1, z1, x2, z2] of areas) for (let x = x1; x <= x2; x++) { for (let z = z1; z <= z2; z++) { const top = Math.min(max[1], dim().getTopmostBlock({ x, z })?.y ?? min[1]); for (let y = min[1]; y <= top; y++) { n++; const id = short(dim().getBlock({ x, y, z })?.typeId ?? "unloaded"); if (!NATURAL.test(id)) (odd[id] ??= { count: 0, first: [x, y, z] }).count++; } } if (x % 2) await wait(1); }
      const animals = {}; for (const e of dim().getEntities({ location: { x: min[0], y: min[1], z: min[2] }, volume: { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] } })) animals[short(e.typeId)] = (animals[short(e.typeId)] ?? 0) + 1;
      say("scan", { checked: n, built: odd, animals });
    });
  },
  async place({ boxes, areas }) {
    for (const b of new Set(boxes.map((q) => q[6]))) permutation(b); // a wrong name fails before anything is placed
    await site(areas, async () => { for (let i = 0; i < boxes.length; i++) { const [a, b, c, x, y, z, m] = boxes[i]; dim().fillBlocks(new BlockVolume({ x: a, y: b, z: c }, { x, y, z }), permutation(m)); if (i % 60 === 0) await wait(1); } await wait(60); await compare(boxes); });
  },
  async check({ boxes, areas }) { await site(areas, () => compare(boxes)); },
  // Every block that is not the designed one, by name: [x, y, z, block there]
  async diff({ boxes, areas }) { await site(areas, async () => { const rows = []; await compare(boxes, (q) => rows.push(q)); if (rows.length > 60000) throw new Error(`${rows.length} blocks differ: place the whole design instead`); for (let i = 0; i < rows.length; i += 100) { say("diff", rows.slice(i, i + 100)); if (i % 1000 === 0) await wait(1); } }); },
  // A true player: the game loads only the land around it, as for anyone else
  async act({ at }) {
    const spot = { x: at[0], y: at[1], z: at[2] }; const player = await loaded("lab", [spot.x - 8, spot.z - 8, spot.x + 8, spot.z + 8].map(Math.floor), async () => { const p = spawnSimulatedPlayer({ dimension: dim(), ...spot }, "Tester", GameMode.Creative); await wait(40); return p; });
    let failed = 0; const check = (what, ok, detail) => { if (!ok) failed++; say("check", { what, ok: !!ok, detail }); };
    await act({ player, world, system, dim: dim(), wait, check, log: (m) => say("log", m) }); say("act", { failed });
  },
};
// Column by column of 16 x 16, so that a large design fits in memory
async function compare(boxes, each) {
  const wrong = {}, columns = new Map(); let bad = 0, n = 0;
  for (const q of boxes) for (let x = q[0] >> 4; x <= q[3] >> 4; x++) for (let z = q[2] >> 4; z <= q[5] >> 4; z++) { const k = `${x},${z}`; if (!columns.has(k)) columns.set(k, []); columns.get(k).push(q); }
  for (const [column, list] of columns) {
    const [i, j] = column.split(",").map((v) => v * 16), want = new Map();
    for (const [a, b, c, x2, y2, z2, m] of list) for (let y = b; y <= y2; y++) for (let z = Math.max(c, j); z <= Math.min(z2, j + 15); z++) for (let x = Math.max(a, i); x <= Math.min(x2, i + 15); x++) want.set(((y + 64) * 16 + z - j) * 16 + x - i, m);
    for (const [k, m] of want) {
      const x = i + (k % 16), z = j + ((k >> 4) % 16), y = (k >> 8) - 64, b = dim().getBlock({ x, y, z }), [id, st] = m.split("|"), has = b && short(b.typeId); let ok = has === id;
      if (ok && st) { const s = b.permutation.getAllStates(); ok = st.split(",").every((q) => { const e = q.indexOf("="); return String(s[q.slice(0, e)]) === q.slice(e + 1); }); }
      if (!ok) { bad++; if (has !== id) each?.([x, y, z, has ?? "unloaded"]); (wrong[`${id} -> ${has ?? "unloaded"}`] ??= { count: 0, first: [x, y, z] }).count++; }
      if (++n % 4000 === 0) await wait(1);
    }
  }
  say("compare", { checked: n, different: bad, wrong });
}
world.afterEvents.worldLoad.subscribe(() => { if (JOB) system.runTimeout(async () => { try { await jobs[JOB.name](JOB); say("done"); } catch (e) { say("error", `${e}\n${e.stack ?? ""}`); } }, 40); });
