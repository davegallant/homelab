// Prints pack/scripts/krugerdata.js: the drive's heights and where each animal can stand.   node kruger-data.mjs > ../pack/scripts/krugerdata.js
import { kruger, DRIVE, SITE, CAMP } from "./kruger.mjs";
import { HERDS } from "../pack/scripts/kruger.js";
import { hash } from "./grid.mjs";
export function data() {
  const { land, wet, used, get, grown, bough } = kruger(), out = {}, open = (b) => !b || /^air$|dry_grass|carpet/.test(b), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const h of HERDS) { if (["bough", "perch", "sky"].includes(h.place)) continue; const all = []; for (let x = Math.max(SITE.x1 + 2, h.at[0] - h.r); x <= Math.min(SITE.x2 - 2, h.at[0] + h.r); x++) for (let z = h.at[1] - h.r; z <= h.at[1] + h.r; z++) {
      if (Math.hypot(x - h.at[0], z - h.at[1]) > h.r) continue; const y = land(x, z), flat = dirs.every(([a, b]) => Math.abs(land(x + a, z + b) - y) <= 1), inCamp = x > CAMP.x1 && x < CAMP.x2 && z > CAMP.z1 && z < CAMP.z2;
      const ok = h.place === "water" ? wet(x, z) === 1 && y >= 59 && y <= 60 && dirs.every(([a, b]) => wet(x + 2 * a, z + 2 * b)) && !/stone|andesite|concrete|deepslate/.test(get(x, 61, z)) : h.place === "shore" ? !wet(x, z) && y === 62 && !used(x, z) : h.place === "camp" ? inCamp && open(get(x, y + 1, z)) && open(get(x, y + 2, z)) && !used(x, z) : !wet(x, z) && y >= 62 && flat && !used(x, z);
      if (ok && (h.place === "water" || [1, 2, 3].every((k) => open(get(x, y + k, z))))) all.push([hash(x, z, 77), x, y + 1, z]); }
    all.sort((a, b) => a[0] - b[0]); const got = []; for (const gap of [4, 2.5, 1.5]) for (const [, x, y, z] of all) if (got.length < h.forms.length && !got.some((q) => Math.hypot(q[0] - x, q[2] - z) < gap)) got.push([x, y, z]); if (got.length < h.forms.length) throw new Error(`${h.id}: only ${got.length} places, ${all.length} candidates`); out[h.id] = got; }
  const dead = grown.filter(([k]) => k === "dead").sort((a, b) => Math.hypot(a[1] - 645, a[2] - 924) - Math.hypot(b[1] - 645, b[2] - 924))[0], y = land(dead[1], dead[2]) + 7;
  return { DRIVE, SPOTS: out, PERCH: [dead[1], y + 1, dead[2]], BOUGH: bough };
}
if (process.argv[1]?.endsWith("kruger-data.mjs")) { const d = data(); console.log(`// The game drive's way with the road's height, and where each animal can stand. Printed by worldgen/kruger-data.mjs, whose test keeps it in step\n${Object.entries(d).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join("\n")}`); }
