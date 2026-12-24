// Footpaths that join every landmark, over the ground as surveyed in paths-ground.json. paths.json holds their corners, found by a
// search for the gentlest way: along the slopes, over water only where it must, and never through what is built. Placed as path-<name>.
import { readFileSync } from "node:fs";
import { Cells, boxes, bounds } from "./landmarks.mjs";
import { road, ground } from "./roads.mjs";
export const PLAN = JSON.parse(readFileSync(new URL("paths.json", import.meta.url), "utf8"));
const WIDE = 3, HEAD = 14; // HEAD: trees over the path go up to here
// Boulders, moss, village streets and badlands are nature's, whatever the survey calls them
export const kept = (built) => !!built && !/^(mossy_)?cobblestone$|moss_block|grass_path|terracotta|hardened_clay/.test(built);
export function path(name) {
  const c = new Cells(), { corners, from, to, climb } = PLAN[name], { pts, h } = road(c, { corners, from, to, climb, wide: WIDE, style: "stone", kerb: 1 });
  // No tunnels, and no floating trees
  pts.forEach(([x, z], i) => { for (let a = Math.round(x) - 1; a <= Math.round(x) + 1; a++) for (let b = Math.round(z) - 1; b <= Math.round(z) + 1; b++) { const g = ground(a, b), y = Math.floor(h[i]) + 8; if (g && !g.built) for (let q = y; q <= Math.max(Math.floor(h[i]) + HEAD, g.y + 8); q++) if (!c.has(`${a},${q},${b}`)) c.put(a, q, b, "air"); } });
  for (const k of [...c.keys()]) { const [x, , z] = k.split(","); if (kept(ground(+x, +z)?.built)) c.delete(k); } // what is built stays as it is, down to the last lantern
  return { cells: c, pts, h };
}
// Only the land the path runs over is loaded: ticking areas of 10 by 10 chunks at most
function land(c) { const t = new Map(); for (const k of c.keys()) { const [x, , z] = k.split(",").map(Number), id = `${Math.floor(x / 160)},${Math.floor(z / 160)}`, q = t.get(id); if (!q) t.set(id, [x, z, x, z]); else { q[0] = Math.min(q[0], x); q[1] = Math.min(q[1], z); q[2] = Math.max(q[2], x); q[3] = Math.max(q[3], z); } } return [...t.values()]; }
export const PATHS = Object.fromEntries(Object.keys(PLAN).map((n) => [`path-${n}`, () => { const { cells } = path(n); return { boxes: boxes(cells), bounds: bounds(cells), areas: land(cells) }; }]));
