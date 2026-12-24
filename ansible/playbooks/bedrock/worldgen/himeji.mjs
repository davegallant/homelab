// Himeji Castle, the White Heron, on the hill by the frozen lake east of Pisa, at about one and a third times its real size: the
// main keep with six floors above its stone base, two small keeps joined to it, and two baileys with gates, walls and cherry trees.
// World coordinates throughout. The real castle is entered from the south; here the gates face north, to the lake.
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const SITE = { x1: -686, z1: 198, x2: -540, z2: 352 }, LOW = 56, HIGH = 146, UPPER = 88, LOWER = 78;
export const KEEP = { x: -608, z: 300 }, EAST = { x: -574, z: 300 }, NORTH = { x: -574, z: 276 }, TURRET = { x: -645, z: 322 }; // the turret hides the way to the station
const W = SITE.x2 - SITE.x1 + 1, D = SITE.z2 - SITE.z1 + 1, H = HIGH - LOW + 1;
const MAIN = [-656, 262, -560, 334], YARD = [-656, 236, -588, 261]; // the upper and the lower bailey
const WHITE = "white_concrete", TILE = "polished_andesite", TILES = "polished_andesite_slab|minecraft:vertical_half=bottom", RIM = "smooth_quartz", WOOD = "dark_oak_planks", POST = "stripped_dark_oak_log|pillar_axis=y", LATTICE = "dark_oak_fence", MAT = "bamboo_mosaic", LAMP = "lantern|hanging=false", HANG = "lantern|hanging=true", GRASS = "grass_block", PATH = "gravel", RAIL = "cobblestone_wall";
const hash = (x, z, n = 0) => { let h = 2166136261; for (const q of [x, z, n]) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
const noise = (x, z, size, n = 0) => { const a = x / size, b = z / size, i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j), m = (p, q, t) => p + (q - p) * t; return m(m(hash(i, j, n), hash(i + 1, j, n), u), m(hash(i, j + 1, n), hash(i + 1, j + 1, n), u), v); };
const rock = (x, y, z) => { const n = noise(x + z * 0.8, y * 1.4 + z * 0.2, 3, 1); return n > 0.66 ? "cobblestone" : n < 0.32 ? "andesite" : "stone"; }; // the fitted boulders of the stone walls
// Half a block up a step at most. [x, z, height]
export const TRAIL = [[-600, 205, 62.5], [-600, 236, UPPER - 10], [-600, 246, LOWER], [-620, 250, LOWER], [-642, 250, UPPER], [-645, 251, UPPER], [-645, 272, UPPER], [-608, 274, UPPER], [-608, 286, UPPER]];
export const TREES = [[-620, 241], [-632, 240], [-610, 256], [-592, 241], [-634, 268], [-618, 268], [-596, 267], [-588, 279], [-650, 282], [-638, 286], [-650, 296], [-634, 302], [-640, 312], [-626, 326], [-606, 328], [-588, 326]];
export const FLOORS = [14, 11, 13, 10, 10, 8, 8, 6, 5, 4].reduce((o, v, i, a) => (i % 2 ? o : [...o, [v, a[i + 1]]]), []); // half the length and width of each white storey

