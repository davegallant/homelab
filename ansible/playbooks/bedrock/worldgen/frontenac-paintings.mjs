// Paintings for Château Frontenac, hung with the picture files that paintings.mjs made for the palace.
//   node frontenac-paintings.mjs   prints the console commands; run them once, each run hangs another copy
import { readdirSync } from "node:fs";
import { frontenac, FLOORS, hall, level } from "./frontenac.mjs";
import { commands } from "./paintings.mjs";
import { GROUND as G, ORIGIN as O } from "../pack/scripts/frontenac.js";

const SIZES = { sunflowers: [3, 3], bouquet: [3, 3], tides: [3, 3], cavebird: [3, 3], cotan: [3, 3], fern: [3, 3], owlemons: [3, 3], passage: [4, 2], finding: [4, 2], lowmist: [4, 2], changing: [4, 2], fighters: [4, 2], baroque: [2, 2], stage: [2, 2], humble: [2, 2], match: [2, 2], bust: [2, 2], void: [2, 2], water: [2, 2], earth: [2, 2], wind: [2, 2] };
const STEP = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };
const MADE = readdirSync(new URL("../pack/structures/pimp/", import.meta.url)).map((n) => n.match(/^art_(\w+)_([nsew])\.mcstructure$/)).filter(Boolean).map(([, motif, face]) => ({ motif, face }));

export function paintings({ get } = frontenac()) {
  const out = [], used = new Set(), turn = {}, solid = (b) => /terracotta|brick_block|stone_bricks|smooth_stone$|dark_oak_planks/.test(b ?? "");
  for (const F of FLOORS.slice(0, -1)) for (const face of Object.keys(STEP)) { const [dx, dz] = STEP[face], flat = dz !== 0;
    for (let line = -52; line <= 113; line++) for (let u = -52; u <= 113; u++) for (const [w, h] of F ? [[2, 2], [4, 2]] : [[3, 3], [4, 2], [2, 2]]) {
      const cell = (a) => (flat ? [a, line] : [line, a]), f = F + (h === 3 ? 2 : F ? 2 : 3); let ok = true;
      for (let a = u - 1; ok && a <= u + w; a++) { const [x, z] = cell(a); if (!hall(x, z) || !hall(x + dx, z + dz) || level(x + dx, z + dz) <= F || (F && F < 54 && !/(red|yellow)_carpet/.test(get(x + dx, F + 1, z + dz)))) ok = false; for (let q = f; ok && q < f + h; q++) if (!solid(get(x, q, z)) || get(x + dx, q, z + dz) !== "air" || used.has(`${face},${x},${q},${z}`)) ok = false; }
      if (!ok) continue; const kinds = MADE.filter((m) => m.face === face && SIZES[m.motif]?.[0] === w && SIZES[m.motif]?.[1] === h); if (!kinds.length) continue;
      const k = `${face}${w}${h}`, { motif } = kinds[(turn[k] = (turn[k] ?? -1) + 1) % kinds.length]; for (let a = u - 1; a <= u + w + 12; a++) { const [x, z] = cell(a); for (let q = f - 1; q <= f + h; q++) used.add(`${face},${x},${q},${z}`); }
      const [x, z] = cell(u); out.push({ motif, w, h, face, x: O.x + x, y: G + f, z: O.z + z }); break; } }
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) console.log(commands(paintings()).join("\n"));
