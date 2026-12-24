// Machu Picchu on a mountain plateau north-east of the castle, at about two fifths of its real size: the farming terraces and the
// guardhouse in the south, the city on both sides of its green plaza, and Huayna Picchu behind it with a trail to the top.
// World coordinates throughout; north is -z, as on a real map. A column's height is the block people stand on.
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const SITE = { x1: 482, z1: -968, x2: 668, z2: -664 }, LOW = 60, HIGH = 226;
export const PEAK = { x: 572, z: -916, top: 214 }, SMALL = { x: 529, z: -905, top: 152 }, GUARD = { x: 528, z: -706, top: 143 }, SUNDIAL = { x: 539, z: -819, top: 142 };
export const WEST = 130, PLAZA = 125, EAST = 128; // the city's three levels
export const HUT = { x: 557, z: -688, y: 131 }; // the storehouse over the way to the station
const W = SITE.x2 - SITE.x1 + 1, D = SITE.z2 - SITE.z1 + 1, H = HIGH - LOW + 1;
const WALL = "cobblestone", MOSS = "mossy_cobblestone", FINE = "polished_andesite", BRICK = "stone_bricks", ROCK = "stone", GRASS = "grass_block", PATH = "andesite", THATCH = "hay_block|pillar_axis=y", LAMP = "lantern|hanging=false";
const hash = (x, z, n = 0) => { let h = 2166136261; for (const q of [x, z, n]) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
// Smooth noise from 0 to 1: patches about size blocks wide, so that neighbouring blocks agree and the fills stay few
const noise = (x, z, size, n = 0) => { const a = x / size, b = z / size, i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j), m = (p, q, t) => p + (q - p) * t; return m(m(hash(i, j, n), hash(i + 1, j, n), u), m(hash(i, j + 1, n), hash(i + 1, j + 1, n), u), v); };
const within = (x, z, [x1, z1, x2, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2;

/* ---- Heights ---- */
const sugarloaf = ({ x: px, z: pz, top }, foot, r0) => (x, z) => { const t = Math.atan2(x - px, z - pz), r = Math.hypot(x - px, z - pz) * (1 + 0.09 * Math.sin(3 * t + 1) + 0.05 * Math.sin(7 * t)) + (noise(x, z, 7, 1) - 0.5) * 5; return r >= r0 ? -1e9 : foot + (top - foot) * (1 - (Math.max(0, r - 3) / (r0 - 3)) ** 1.5); };
const FOOT = 112, WIDE = 47, huayna = sugarloaf(PEAK, FOOT, WIDE), huchuy = sugarloaf(SMALL, 104, 28);
const knoll = ({ x: px, z: pz, top }, flat, fall) => (x, z) => top - Math.max(0, Math.hypot(x - px, z - pz) - flat) * fall;
const guard = knoll(GUARD, 8, 0.75), dial = knoll(SUNDIAL, 4, 1);
const CITY = [524, -840, 620, -738];
const level = (x) => (x <= 560 ? WEST : x <= 563 ? 127 : x <= 591 ? PLAZA : EAST);

/* ---- Trails: half a block up a step. [x, z, height] points; between them the height changes evenly ---- */
const climb = () => { // round and up Huayna Picchu, from the saddle on the city's side
  const out = []; let h = 121, t = 0.15; while (h < PEAK.top - 1) { const r = (3 + (WIDE - 3) * Math.max(0, 1 - (h - FOOT) / (PEAK.top - FOOT)) ** (1 / 1.5)) * 0.93; out.push([PEAK.x + Math.sin(t) * r, PEAK.z + Math.cos(t) * r, h]); h += 0.62; t += 1.6 / Math.max(3.2, r); } out.push([PEAK.x, PEAK.z, PEAK.top]); return out; };
export const TRAILS = [
  [[528, -712, 143], [530, -718, 143], [548, -742, 130], [552, -746, 130]], // guardhouse to the city
  [[534, -704, 143], [545, -693, 135], [553, -688, 131]], // and to the storehouse
  [[557, -693, 131], [557, -741, 130]], // from there straight to the city gate
  ...[-760, -806].flatMap((z) => [[[557, z, WEST], [558, z, WEST], [569, z, PLAZA], [572, z, PLAZA]], [[584, z, PLAZA], [586, z, PLAZA], [593, z, EAST], [595, z, EAST]]]), // down to the plaza, up to the houses
  [[546, -801, WEST], [545, -804, WEST], [541, -826, 141], [539, -823, 142]], // the sundial
  [[578, -838, PLAZA], [578, -842, 125], [574, -866, 121], ...climb()],
];

// Houses: [x1, z1, x2, z2, side of the door, roof]. Without a roof only the gables still stand
const HOUSES = [
  [528, -757, 535, -751, "e", true], [528, -748, 535, -742, "e", false], [539, -757, 546, -752, "s", true], // the royal palace round its yard
  [527, -780, 535, -774, "e", false], [527, -790, 535, -784, "e", true], [541, -779, 549, -773, "n", false], // by the sacred plaza; the priest's house
  ...Array.from({ length: 8 }, (_, i) => -838 + i * 12).filter((z) => ![-802, -766].includes(z)).flatMap((z, i) => [[595, z, 603, z + 6, i % 2 ? "s" : "n", i % 3 !== 1], [609, z, 617, z + 6, i % 2 ? "s" : "n", i % 3 === 1]]),
  [522, -711, 530, -706, "n", true], [553, -692, 561, -684, "n", true], // guardhouse; storehouse with the way down
  [566, -850, 571, -845, "e", true], [586, -850, 591, -845, "w", true], // by the sacred rock
];
export const DOORS = HOUSES.map(([x1, z1, x2, z2, d]) => { const mx = (x1 + x2) >> 1, mz = (z1 + z2) >> 1; return { n: [mx, z1], s: [mx, z2], w: [x1, mz], e: [x2, mz] }[d]; });

let made;
export function machupicchu() {
  if (made) return made;
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("machupicchu.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i},${z}`, parseInt(v.replace("~", ""))));
  const ground = (x, z) => land.get(`${x},${z}`), smooth = new Map(); // the ground without its bumps, for terraces that follow the slope
  const soft = (x, z) => { const k = `${x},${z}`; if (!smooth.has(k)) { let s = 0, n = 0; for (let j = -6; j <= 6; j += 2) for (let i = -6; i <= 6; i += 2) { const g = ground(x + i, z + j); if (g !== undefined) { s += g; n++; } } smooth.set(k, s / n); } return smooth.get(k); };
  const step = (h, by, from = PLAZA) => from + Math.round((h - from) / by) * by, idx = (x, z) => (z - SITE.z1) * W + x - SITE.x1;
  const top = new Float32Array(W * D), kind = new Uint8Array(W * D); // kind: 0 untouched, 1 terrace or lawn, 2 mountain, 3 trail
  const each = (f) => { for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) f(x, z, idx(x, z)); };
  each((x, z, i) => {
    const g = ground(x, z); let h = g, k = 0;
    if (within(x, z, CITY)) { h = level(x); k = 1; const s = step(dial(x, z), 3, WEST); if (s > h && x < 561) h = s; }
    else if (within(x, z, [566, -852, 591, -841])) { h = PLAZA; k = 1; } // the lawn of the sacred rock
    else {
      if (x > 592 && x < 662 && z > -858 && z < -690 && soft(x, z) > 72) { h = Math.min(EAST, step(soft(x, z), 4)); k = 1; } // the eastern slope
      else if (z >= -737 && z < -690 && x > 500 && x <= 592) { h = step(soft(x, z), 3); k = 1; } // fields between the city and the guardhouse
      const s = step(guard(x, z), 3); if (s > h || (k && s > 125)) { h = Math.max(h, s); k = 1; }
      if (within(x, z, [551, -694, 563, -682])) { h = HUT.y; k = 1; }
      const m = Math.max(huayna(x, z), huchuy(x, z)); if (m > h) { h = Math.round(m); k = 2; }
    }
    top[i] = h; kind[i] = k;
  });
  // Trails cut into whatever is there, three wide. Later points win, so that a path always continues
  const trail = new Map();
  for (const points of TRAILS) for (let i = 1; i < points.length; i++) { const [a, b, h1] = points[i - 1], [c, d, h2] = points[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) * 3));
    for (let s = 0; s <= n; s++) { const x = a + ((c - a) * s) / n, z = b + ((d - b) * s) / n, h = Math.round((h1 + ((h2 - h1) * s) / n) * 2) / 2; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const p = Math.round(x) + k, q = Math.round(z) + j, key = `${p},${q}`, far = Math.hypot(p - x, q - z); if (far > 1.6) continue; const was = trail.get(key); if (!was || far < was[1]) trail.set(key, [h, far]); } } }
  for (const [k, [h]] of trail) { const [x, z] = k.split(",").map(Number), i = idx(x, z); top[i] = h; kind[i] = 3; }

  /* ---- Blocks ---- */
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), at = (x, y, z) => ((y - LOW) * D + z - SITE.z1) * W + x - SITE.x1, inside = (x, y, z) => x >= SITE.x1 && x <= SITE.x2 && z >= SITE.z1 && z <= SITE.z2 && y >= LOW && y <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, y, z, b) => { if (!inside(x, y, z)) throw new Error(`outside the site: ${x} ${y} ${z}`); grid[at(x, y, z)] = id(b); }, get = (x, y, z) => (inside(x, y, z) ? names[grid[at(x, y, z)]] : "");
  const box = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, y, z, b); };
  const h0 = (x, z) => (inside(x, LOW, z) ? Math.floor(top[idx(x, z)]) : ground(x, z)), wall = (x, y, z) => (noise(x + y, z - y, 5, 2) > 0.62 ? MOSS : WALL);
  each((x, z, i) => {
    const k = kind[i]; if (!k) return; const h = top[i], f = Math.floor(h), g = ground(x, z), low = Math.min(h0(x + 1, z), h0(x - 1, z), h0(x, z + 1), h0(x, z - 1), f), drop = f - low;
    if (f > g) box(x, Math.max(LOW, Math.min(g, low)), z, x, f, z, ROCK); else box(x, Math.min(f, Math.max(LOW, low)), z, x, f, z, ROCK);
    box(x, f + 1, z, x, Math.min(HIGH, Math.max(g + 24, f + 4)), z, "air"); // trees go too
    if (k === 1) { if (drop >= 2) for (let y = low; y <= f; y++) put(x, y, z, wall(x, y, z)); else { put(x, f - 1, z, "dirt"); put(x, f, z, GRASS); } }
    else if (k === 2) { const n = noise(x + f * 0.7, z, 6, 4), rock = n > 0.66 ? "andesite" : n < 0.27 ? "tuff" : ROCK, green = noise(x, z + f, 8, 5); for (let y = low; y <= f; y++) put(x, y, z, green > 0.68 && y > f - 3 ? "moss_block" : rock); if (drop <= 1 || (drop <= 3 && green > 0.5)) put(x, f, z, GRASS); }
    else { if (drop >= 1) for (let y = low; y < f; y++) put(x, y, z, wall(x, y, z)); put(x, f, z, PATH); if (h % 1) put(x, f + 1, z, "andesite_slab|minecraft:vertical_half=bottom"); }
  });
  const feet = (x, z) => h0(x, z) + 1;

  /* ---- Houses: rough walls, a door that narrows to the top, niches and steep gables ---- */
  for (const [n, [x1, z1, x2, z2, door, roof]] of HOUSES.entries()) {
    const y = h0(DOORS[n][0], DOORS[n][1]), long = x2 - x1 >= z2 - z1; box(x1, y, z1, x2, y, z2, "packed_mud"); box(x1, y + 1, z1, x2, y + 9, z2, "air");
    for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) if (x === x1 || x === x2 || z === z1 || z === z2) { put(x, y, z, WALL); for (let q = y + 1; q <= y + 3; q++) put(x, q, z, wall(x, q, z)); }
    const half = long ? (z2 - z1) / 2 : (x2 - x1) / 2, mid = long ? (z1 + z2) / 2 : (x1 + x2) / 2;
    for (let a = long ? z1 : x1; a <= (long ? z2 : x2); a++) { const up = Math.floor(half - Math.abs(a - mid)) + 1; for (const e of long ? [x1, x2] : [z1, z2]) for (let q = 1; q <= up - 1; q++) put(long ? e : a, y + 3 + q, long ? a : e, wall(e, y + 3 + q, a));
      if (roof) for (let e = long ? x1 : z1; e <= (long ? x2 : z2); e++) put(long ? e : a, y + 3 + up, long ? a : e, THATCH); }
    if (roof) for (const s of [-1, 1]) for (let e = long ? x1 : z1; e <= (long ? x2 : z2); e++) { const a = mid + s * (half + 1), [x, z] = long ? [e, a] : [a, e]; if (get(x, y + 3, z) === "air") put(x, y + 3, z, THATCH); } // eaves
    const [dx, dz] = DOORS[n], [ox, oz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[door]; box(dx, y + 1, dz, dx, y + 2, dz, "air"); put(dx, y + 3, dz, FINE); if (kind[idx(dx + ox, dz + oz)] === 1) put(dx + ox, y, dz + oz, PATH);
    for (const s of [-2, 2]) { const [x, z] = ox ? [dx, dz + s] : [dx + s, dz]; if (x > x1 && x < x2 ? true : z > z1 && z < z2) put(x, y + 2, z, "air"); } // windows
    put(x1 + 1, y + 1, z2 - 1, LAMP);
  }

  /* ---- Temples on the west side ---- */
  { const X = 550, Z = -757, y = WEST; for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { const r = Math.hypot(x, z); if (r > 6.4 || X + x > 556) continue; put(X + x, y, Z + z, FINE); if (r > 5.3 && !(z > 3 && x < -1)) box(X + x, y + 1, Z + z, X + x, y + 5, Z + z, FINE); } // Temple of the Sun: a round tower with two windows
    for (const [x, z] of [[-6, 0], [0, -6]]) if (get(X + x, y + 3, Z + z) === FINE) box(X + x, y + 3, Z + z, X + x, y + 4, Z + z, "air"); box(X - 1, y + 1, Z - 2, X + 1, y + 1, Z + 1, ROCK); put(X, y + 2, Z - 1, LAMP); }
  box(538, WEST, -793, 552, WEST, -782, "gravel"); box(538, WEST - 1, -793, 552, WEST - 1, -782, ROCK); // the sacred plaza
  box(539, WEST + 1, -800, 551, WEST + 5, -800, FINE); for (const x of [539, 551]) for (let i = 0; i < 6; i++) box(x, WEST + 1, -800 + i, x, WEST + 5 - (i >> 1), -800 + i, FINE); box(543, WEST + 1, -799, 547, WEST + 1, -798, "polished_diorite"); for (let x = 541; x <= 549; x += 2) put(x, WEST + 3, -800, "air"); // the main temple, open to the plaza
  box(555, WEST + 1, -792, 555, WEST + 5, -782, FINE); for (const z of [-792, -782]) box(552, WEST + 1, z, 555, WEST + 4, z, FINE); for (const z of [-790, -787, -784]) box(555, WEST + 2, z - 0, 555, WEST + 3, z, "air"); // three windows to the sunrise
  for (let n = 0; n < 40; n++) { const x = 526 + Math.floor(hash(n, 1, 7) * 26), z = -771 + Math.floor(hash(n, 2, 7) * 8), s = hash(n, 3, 7) > 0.6 ? 1 : 0; if (get(x, WEST, z) !== GRASS || trail.has(`${x},${z}`)) continue; box(x, WEST + 1, z, x + s, WEST + 1 + s, z, hash(n, 4, 7) > 0.5 ? "andesite" : ROCK); } // the quarry
  { const { x, z, top: y } = SUNDIAL; box(x - 2, y + 1, z - 1, x + 1, y + 1, z + 1, "polished_diorite"); box(x - 1, y + 2, z, x, y + 2, z, "polished_diorite"); put(x, y + 3, z, "diorite_wall"); } // Intihuatana, the hitching post of the sun

  /* ---- Sixteen fountains beside the stairs, each a basin of its own ---- */
  for (let i = 0; i < 8; i++) { const x = 541 + i * 2, z = -749; put(x, WEST, z, "water"); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, WEST, z + b, FINE); put(x, WEST - 1, z, FINE); }

  /* ---- East side: the Temple of the Condor; north: the sacred rock ---- */
  { const X = 606, Z = -768, y = EAST; box(X - 4, y, Z - 3, X + 4, y, Z + 3, "gravel"); box(X - 4, y - 1, Z - 3, X + 4, y - 1, Z + 3, ROCK); for (const [x, z] of [[0, 2], [0, 1], [0, 0], [-1, 0], [1, 0], [0, -1]]) put(X + x, y, Z + z, "polished_diorite"); for (const s of [-1, 1]) for (let i = 2; i <= 4; i++) box(X + s * i, y + 1, Z - 3, X + s * i, y + i, Z - 4 + i, i % 2 ? ROCK : "andesite"); }
  for (let x = -5; x <= 5; x++) { const h = Math.round(5.5 - Math.abs(x + 1) * 0.7 + noise(x, 3, 2, 8)); box(578 + x, PLAZA + 1, -849, 578 + x, PLAZA + h, -848, x % 4 ? ROCK : "andesite"); }

  /* ---- The lone tree of the plaza, bushes, flowers, lanterns ---- */
  { const X = 578, Z = -790, y = PLAZA; box(X, y + 1, Z, X, y + 5, Z, "oak_log|pillar_axis=y"); for (let q = 4; q <= 8; q++) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, (q - 6) * 1.3, z) < 3.2 && get(X + x, y + q, Z + z) === "air") put(X + x, y + q, Z + z, "oak_leaves|persistent_bit=true"); }
  each((x, z, i) => { const h = Math.floor(top[i]); if (h + 6 > HIGH || get(x, h, z) !== GRASS || get(x, h + 1, z) !== "air") return; const r = hash(x, z, 9);
    if (kind[i] === 2 && r < 0.012 && x > SITE.x1 + 2 && x < SITE.x2 - 2) { box(x, h + 1, z, x, h + 2, z, "jungle_log|pillar_axis=y"); for (const [a, q, b] of [[0, 3, 0], [1, 2, 0], [-1, 2, 0], [0, 2, 1], [0, 2, -1]]) if (get(x + a, h + q, z + b) === "air") put(x + a, h + q, z + b, "jungle_leaves|persistent_bit=true"); }
    else if (kind[i] === 1 && r < 0.012) put(x, h + 1, z, ["short_grass", "poppy", "dandelion", "allium"][Math.floor(hash(x, z, 10) * 4)]);
    else if (kind[i] === 1 && x % 11 === 5 && ((z % 11) + 11) % 11 === 5) { put(x, h + 1, z, "cobblestone_wall"); put(x, h + 2, z, LAMP); } });
  { let n = 0; for (const [k, [h]] of trail) { const [x, z] = k.split(",").map(Number); if (h % 1 || z > -866 || n++ % 24) continue; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const f = h0(x + a, z + b); if (!trail.has(`${x + a},${z + b}`) && f <= h + 3 && f >= h - 1 && get(x + a, f + 1, z + b) === "air") { put(x + a, f + 1, z + b, LAMP); break; } } } } // lanterns up the trail
  const from = [SITE.x1, LOW, SITE.z1], placed = gridBoxes(grid, names, [W, H, D], from);
  placed.boxes.sort((a, b) => (a[6] === "water") - (b[6] === "water"));
  const cells = { get: (k) => get(...k.split(",").map(Number)) || undefined };
  return (made = { name: "Machu Picchu", view: [GUARD.x + 2.5, GUARD.top + 1, GUARD.z - 7.5], look: [560, 150, -880], cells, get, feet, grid, names, size: [W, H, D], from, ...placed });
}
