// Digging and checks shared by the bunker and the stations, on cells: "x,y,z" -> block. Undefined is unknown rock, cave or lake.
import { Cells, boxes } from "./landmarks.mjs";
export const at = (c, x, y, z) => c.get(`${x},${y},${z}`);
const OPEN = /^(air|water|(golden_)?rail|stone_button|wall_sign|standing_sign|lantern|.*carpet|bed|chest|ladder|wheat|carrots|potatoes|flower_pot|.*fence|.*_wall$|.*_stairs|.*_slab|.*torch|bookshelf_none)/;
const LAMP = /^(sea_lantern|lantern|glowstone|shroomlight)/, FREE = /^(air|(golden_)?rail|stone_button|wall_sign|.*carpet)/;
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], split = (k) => k.split(",").map(Number);
export const free = (b) => b !== undefined && FREE.test(b);
const firm = (b) => b !== undefined && !OPEN.test(b);
export const open = (b) => OPEN.test(b);
// Where the outside could leak in: open cells with a side that the design does not cover. outside(x, y, z) marks doors.
export function sealed(cells, outside = () => false) {
  const bad = [];
  for (const [k, b] of cells) { if (!OPEN.test(b)) continue; const [x, y, z] = split(k); for (const [i, j, l] of SIDES) if (at(cells, x + i, y + j, z + l) === undefined && !outside(x + i, y + j, z + l)) bad.push(`${k} ${b}`); }
  return bad;
}
// Places to stand with less light than 8
export function dark(cells) {
  const light = new Map(), rings = Array.from({ length: 16 }, () => []);
  for (const [k, b] of cells) if (LAMP.test(b)) { light.set(k, 15); rings[15].push(k); }
  for (let v = 15; v > 1; v--) for (const k of rings[v]) { if (light.get(k) !== v) continue; const [x, y, z] = split(k); for (const [i, j, l] of SIDES) { const n = `${x + i},${y + j},${z + l}`, b = cells.get(n); if (b && OPEN.test(b) && (light.get(n) ?? 0) < v - 1) { light.set(n, v - 1); rings[v - 1].push(n); } } }
  return [...cells].filter(([k, b]) => { if (b !== "air") return false; const [x, y, z] = split(k); return firm(at(cells, x, y - 1, z)) && free(at(cells, x, y + 1, z)) && (light.get(k) ?? 0) < 8; }).map(([k]) => `${k} light ${light.get(k) ?? 0}`);
}
// Every place feet can get to from start, stepping up or down one block at a time
export function walk(cells, start) {
  const stand = (x, y, z) => free(at(cells, x, y, z)) && free(at(cells, x, y + 1, z)) && (firm(at(cells, x, y - 1, z)) || /_stairs|_slab/.test(at(cells, x, y - 1, z) ?? "")), seen = new Set([start.join()]), q = [start];
  while (q.length) { const [x, y, z] = q.pop(); for (const [i, l] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const d of [0, 1, -1]) { const n = [x + i, y + d, z + l], k = n.join(); if (!seen.has(k) && stand(...n)) { seen.add(k); q.push(n); } } }
  return seen;
}
// Rock left round everything that is open: every neighbour of an open cell that is not open itself
export function shell(c, open, material) { for (const [x, y, z] of open.values()) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const k = `${x + i},${y + j},${z + l}`; if (!open.has(k)) c.set(k, material(x + i, y + j, z + l)); } for (const k of open.keys()) c.set(k, "air"); }
export function hollow(open, x1, y1, z1, x2, y2, z2) { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) for (let y = y1; y <= y2; y++) for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) open.set(`${x},${y},${z}`, [x, y, z]); }
// Boxes that never let water or gravel in: everything goes in solid first, then the open cells are dug out of it.
export function dig(cells) {
  const FILL = "polished_deepslate", solid = new Cells(), rest = new Cells(); for (const [k, b] of cells) { const late = open(b) || /^farmland/.test(b); solid.set(k, late ? FILL : b); if (late) rest.set(k, b); }
  const kind = (q) => (q[6] === "water" ? 2 : /^farmland/.test(q[6]) ? 3 : /^(wheat|carrots)/.test(q[6]) ? 4 : /^(bed|wall_sign|standing_sign|(golden_)?rail|.*carpet|.*button)/.test(q[6]) ? 1 : 0), dug = boxes(rest);
  return [...boxes(solid), ...[0, 1, 2, 3, 4].flatMap((n) => dug.filter((q) => kind(q) === n))]; // signs before the water they hold, water before the soil it keeps moist
}