let made;
export function himeji() {
  if (made) return made;
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("himeji.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i},${z}`, parseInt(v.replace("~", ""))));
  const ground = (x, z) => land.get(`${x},${z}`), idx = (x, z) => (z - SITE.z1) * W + x - SITE.x1, top = new Float32Array(W * D), kind = new Uint8Array(W * D); // kind: 0 untouched, 1 lawn, 2 stone wall, 3 path, 4 bank
  const each = (f) => { for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) f(x, z, idx(x, z)); }, out = (x, z, [x1, z1, x2, z2]) => Math.max(x1 - x, x - x2, z1 - z, z - z2, 0);
  each((x, z, i) => {
    const g = ground(x, z), a = out(x, z, MAIN), b = out(x, z, YARD); let h = g, k = 0;
    if (!a) [h, k] = [UPPER, 1]; else { const face = Math.max(UPPER - 3 * a, LOWER - 3 * b); if (!b) [h, k] = face > LOWER ? [face, 2] : [LOWER, 1]; else if (face > g) [h, k] = [face, 2]; else { const cut = Math.min(UPPER + 2 * a, LOWER + 2 * b > UPPER ? 999 : LOWER + 2 * b); if (g > cut) [h, k] = [cut, 4]; } }
    top[i] = h; kind[i] = k;
  });
  const trail = new Map(); for (let i = 1; i < TRAIL.length; i++) { const [a, b, h1] = TRAIL[i - 1], [c, d, h2] = TRAIL[i], n = Math.ceil(Math.hypot(c - a, d - b) * 3);
    for (let s = 0; s <= n; s++) { const x = a + ((c - a) * s) / n, z = b + ((d - b) * s) / n, h = Math.round((h1 + ((h2 - h1) * s) / n) * 2) / 2; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const p = Math.round(x) + k, q = Math.round(z) + j, key = `${p},${q}`, far = Math.hypot(p - x, q - z), was = trail.get(key); if (far <= 2.6 && (!was || far < was[1])) trail.set(key, [h, far]); } } }
  for (const [k, [h]] of trail) { const [x, z] = k.split(",").map(Number), i = idx(x, z); top[i] = h; kind[i] = 3; }

  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), at = (x, y, z) => ((y - LOW) * D + z - SITE.z1) * W + x - SITE.x1, inside = (x, y, z) => x >= SITE.x1 && x <= SITE.x2 && z >= SITE.z1 && z <= SITE.z2 && y >= LOW && y <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, y, z, b) => { if (!inside(x, y, z)) throw new Error(`outside the site: ${x} ${y} ${z}`); grid[at(x, y, z)] = id(b); }, get = (x, y, z) => (inside(x, y, z) ? names[grid[at(x, y, z)]] : "");
  const box = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, y, z, b); };
  const h0 = (x, z) => (inside(x, LOW, z) ? Math.floor(top[idx(x, z)]) : ground(x, z)), clear = (x, y, z) => ["air", ""].includes(get(x, y, z));

  /* ---- The hill, cut and walled ---- */
  each((x, z, i) => {
    const k = kind[i]; if (!k) return; const h = top[i], f = Math.floor(h), g = ground(x, z), low = Math.min(h0(x + 1, z), h0(x - 1, z), h0(x, z + 1), h0(x, z - 1), f), from = Math.max(LOW, Math.min(f, g, low));
    for (let y = from; y <= f; y++) put(x, y, z, k === 2 || (k !== 4 && y >= low && f - low >= 2) ? rock(x, y, z) : "stone");
    for (let y = f + 1; y <= Math.min(HIGH, Math.max(g + 24, f + 4)); y++) put(x, y, z, "air"); // trees go too
    if (k === 1 && f - low < 2) { put(x, f - 1, z, "dirt"); put(x, f, z, GRASS); } else if (k === 4 && f - low < 3) put(x, f, z, GRASS);
    else if (k === 3) { put(x, f, z, PATH); if (f - 1 >= LOW) put(x, f - 1, z, "stone"); if (h % 1) put(x, f + 1, z, "andesite_slab|minecraft:vertical_half=bottom"); }
  });
  for (const [k, [h]] of trail) { const [x, z] = k.split(",").map(Number); if (z > 236 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !trail.has(`${x + a},${z + b}`) && h0(x + a, z + b) <= h - 2)) { put(x, Math.floor(h), z, "stone"); put(x, Math.floor(h) + 1, z, RAIL); } } // a parapet where the ramp stands high

  /* ---- Roofs. surface(x, z) in half blocks; every roof overhangs three blocks and turns up at its corners ---- */
  const tile = (x, z, s, rim) => { const f = Math.floor(s); put(x, f - 1, z, rim ? RIM : TILE); if (s % 1) put(x, f, z, TILES); };
  const skirt = (X, Z, [hx, hz], [ux, uz], y) => { for (let z = -hz - 3; z <= hz + 3; z++) for (let x = -hx - 3; x <= hx + 3; x++) { if (Math.abs(x) <= ux && Math.abs(z) <= uz) continue; const p = hx + 3 - Math.abs(x), q = hz + 3 - Math.abs(z), t = Math.min(p, q); tile(X + x, Z + z, y + t / 2 + (p + q <= 1 ? 1 : p + q <= 3 ? 0.5 : 0), t === 0); } };
  // A triangular gable on a skirt. way: which side it looks to; half its width at the foot
  const gable = (X, Z, [hx, hz], [ux, uz], y, way, half, shift = 0) => { const ns = way[1] !== 0, edge = ns ? hz + 1 : hx + 1, wall = ns ? uz : ux; for (let i = -half; i <= half; i++) { const peak = y + 1 + half - Math.abs(i); for (let d = edge; d > wall; d--) { const x = X + (ns ? i + shift : way[0] * d), z = Z + (ns ? way[1] * d : i + shift); if (clear(x, peak, z)) put(x, peak, z, TILE); if (d === edge - 1) for (let q = y; q < peak; q++) if (clear(x, q, z)) put(x, q, z, WHITE); } } };
  // The roof on top: hipped below, with a gable at either end of the ridge above
  const cap = (X, Z, hx, hz, y, gold = false) => { for (let z = -hz - 3; z <= hz + 3; z++) for (let x = -hx - 3; x <= hx + 3; x++) { const p = hx + 3 - Math.abs(x), q = hz + 3 - Math.abs(z), t = p >= 3 ? q : Math.min(p, q), h = y + t, indoors = Math.abs(x) <= hx && Math.abs(z) <= hz; for (let v = indoors ? y + 1 : Math.max(y, h - 2); v < h; v++) put(X + x, v, Z + z, WHITE); put(X + x, h + (p + q <= 1 ? 1 : 0), Z + z, t === 0 ? RIM : TILE); if (p + q === 0) put(X + x, h, Z + z, RIM); }
    for (const s of [-1, 1]) if (gold) { put(X + s * hx, y + hz + 4, Z, "gold_block"); put(X + s * hx, y + hz + 5, Z, "gold_block"); put(X + s * (hx - 1), y + hz + 5, Z, "gold_block"); put(X + s * (hx - 1), y + hz + 6, Z, "gold_block"); } else put(X + s * hx, y + hz + 4, Z, TILE); };

  /* ---- Keeps: base storeys of stone, then white ones. A floor every six blocks; the stairs change sides from floor to floor ---- */
  function keep(X, Z, L, deep, storeys, inner, lean) {
    const F = (k) => L + 6 * k, n = deep + storeys.length, [bx, bz] = storeys[0].map((v) => v + 1), tall = 6 * deep;
    for (let y = L + 1; y <= L + tall; y++) { const o = Math.round(lean * ((L + tall - y) / tall) ** 1.6); for (let z = -bz - o; z <= bz + o; z++) for (let x = -bx - o; x <= bx + o; x++) put(X + x, y, Z + z, Math.abs(x) >= bx + o - 1 || Math.abs(z) >= bz + o - 1 ? (Math.abs(x) >= bx + o - 1 && Math.abs(z) >= bz + o - 1 ? "polished_diorite" : rock(X + x, y, Z + z)) : "stone"); }
    for (let k = 0; k < n; k++) { const base = k < deep, [hx, hz] = base ? inner.map((v) => v + 1) : storeys[k - deep], f = F(k);
      box(X - hx + 1, f + 1, Z - hz + 1, X + hx - 1, f + 5, Z + hz - 1, "air"); box(X - hx + (base ? 1 : 0), f, Z - hz + (base ? 1 : 0), X + hx - (base ? 1 : 0), f, Z + hz - (base ? 1 : 0), WOOD);
      if (!base) { box(X - hx + 2, f, Z - 1, X + hx - 2, f, Z + 1, MAT); for (let z = -hz; z <= hz; z++) for (let x = -hx; x <= hx; x++) { if (Math.abs(x) < hx && Math.abs(z) < hz) continue; const i = Math.abs(x) === hx ? z : x, corner = Math.abs(x) === hx && Math.abs(z) === hz; for (let q = 1; q <= 5; q++) put(X + x, f + q, Z + z, !corner && (q === 2 || q === 3) && ((i % 3) + 3) % 3 === 0 && Math.abs(i) < (Math.abs(x) === hx ? hz : hx) - 1 ? LATTICE : WHITE); } }
      if (k === n - 1) cap(X, Z, hx, hz, f + 5, true); }
    for (let k = deep; k < n - 1; k++) skirt(X, Z, storeys[k - deep], storeys[k - deep + 1], F(k) + 5);
    for (let k = 0; k < n; k++) { const f = F(k), s = k % 2 ? -1 : 1, x0 = s > 0 ? -3 : 2, [hx, hz] = k < deep ? inner.map((v) => v + 1) : storeys[k - deep];
      if (k < n - 1) for (let i = 0; i < 6; i++) for (const z of [-3 * s, -2 * s]) { const x = X + x0 + s * i; box(x, f + 1, Z + z, x, f + i, Z + z, WOOD); put(x, f + 1 + i, Z + z, `dark_oak_stairs|weirdo_direction=${s > 0 ? 0 : 1},upside_down_bit=false`); if (i > 0 && i < 5) put(x, f + 6, Z + z, "air"); }
      if (k > 0) { const o = -s; for (let i = 0; i < 5; i++) put(X + (o > 0 ? -3 : 2) + o * i, f + 1, Z - 1 * o, LATTICE); put(X + (o > 0 ? -3 : 2), f + 1, Z - 2 * o, LATTICE); put(X + (o > 0 ? -3 : 2), f + 1, Z - 3 * o, LATTICE); } // round the hole that the last flight comes up through
      if (hx >= 8) for (const x of [-6, 6]) box(X + x, f + 1, Z, X + x, f + 5, Z, POST); // the two great pillars, from the ground to the fifth floor
      for (const x of hx >= 8 ? [-hx + 3, 0, hx - 3] : [-3, 3]) if (get(X + x, f + 6, Z) !== "air" && get(X + x, f + 5, Z) === "air") put(X + x, f + 5, Z, HANG); if (hx > 9) for (const z of [-hz + 2, hz - 2]) for (const x of [-hx + 3, hx - 3]) if (!clear(X + x, f + 6, Z + z)) put(X + x, f + 5, Z + z, HANG); else put(X + x, f + 1, Z + z, LAMP); }
    return { F, n };
  }
  // Galleries between the keeps, on stone, at the height of the first floor
  const gallery = (x1, z1, x2, z2, y, alongX) => { for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const c = alongX ? Math.abs(z - (z1 + z2) / 2) : Math.abs(x - (x1 + x2) / 2), i = alongX ? x : z; for (let q = h0(x, z); q < y; q++) put(x, q, z, c > 2 ? rock(x, q, z) : "stone"); put(x, y, z, WOOD); for (let q = 1; q <= 4; q++) put(x, y + q, z, c > 2 ? (q === 3 && i % 3 === 0 ? LATTICE : WHITE) : "air"); }
    for (let i = alongX ? x1 : z1; i <= (alongX ? x2 : z2); i++) for (let c = -4; c <= 4; c++) { const x = alongX ? i : (x1 + x2) / 2 + c, z = alongX ? (z1 + z2) / 2 + c : i, h = y + 4 + (4 - Math.abs(c)); if (h > y + 4 || Math.abs(c) === 4) put(x, h, z, Math.abs(c) === 4 ? RIM : TILE); if (Math.abs(c) < 4) for (let q = y + 5; q < h; q++) put(x, q, z, WHITE); } };
  gallery(KEEP.x + 13, KEEP.z - 3, EAST.x - 7, KEEP.z + 3, UPPER + 6, true); gallery(EAST.x - 3, NORTH.z + 6, EAST.x + 3, EAST.z - 6, UPPER + 6, false);
  const small = [[7, 6], [5, 4]]; keep(NORTH.x, NORTH.z, UPPER, 1, small, [5, 4], 2); keep(EAST.x, EAST.z, UPPER, 1, small, [5, 4], 2);
  keep(KEEP.x, KEEP.z, UPPER, 2, FLOORS, [11, 8], 4);
  box(KEEP.x + 11, UPPER + 7, KEEP.z - 1, KEEP.x + 17, UPPER + 9, KEEP.z + 1, "air"); box(KEEP.x + 11, UPPER + 6, KEEP.z - 1, KEEP.x + 17, UPPER + 6, KEEP.z + 1, WOOD); box(EAST.x - 7, UPPER + 7, EAST.z - 1, EAST.x - 7, UPPER + 9, EAST.z + 1, "air"); // main keep to east keep
  box(EAST.x - 1, UPPER + 7, EAST.z - 6, EAST.x + 1, UPPER + 9, EAST.z - 6, "air"); box(NORTH.x - 1, UPPER + 7, NORTH.z + 6, NORTH.x + 1, UPPER + 9, NORTH.z + 6, "air"); // and on to the north keep
  box(KEEP.x - 1, UPPER + 1, KEEP.z - 17, KEEP.x + 1, UPPER + 3, KEEP.z - 9, "air"); box(KEEP.x - 1, UPPER, KEEP.z - 17, KEEP.x + 1, UPPER, KEEP.z - 9, PATH); for (const s of [-2, 2]) put(KEEP.x + s, UPPER + 3, KEEP.z - 17, LAMP); // the door in the stone base
  for (const s of [-2, 2]) { put(KEEP.x + s, UPPER + 1, KEEP.z - 17, "polished_diorite"); put(KEEP.x + s, UPPER + 2, KEEP.z - 17, "polished_diorite"); }
  { const y = (k) => UPPER + 6 * (k + 2) + 5, g = (k, way, half, shift) => gable(KEEP.x, KEEP.z, FLOORS[k], FLOORS[k + 1], y(k), way, half, shift); for (const s of [-1, 1]) { g(1, [0, s], 4, 0); g(1, [s, 0], 4, 0); g(2, [0, s], 3, -5); g(2, [0, s], 3, 5); g(3, [s, 0], 3, 0); } }

  /* ---- Gates, turrets and the white walls round the baileys ---- */
  const wall = ([x1, z1, x2, z2], L, gaps) => { for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { if (x > x1 && x < x2 && z > z1 && z < z2) continue; if (gaps.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d) || trail.has(`${x},${z}`)) continue; if (h0(x, z) !== L) continue; const i = x === x1 || x === x2 ? z : x; put(x, L + 1, z, WHITE); put(x, L + 2, z, i % 4 ? WHITE : "air"); put(x, L + 3, z, TILE); } };
  wall(MAIN, UPPER, []); wall([YARD[0], YARD[1], YARD[2], YARD[3] + 1], LOWER, [[-999, 258, 0, 270]]);
  const gate = (X, Z, L) => { for (const s of [-1, 1]) for (let z = -2; z <= 2; z++) for (let i = 3; i <= 6; i++) for (let y = Math.min(L, h0(X + s * i, Z + z)); y <= L + 5; y++) put(X + s * i, y, Z + z, rock(X + s * i, y, Z + z)); box(X - 2, L + 1, Z - 2, X + 2, L + 5, Z + 2, "air"); box(X - 7, L + 6, Z - 3, X + 7, L + 6, Z + 3, WOOD); box(X - 7, L + 7, Z - 3, X + 7, L + 10, Z + 3, WHITE); for (const z of [-3, 3]) for (let i = -5; i <= 5; i += 2) box(X + i, L + 8, Z + z, X + i, L + 9, Z + z, LATTICE); cap(X, Z, 7, 3, L + 10); for (const s of [-1, 1]) { put(X + s * 2, L + 5, Z - 2, HANG); put(X + s * 2, L + 5, Z + 2, HANG); } };
  gate(-600, 236, LOWER); gate(-645, 262, UPPER);
  const turret = (X, Z, L, hx, hz, door) => { for (let z = -hz; z <= hz; z++) for (let x = -hx; x <= hx; x++) { const edge = Math.abs(x) === hx || Math.abs(z) === hz, i = Math.abs(x) === hx ? z : x; put(X + x, L, Z + z, edge ? "polished_diorite" : WOOD); for (let q = 1; q <= 5; q++) put(X + x, L + q, Z + z, edge ? (q === 1 ? rock(X + x, L + 1, Z + z) : q === 3 && Math.abs(i) === 2 ? LATTICE : WHITE) : "air"); } const [i, j] = door; for (let s = -1; s <= 1; s++) box(X + i * hx + (j ? s : 0), L + 1, Z + j * hz + (i ? s : 0), X + i * hx + (j ? s : 0), L + 3, Z + j * hz + (i ? s : 0), "air"); cap(X, Z, hx, hz, L + 5); put(X - hx + 1, L + 1, Z + hz - 1, LAMP); put(X + hx - 1, L + 1, Z + hz - 1, LAMP); };
  turret(TURRET.x, TURRET.z, UPPER, 6, 5, [0, -1]); turret(-567, 327, UPPER, 5, 5, [-1, 0]); turret(-649, 270 - 26, LOWER, 5, 5, [1, 0]);

  /* ---- Cherry trees, lanterns, flowers ---- */
  for (const [n, [x, z]] of TREES.entries()) { const y = h0(x, z), t = 4 + (n % 3); if (get(x, y, z) !== GRASS || !clear(x, y + 1, z)) throw new Error(`no room for a tree at ${x} ${z}`); for (let c = 2; c <= 7; c++) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (Math.hypot(a, (c - 4) * 1.5, b) < 3.6 + hash(a + n * 9, b, c) * 0.8 && inside(x + a, y + t + c - 3, z + b) && get(x + a, y + t + c - 3, z + b) === "air") put(x + a, y + t + c - 3, z + b, "cherry_leaves|persistent_bit=true"); box(x, y + 1, z, x, y + t + 1, z, "cherry_log|pillar_axis=y"); }
  each((x, z, i) => { const h = Math.floor(top[i]); if (kind[i] !== 1 || get(x, h, z) !== GRASS || get(x, h + 1, z) !== "air") return; if (x % 12 === -3 && z % 12 === 6 && get(x, h + 2, z) === "air") { put(x, h + 1, z, RAIL); put(x, h + 2, z, LAMP); } else if (hash(x, z, 9) < 0.05) put(x, h + 1, z, "pink_petals|growth=2,minecraft:cardinal_direction=south"); });
  const from = [SITE.x1, LOW, SITE.z1], placed = gridBoxes(grid, names, [W, H, D], from), cells = { get: (k) => get(...k.split(",").map(Number)) || undefined };
  const v = [-600, 208], vy = top[idx(...v)]; return (made = { name: "Himeji Castle", view: [v[0] + 0.5, vy + 1, v[1] + 0.5], look: [KEEP.x, 112, KEEP.z], cells, get, grid, names, size: [W, H, D], from, trail, ...placed });
}
