// The Great Pyramid of Giza at full size, as it stands today: without its white casing and its top nine metres.
// x and z count from the middle, north is -z. Heights f count from the sand: f 0 is the ground, people stand on it at f 1.
// The passages follow the real survey (entrance 17 m up, slopes of 1 in 2), but are wide enough to walk and lie side by side.
import { readFileSync } from "node:fs";
import { GROUND as G, ORIGIN as O, HALF, ROOMS } from "../pack/scripts/pyramid.js";
import { COFFINS } from "../pack/scripts/mummies.js";
import { gridBoxes } from "./colosseum.mjs";

const EDGE = 22, PAD = HALF + 14, NORTH = -150, X0 = -PAD - EDGE, Z0 = NORTH - EDGE, W = 2 * (PAD + EDGE) + 1, D = PAD + EDGE - Z0 + 1, LOW = -36, HIGH = 150, H = HIGH - LOW + 1;
const STONE = "sandstone", SMOOTH = "smooth_sandstone", CUT = "cut_sandstone", GRANITE = "polished_granite", STEP = "sandstone_slab|minecraft:vertical_half=bottom", HANG = "lantern|hanging=true", STAND = "lantern|hanging=false";
const RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (d) => `sandstone_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`;
export const COURSES = 138, half = (k) => HALF - Math.floor(k * 0.786); // course k lies at f k + 1; the faces rise at 51.8 degrees
const chance = (...v) => { let h = 2166136261; for (const q of v) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
// Level ground around the pyramid and in front of the entrance: how far outside it a column lies
const outside = (x, z) => Math.min(Math.hypot(Math.max(Math.abs(x) - PAD, 0), Math.max(Math.abs(z) - PAD, 0)), 1.5 * Math.hypot(Math.max(Math.abs(x - 11) - 16, 0), Math.max(NORTH - z, z + PAD, 0))); // steeper: a ruined portal stands close

// Where people walk. Slopes: feet height at each z, in halves
const between = (a, b) => (z) => a[1] + ((z - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
export { ROOMS };
const SLOPES = [
  [10, 12, -102, -78, between([-102, 18], [-78, 6]), 5], [10, 12, -77, -74, () => 6, 4], [10, 12, -73, -4, between([-74, 6], [-4, -29]), 5], [10, 12, -3, 2, () => -29, 4], // descending
  [6, 9, -78, -74, () => 6, 4], [6, 8, -73, -42, between([-74, 6], [-42, 22]), 5], // ascending
  [6, 8, -41, -38, () => 22, 6], [2, 5, -41, -38, () => 22, 4], [1, 3, -41, -4, () => 22, 4], // to the Queen's Chamber
  [6, 8, 7, 11, () => 44, 4], // antechamber
];
const GALLERY = { z1: -37, z2: 6, top: between([-38, 22], [6, 44]) };

// The way up the outside: north face going west, west face going south, south face going east. [x, z, course, direction] of its outer cells
export const climb = () => {
  const legs = [[(a, h) => [a, -h], -1, "w"], [(a, h) => [-h, a], 1, "s"], [(a, h) => [a, h], 1, "e"]], steps = [], corners = []; let leg = 0, a = 1;
  for (let k = 0; k < COURSES; k++) {
    const [at, dir, d] = legs[leg], h = half(k); a += dir; steps.push([at(a, h), at(a, h - 1), k, d]);
    if (leg < 2 && a * dir >= h - 3) { corners.push([-1, leg ? 1 : -1, k]); leg++; a = 2 - h; }
  }
  return { steps, corners };
};

// The closed coffins on their own, so that they can be placed in a pyramid that already stands
export function coffins() {
  const boxes = []; for (const c of COFFINS) { const f = ROOMS[c.room][2], add = (x1, f1, z1, x2, f2, z2, b) => boxes.push([O.x + x1, G + f1, O.z + z1, O.x + x2, G + f2, O.z + z2, b]);
    add(c.x - 1, f, c.z, c.x + 1, f, c.z + 3, c.rim); add(c.x, f, c.z + 1, c.x, f, c.z + 2, "air"); add(c.x - 1, f + 1, c.z, c.x + 1, f + 1, c.z + 3, `${c.lid}|minecraft:vertical_half=bottom`); }
  const on = (i) => boxes.map((b) => b[i]); return { boxes, bounds: { min: [0, 1, 2].map((i) => Math.min(...on(i))), max: [3, 4, 5].map((i) => Math.max(...on(i))) } };
}

export function pyramid() {
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), i3 = (x, f, z) => ((f - LOW) * D + z - Z0) * W + x - X0, inside = (x, f, z) => x >= X0 && x < X0 + W && z >= Z0 && z < Z0 + D && f >= LOW && f <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, f, z, b) => { if (!inside(x, f, z)) throw new Error(`outside the site: ${x} ${f} ${z}`); grid[i3(x, f, z)] = id(b); };
  const get = (x, f, z) => (inside(x, f, z) ? names[grid[i3(x, f, z)]] : ""), air = (x, f, z) => get(x, f, z) === "air";
  const box = (x1, f1, z1, x2, f2, z2, b) => { for (let f = f1; f <= f2; f++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, f, z, b); };

  /* ---- Land: level around the pyramid, graded into the dunes. Sand always lies on sandstone, or it would fall ---- */
  const ground = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("pyramid.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => ground.set(`${x1 + i - O.x},${z - O.z}`, +v.replace("~", "") - G));
  for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X0 + W; x++) {
    const n = ground.get(`${x},${z}`), m = outside(x, z); if (n === undefined) throw new Error(`no survey at ${x} ${z}`); if (m > EDGE) continue;
    const s = m / (EDGE + 1), t = Math.round(Math.max(n, -12) * s * s * (3 - 2 * s)), base = Math.max(LOW, Math.min(n - 2, t - 3));
    box(x, base, z, x, t - 1, z, STONE); put(x, t, z, "sand"); box(x, t + 1, z, x, Math.min(HIGH, Math.max(t + 5, n + 6)), z, "air");
  }

  /* ---- The courses: patches of different stone, worn edges and rubble ---- */
  box(-HALF, 1, -HALF, HALF, HIGH, HALF, "air");
  for (let k = 0; k < COURSES; k++) { const h = half(k), f = k + 1; box(-h, f, -h, h, f, h, STONE);
    for (let a = -h; a <= h; a++) [[a, -h], [h, a], [a, h], [-h, a]].forEach(([x, z], side) => {
      const p = chance(side, Math.floor((a + 200) / 14), Math.floor(k / 3)), q = chance(x, k, z); if (Math.abs(a) < h) put(x, f, z, p < 0.6 ? STONE : p < 0.85 ? SMOOTH : CUT);
      if (k && q < 0.05) put(x, f, z, "air"); else if (q > 0.97 && k < COURSES - 1 && half(k + 1) < h && Math.abs(a) < h) put(x, f + 1, z, STEP);
    });
  }
  box(-half(COURSES - 1), COURSES, -half(COURSES - 1), half(COURSES - 1), COURSES, half(COURSES - 1), SMOOTH);
  box(0, COURSES + 1, 0, 0, 147, 0, "iron_bars"); // the mast that marks where the point used to be

  /* ---- The way up ---- */
  { const { steps, corners } = climb(), clear = (x, f, z) => { for (let q = f; q < f + 4; q++) if (q <= COURSES) put(x, q, z, "air"); };
    for (const [a, b, k] of steps) for (const [x, z] of [a, b]) clear(x, k + 2, z);
    for (const [i, j, k] of corners) for (let u = half(k) - 3; u <= half(k); u++) for (let v = half(k) - 3; v <= half(k); v++) { put(i * u, k + 1, j * v, SMOOTH); clear(i * u, k + 2, j * v); }
    for (const [a, b, k, d] of steps) for (const [x, z] of [a, b]) { put(x, k + 1, z, stair(d)); if (get(x, k, z) === "air" || /slab/.test(get(x, k, z))) put(x, k, z, STONE); } }

  /* ---- Inside: line every passage first, then hollow them out ---- */
  const solid = (b) => b && !/^(air|lantern)/.test(b), hollow = [];
  const slope = (x1, x2, z1, z2, top, high) => { for (let z = z1; z <= z2; z++) hollow.push([x1, x2, z, z, top(z), high]); };
  for (const q of SLOPES) slope(...q); for (const [x1, x2, f, z1, z2] of Object.values(ROOMS)) hollow.push([x1, x2, z1, z2, f, f === 44 ? 6 : f === 22 ? 6 : 5]);
  for (const [x1, x2, z1, z2, t, high] of hollow) for (let x = x1 - 1; x <= x2 + 1; x++) for (let z = z1 - 1; z <= z2 + 1; z++) for (let f = Math.floor(t) - 1; f <= Math.floor(t) + high + 1; f++) if (z > -102 && (f < 1 || solid(get(x, f, z)))) put(x, f, z, t === 44 ? GRANITE : STONE);
  for (const [x1, x2, z1, z2, t, high] of hollow) { const f = Math.floor(t); box(x1, f, z1, x2, f + high - 1, z2, "air"); }
  { const { z1, z2, top } = GALLERY; for (let z = z1; z <= z2; z++) { const f = Math.floor(top(z)); box(5, f, z, 9, f + 5, z, "air"); box(6, f + 6, z, 8, f + 7, z, "air"); box(7, f + 8, z, 7, f + 8, z, "air"); for (const x of [5, 9]) put(x, f, z, SMOOTH); } }
  for (const [x1, x2, z1, z2, t] of [...hollow, ...Array.from({ length: GALLERY.z2 - GALLERY.z1 + 1 }, (_, i) => [6, 8, GALLERY.z1 + i, GALLERY.z1 + i, GALLERY.top(GALLERY.z1 + i)])]) if (t % 1) box(x1, Math.floor(t), z1, x2, Math.floor(t), z2, STEP);
  // The Queen's Chamber has a pointed roof and a niche. The coffins hold the mummies of ../pack/scripts/mummies.js
  { const [x1, x2, f, z1, z2] = ROOMS.queen; for (let x = x1; x <= x2; x++) { put(x, f + 5, z1, STONE); put(x, f + 5, z2, STONE); put(x, f + 6, -1, "air"); put(x, f + 6, 0, "air"); } box(x2 + 1, f, -1, x2 + 1, f + 3, 0, "air"); }
  for (const [x1, y1, z1, x2, y2, z2, b] of coffins().boxes) box(x1 - O.x, y1 - G, z1 - O.z, x2 - O.x, y2 - G, z2 - O.z, b);
  /* ---- The entrance: steps up the north face, great gabled stones above it, and a lit path ---- */
  box(9, 1, -104, 13, 17, -102, STONE); box(10, 18, -104, 12, 22, -102, "air");
  for (const x of [9, 13]) box(x, 18, -102, x, 21, -99, CUT); box(9, 22, -101, 13, 22, -99, CUT); for (let k = 0; k < 3; k++) { box(9 + k, 23 + k, -100, 13 - k, 23 + k, -98, SMOOTH); }
  for (let k = 0; k < 17; k++) { const z = -105 - k, f = 17 - k; for (let x = 8; x <= 14; x++) { if (f > 1) box(x, 1, z, x, f - 1, z, STONE); if (x > 8 && x < 14) { put(x, f, z, stair("s")); box(x, f + 1, z, x, f + 5, z, "air"); } else { put(x, f, z, STONE); put(x, f + 1, z, STEP); } } }
  for (const x of [8, 14]) box(x, 1, -104, x, 18, -102, STONE);
  box(9, 0, NORTH, 13, 0, -122, SMOOTH); for (let z = NORTH + 3; z <= -123; z += 8) for (const x of [7, 15]) { box(x, 1, z, x, 2, z, "sandstone_wall"); put(x, 3, z, STAND); }

  /* ---- Lanterns, once everything they hang from is there ---- */
  const lamp = (x, z, from) => { let f = Math.floor(from); while (air(x, f + 1, z)) f++; put(x, f, z, HANG); };
  for (const [x1, x2, z1, z2, top] of SLOPES) for (let z = z1 + 1; z <= z2; z += 7) lamp((x1 + x2) >> 1, z, top(z) + 1);
  for (let z = GALLERY.z1 + 2; z < GALLERY.z2; z += 5) for (const x of [5, 9]) put(x, Math.floor(GALLERY.top(z)) + 1, z, STAND);
  for (const [x, z, f] of [[0, 6, -28], [7, 6, -28], [-1, -1, 23], [6, 15, 45], [-1, 14, 45]]) lamp(x, z, f);

  // Below ground the walls must stand before the passages are hollowed out, or sand and water from natural caves run in
  const from = [O.x + X0, G + LOW, O.z + Z0], first = grid.slice(), last = new Uint8Array(grid.length);
  for (const [x1, x2, z1, z2, t, high] of hollow) { const f = Math.floor(t); if (f < 2) for (let q = f; q < f + high; q++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const i = i3(x, q, z); last[i] = grid[i]; first[i] = id(STONE); } }
  const placed = gridBoxes(first, names, [W, H, D], from), boxes = [];
  const digs = placed.boxes.filter((b) => b[6] === "air").sort((a, b) => b[4] - a[4]); placed.boxes = [...digs, ...placed.boxes.filter((b) => b[6] !== "air")]; // dunes from the top down, or the sand above falls in
  placed.boxes.push(...gridBoxes(last, names, [W, H, D], from).boxes);
  // One fill command changes 32,768 blocks at most
  for (const [a, b, c, x, y, z, m] of placed.boxes) { const deep = Math.floor(32768 / ((x - a + 1) * (y - b + 1))); for (let q = c; q <= z; q += deep) boxes.push([a, b, q, x, y, Math.min(z, q + deep - 1), m]); }
  const cells = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x - O.x, y - G, z - O.z) || undefined; } };
  return { name: "Great Pyramid of Giza", view: [O.x + 11.5, G + 1, O.z - 146.5], look: [O.x, G + 50, O.z], cells, get, grid, names, size: [W, H, D], from, boxes, bounds: placed.bounds };
}
