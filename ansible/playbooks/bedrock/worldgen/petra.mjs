// Petra in the badlands south-east of the Great Pyramid: a forecourt by the river, the Siq that winds through the rock, the Treasury
// at its end, and a street of tombs with a theatre above the canyon in the west. World coordinates throughout; the Treasury faces north.
import { hash, noise, site, survey } from "./grid.mjs";
export const F = 70, SITE = { x1: -2706, z1: 3079, x2: -2602, z2: 3204 }, LOW = 60, HIGH = 116; // F: the floor of the whole city; feet are one above
export const X = -2640, FRONT = 3177; // the middle of the Treasury, and the row its columns stand in
export const SIQ = [[-2640, 3094], [-2641, 3099], [-2648, 3107], [-2645, 3115], [-2634, 3121], [-2630, 3128], [-2636, 3136], [-2644, 3141], [-2641, 3148], [-2640, 3153]];
export const THEATRE = { x: -2678, z: 3170, inner: 5, rows: 9 }, TOMBS = [{ x: -2689, h: 9 }, { x: -2680, h: 12 }, { x: -2670, h: 10 }]; // the middle tomb hides the way to the station
const RED = "red_sandstone", FINE = "smooth_red_sandstone", CUT = "cut_red_sandstone", CARVED = "chiseled_red_sandstone", ROSE = "pink_terracotta", DEEP = "polished_granite", SAND = "red_sand";
const LAMP = "lantern|hanging=false", HANG = "lantern|hanging=true", WAYS = { e: 0, w: 1, s: 2, n: 3 }, stair = (d, up = false, id = "red_sandstone_stairs") => `${id}|weirdo_direction=${WAYS[d]},upside_down_bit=${up}`, HALF = "red_sandstone_slab|minecraft:vertical_half=bottom";
// The rock's swirling layers, from dark at the foot to pale
const LAYERS = ["hardened_clay", ROSE, "hardened_clay", "red_terracotta", ROSE, "granite", ROSE, "hardened_clay", "orange_terracotta", ROSE, "white_terracotta", ROSE, "red_terracotta", "hardened_clay", "granite"];
const rock = (x, y, z) => { const v = (y + 5 * noise(x, z, 17, 4) + 2.5 * noise(x + y, z - y, 9, 5)) / 2.2; return LAYERS[((Math.floor(v) % LAYERS.length) + LAYERS.length) % LAYERS.length]; };

let made;
export function petra() {
  if (made) return made;
  const { ground } = survey("petra"), W = SITE.x2 - SITE.x1 + 1, D = SITE.z2 - SITE.z1 + 1, H = HIGH - LOW + 1;
  const { put, get, box, done } = site([SITE.x1, LOW, SITE.z1], [SITE.x2, HIGH, SITE.z2]);
  // The rock over the Treasury rises to shelter it
  const hill = (x, z) => { const g = ground(x, z), d = Math.hypot((x - X) / 25, (z - 3187) / 15); return d >= 1 || z < FRONT - 5 ? g : Math.round(g + (HIGH - 2 - g) * Math.min(1, 2.2 * (1 - d)) - 2 * noise(x, z, 6, 8)); };

  /* ---- What is open to the sky ---- */
  const path = []; for (let i = 0; i < SIQ.length - 1; i++) { const [p, a, b, q] = [SIQ[Math.max(0, i - 1)], SIQ[i], SIQ[i + 1], SIQ[Math.min(SIQ.length - 1, i + 2)]]; for (let k = 0; k < 24; k++) { const t = k / 24, f = (n) => 0.5 * (2 * a[n] + (b[n] - p[n]) * t + (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * t * t + (3 * a[n] - p[n] - 3 * b[n] + q[n]) * t ** 3); path.push([f(0), f(1), i + t]); } }
  const siq = (x, z, y) => { const up = Math.max(0, y - F - 6), sx = 1.7 * Math.sin(y / 6 + z / 9) * Math.min(1, up / 8), sz = 1.2 * Math.sin(y / 8 + x / 7) * Math.min(1, up / 8); let far = 1e9, s = 0; for (const [a, b, t] of path) { const d = (a + sx - x) ** 2 + (b + sz - z) ** 2; if (d < far) { far = d; s = t; } } return Math.sqrt(far) < 1.75 + 1.1 * noise(s * 9, 0, 6, 1) + 0.5 * noise(x + z, y, 5, 2) + up * 0.02; };
  const wave = (x, z, y, n) => 1.8 * (noise(x + z, y / 2, 7, n) - 0.5) + (y - F) * 0.05; // walls lean back a little and are never straight
  const court = (x, z, y) => { const w = wave(x, z, y, 3); return x > -2663 - w && x < -2617 + w && z > 3152 - w && z < 3172 + (Math.abs(x - X) < 20 ? 0 : w) - 0.012 * (x - X) ** 2 + 2; };
  const street = (x, z, y) => { const w = wave(x, z, y, 6); return x <= -2660 && z > (y < F + 15 ? 3154 : 3154 - w) && z < 3170 + w; };
  const stand = (x, z, y) => { const r = Math.hypot(x - THEATRE.x, z - THEATRE.z); return z >= THEATRE.z && r < THEATRE.inner + THEATRE.rows + 3.5 + wave(x, z, y, 7) && y > F; };
  const niche = (x, z) => Math.abs(x - X) <= 13 && z >= 3168 && z < FRONT + 6;
  const front = (x, z, y) => { const w = wave(x, z, y, 9); return x > -2655 - w && x < -2625 + w && z >= 3084 && z < 3096 + w; };
  const at = (x, y, z) => ((y - LOW) * D + z - SITE.z1) * W + x - SITE.x1, sky = new Uint8Array(W * D * H);
  for (let y = F + 1; y <= HIGH; y++) for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) if (front(x, z, y) || (z > 3092 && z < 3156 && x > -2656 && x < -2622 && siq(x, z, y)) || court(x, z, y) || street(x, z, y) || stand(x, z, y) || (niche(x, z) && y < F + 41 - Math.max(0, Math.abs(x - X) - 9) * 0.8)) sky[at(x, y, z)] = 1;
  const near = (x, y, z) => { for (let c = -2; c <= 2; c++) for (let a = -2; a <= 2; a++) for (let b = 0; b <= 2; b++) { const u = x + a, v = y + b, w = z + c; if (u >= SITE.x1 && u <= SITE.x2 && w >= SITE.z1 && w <= SITE.z2 && v <= HIGH && sky[at(u, v, w)]) return true; } return false; };
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) {
    const g = ground(x, z), top = hill(x, z), yard = sky[at(x, F + 1, z)];
    for (let y = F - 2; y <= HIGH; y++) { if (sky[at(x, y, z)]) { if (y <= Math.max(g + 4, top)) put(x, y, z, "air"); } else if (y > F && y <= top && (y > g || near(x, y, z))) put(x, y, z, rock(x, y, z)); }
    if (!yard) continue; for (let y = Math.max(LOW, Math.min(g, F - 2)); y <= F; y++) put(x, y, z, y === F ? SAND : RED); if (g < F) put(x, F - 1, z, RED);
  }
  // Where the street ends above the canyon, and the forecourt above the river, a low wall
  for (let z = SITE.z1 + 1; z < SITE.z2; z++) for (let x = SITE.x1 + 1; x < SITE.x2; x++) if (sky[at(x, F + 1, z)] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => !sky[at(x + i, F + 1, z + j)] && hill(x + i, z + j) < F)) { put(x, F, z, CUT); put(x, F + 1, z, "red_sandstone_wall"); }
  for (let z = SITE.z1; z <= SITE.z2; z++) for (const x of [SITE.x1]) if (sky[at(x, F + 1, z)]) { put(x, F, z, CUT); put(x, F + 1, z, "red_sandstone_wall"); }

  /* ---- Floors: paving in the Siq and the street, with the sand blown over it ---- */
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) if (get(x, F, z) === SAND) { const n = noise(x, z, 6, 11); if (n < 0.42 || (z < 3152 && z > 3096 && n < 0.7)) put(x, F, z, hash(x, z, 3) < 0.4 ? CUT : FINE); }

  /* ---- The Treasury. u counts from its middle, v from the floor of its porch, w back into the rock ---- */
  const t = (u, v, w, b) => put(X + u, F + 1 + v, FRONT + w, b), slab = (u1, v1, w1, u2, v2, w2, b) => box(X + u1, F + 1 + v1, FRONT + w1, X + u2, F + 1 + v2, FRONT + w2, b), both = (f) => { f(1); f(-1); };
  slab(-13, 0, 0, 13, 0, 5, CUT); for (let u = -13; u <= 13; u++) put(X + u, F + 1, FRONT - 1, stair("s")); // the steps
  slab(-13, 1, 5, 13, 39, 6, DEEP); // the wall behind everything; what stands before it is lighter
  const column = (u, v1, v2, w = 0) => { slab(u, v1, w, u + 1, v2, w + 1, FINE); slab(u, v1, w, u + 1, v1, w + 1, CARVED); slab(u, v2, w, u + 1, v2, w + 1, CARVED); for (const [p, d] of [[u - 1, "e"], [u + 2, "w"]]) t(p, v2, w, stair(d, true)); };
  const LOWER = [-12, -8, -4, 3, 7, 11];
  both((s) => { slab(s > 0 ? 7 : -12, 1, 2, s > 0 ? 12 : -7, 13, 4, DEEP); // the outer bays are walled up, with a rider in relief
    const c = s * 10, b = (u, v) => t(c + u * s, v, 1, CUT); for (const [u, v] of [[-1, 4], [-1, 5], [-1, 6], [0, 6], [1, 6], [1, 5], [1, 4], [0, 7], [0, 8], [-1, 8]]) if (Math.abs(c + u * s) < 11 && Math.abs(c + u * s) > 8) b(u, v); slab(s > 0 ? 9 : -10, 2, 1, s > 0 ? 10 : -9, 3, 1, CUT); });
  for (const u of LOWER) column(u, 1, 12);
  slab(-13, 13, 0, 13, 14, 4, FINE); for (let u = -13; u <= 13; u++) { t(u, 14, 0, u % 2 ? CARVED : CUT); t(u, 15, 0, FINE); t(u, 15, -1, stair("s", true)); } slab(-13, 15, 1, 13, 15, 4, FINE);
  for (let u = -9; u <= 9; u++) { const h = Math.floor((9 - Math.abs(u)) / 2.2); for (let v = 0; v <= h; v++) t(u, 16 + v, 0, v === h ? FINE : ROSE); t(u, 16 + h, -1, u === 0 ? FINE : (9 - Math.abs(u)) % 2.2 < 1.1 ? HALF : stair(u < 0 ? "e" : "w")); slab(u, 16, 1, u, 19, 4, DEEP); } // the low gable
  slab(-13, 16, 1, 13, 18, 4, FINE); slab(-13, 19, 0, 13, 19, 4, CUT); t(0, 20, 0, CARVED);
  // Above: a round temple between two halves of a broken gable
  both((s) => { const [a, b] = s > 0 ? [7, 12] : [-12, -7]; slab(a, 20, 2, b, 28, 4, DEEP); for (const u of s > 0 ? [7, 11] : [-12, -8]) column(u, 20, 27); slab(Math.min(9 * s, 10 * s), 21, 1, Math.max(9 * s, 10 * s), 25, 1, CUT); slab(Math.min(9 * s, 10 * s), 26, 1, Math.max(9 * s, 10 * s), 26, 1, CARVED); // an Amazon stands between the columns
    slab(s > 0 ? 6 : -13, 28, 0, s > 0 ? 13 : -6, 29, 4, FINE); for (let k = 0; k <= 7; k++) { const u = s * (13 - k), h = 30 + Math.floor(k / 2); slab(u, 30, 0, u, h, 4, FINE); if (k > 1) slab(u, 30, 0, u, h - 1, 0, ROSE); t(u, h + 1, 0, k % 2 ? stair(s > 0 ? "w" : "e") : HALF); if (k % 2 === 0) slab(u, h + 1, 1, u, h + 1, 4, FINE); }
    for (let v = 28; v <= 29; v++) for (let u = 6; u <= 13; u++) t(u * s, v, 0, v === 28 ? (u % 2 ? CARVED : CUT) : FINE); });
  const disc = (v1, v2, r, b) => { for (let w = -4; w <= 4; w++) for (let u = -5; u <= 5; u++) if (Math.hypot(u, w) <= r) slab(u, v1, 3 + w, u, v2, 3 + w, b); };
  disc(20, 20, 3.7, CUT); disc(21, 27, 2.3, DEEP); for (const [u, w] of [[-3, 0], [3, 0], [-2, -2], [2, -2], [0, -3], [-1, -3], [1, -3]]) if (Math.abs(u) !== 1) { slab(u, 21, 3 + w, u, 27, 3 + w, FINE); t(u, 27, 3 + w, CARVED); t(u, 21, 3 + w, CARVED); }
  slab(0, 21, 0, 0, 27, 0, "air"); slab(0, 22, 1, 0, 25, 1, CUT); t(0, 26, 1, CARVED); t(0, 21, 1, CUT); // the goddess in the middle, in front of the drum
  disc(28, 29, 3.7, FINE); disc(29, 29, 4.2, FINE); disc(30, 30, 3.7, FINE); disc(31, 31, 2.9, FINE); disc(32, 32, 2.2, CUT); disc(33, 33, 1.3, FINE); t(0, 34, 3, CARVED); disc(35, 36, 1.1, FINE); t(0, 37, 3, CUT); // the cone and the urn that holds no treasure

  /* ---- Inside ---- */
  const room = (x1, z1, x2, z2, y2, wall = rock, y0 = F + 1) => { for (let y = y0; y <= y2 + 1; y++) for (let z = z1 - 1; z <= z2 + 1; z++) for (let x = x1 - 1; x <= x2 + 1; x++) if (y === y0 || y > y2 || x < x1 || x > x2 || z < z1 || z > z2) { const b = get(x, y, z); if (b !== "air" || y === y0) put(x, y, z, y === y0 ? CUT : wall(x, y, z)); } box(x1, y0 + 1, z1, x2, y2, z2, "air"); };
  const HALLS = { hall: [X - 6, FRONT + 9, X + 6, FRONT + 20], back: [X - 2, FRONT + 22, X + 2, FRONT + 25], west: [X - 12, FRONT + 12, X - 8, FRONT + 16], east: [X + 8, FRONT + 12, X + 12, FRONT + 16] };
  room(...HALLS.hall, F + 13); room(...HALLS.back, F + 7); room(...HALLS.west, F + 7); room(...HALLS.east, F + 7);
  box(X - 2, F + 2, FRONT + 5, X + 2, F + 10, FRONT + 8, "air"); box(X - 2, F + 1, FRONT + 5, X + 2, F + 1, FRONT + 8, CUT); for (let y = F + 2; y <= F + 11; y++) for (const u of y > F + 10 ? [-3, -2, -1, 0, 1, 2, 3] : [-3, 3]) for (let w = 5; w <= 8; w++) t(u, y - F - 1, w, w === 5 ? FINE : rock(X + u, y, FRONT + w)); t(0, 10, 4, CARVED); for (let u = -3; u <= 3; u++) t(u, 11, 4, u ? stair("s", true) : CARVED);
  for (const [x1, z1, x2, z2] of [[X - 1, FRONT + 21, X + 1, FRONT + 21], [X - 7, FRONT + 13, X - 7, FRONT + 15], [X + 7, FRONT + 13, X + 7, FRONT + 15]]) { box(x1, F + 2, z1, x2, F + 5, z2, "air"); box(x1, F + 1, z1, x2, F + 1, z2, CUT); }
  for (const [x, z] of [[X - 6, FRONT + 9], [X + 6, FRONT + 9], [X - 6, FRONT + 20], [X + 6, FRONT + 20]]) box(x, F + 2, z, x, F + 13, z, FINE);
  for (const [x, z] of [[X, FRONT + 15], [X - 4, FRONT + 11], [X + 4, FRONT + 11], [X - 4, FRONT + 18], [X + 4, FRONT + 18]]) put(x, F + 13, z, HANG); for (const [x, z] of [[X, FRONT + 23], [X - 10, FRONT + 14], [X + 10, FRONT + 14]]) put(x, F + 7, z, HANG);
  box(X - 1, F + 2, FRONT + 25, X + 1, F + 2, FRONT + 25, CARVED); put(X, F + 3, FRONT + 25, "decorated_pot"); for (const x of [X - 12, X + 12]) { box(x, F + 2, FRONT + 13, x, F + 2, FRONT + 15, FINE); box(x, F + 3, FRONT + 13, x, F + 3, FRONT + 15, HALF); }
  for (const u of [-5, 5]) t(u, 12, 3, HANG); for (const u of [-12, 12]) put(X + u, F + 1, FRONT - 3, LAMP);

  /* ---- The Street of Facades: tombs under rows of steps. d: which way the front looks ---- */
  const facade = (put2, h) => { // a from the middle, y up, w into the rock
    for (let a = -4; a <= 4; a++) for (let y = 1; y <= h + 3; y++) for (let w = 0; w <= 1; w++) put2(a, y, w, w || (Math.abs(a) < 4 && y < h - 4) ? (w && Math.abs(a) < 4 ? DEEP : FINE) : FINE);
    for (let a = -3; a <= 3; a++) for (let y = 1; y < h - 4; y++) if (Math.abs(a) === 3) put2(a, y, 0, FINE); else put2(a, y, 0, ROSE);
    for (let a = -4; a <= 4; a++) { put2(a, h - 4, 0, CARVED); put2(a, h - 1, 0, CUT); for (let y = h; y <= h + 2; y++) put2(a, y, 0, Math.abs(Math.abs(a) - 2) <= h + 2 - y && Math.abs(a) > 0 ? FINE : DEEP); put2(a, h + 3, 0, ROSE); }
    for (let y = 1; y <= 4; y++) for (let a = -1; a <= 1; a++) for (let w = 0; w <= 1; w++) put2(a, y, w, y === 4 && a ? CARVED : "air"); };
  for (const { x, h } of TOMBS) { room(x - 3, 3146, x + 3, 3152, F + 6, rock, F); facade((a, y, w, b) => put(x + a, F + y, 3154 - w, b), h); box(x - 1, F, 3153, x + 1, F, 3154, CUT); put(x, F + 6, 3149, HANG); box(x - 3, F + 1, 3146, x - 3, F + 1, 3148, HALF); for (let q = 3155; q <= 3156; q++) box(x - 1, F, q, x + 1, F, q, CUT); }
  { const T = { z: 3162, x: -2616 }; room(T.x + 2, T.z - 3, T.x + 8, T.z + 3, F + 6, rock, F); facade((a, y, w, b) => put(T.x + w, F + y, T.z + a, b), 14); box(T.x, F, T.z - 1, T.x + 1, F, T.z + 1, CUT); put(T.x + 5, F + 6, T.z, HANG); for (let x = T.x - 6; x < T.x; x++) for (let z = T.z - 4; z <= T.z + 4; z++) for (let y = F + 1; y <= F + 18; y++) if (get(x, y, z) !== "air") put(x, y, z, "air"); box(T.x - 6, F, T.z - 4, T.x - 1, F, T.z + 4, FINE); box(T.x + 8, F + 1, T.z - 2, T.x + 8, F + 1, T.z + 2, FINE); }

  /* ---- The theatre, cut from the rock like all the rest ---- */
  { const { x: a, z: c, inner, rows } = THEATRE; for (let z = c; z <= c + inner + rows + 2; z++) for (let x = a - inner - rows - 2; x <= a + inner + rows + 2; x++) { const r = Math.hypot(x - a, z - c), k = Math.floor(r - inner) + 1, w = Math.abs(x - a) > z - c ? (x > a ? "e" : "w") : "s"; if (r < inner) { put(x, F, z, CUT); continue; } if (r >= inner + rows + 2 || !sky[at(x, F + 1, z)]) continue;
      const n = Math.min(k, rows); for (let y = F; y < F + n; y++) put(x, y, z, rock(x, y, z)); put(x, F + n, z, k > rows ? FINE : stair(w)); } 
    for (const x of [a - 8, a, a + 8]) { const z = c + Math.round(Math.sqrt((inner + rows + 1) ** 2 - (x - a) ** 2)); put(x, F + rows + 1, z, LAMP); } for (const x of [a - 5, a + 5]) box(x, F + 1, c - 4, x, F + (x < a ? 5 : 3), c - 4, "cut_sandstone"); } // broken columns of the stage

  /* ---- Before the Siq: three djinn blocks, and the arch that once spanned the gorge ---- */
  for (const [x, z, h] of [[-2652, 3092, 6], [-2628, 3093, 7]]) { box(x - 2, F, z - 2, x + 2, F + h, z + 2, FINE); for (let y = F + 2; y < F + h; y++) for (const i of [-1, 1]) { put(x + i, y, z - 2, DEEP); } box(x - 1, F + h + 1, z - 1, x + 1, F + h + 1, z + 1, CUT); }
  for (let x = -2647; x <= -2633; x++) for (let y = F + 9; y <= F + 12; y++) if (Math.abs(x + 2640) / 7 + (F + 9 - y) / 40 > 0 && y - F - 9 >= 2 - Math.abs(x + 2640) / 2) for (let z = 3099; z <= 3100; z++) if (sky[at(x, y, z)]) put(x, y, z, y === F + 12 ? CUT : FINE);

  /* ---- Lamps in the Siq in niches by the wall, a merchant's stall, desert plants ---- */
  { let was = -9; for (const [a, b, s] of path) { if (s < was + 0.62 || b > 3151) continue; for (const [i, j] of (Math.floor(s * 2) % 2 ? [[1, 0], [-1, 0]] : [[-1, 0], [1, 0]])) { let x = Math.round(a), z = Math.round(b), n = 0; while (sky[at(x, F + 3, z)] && n++ < 7) { x += i; z += j; } if (n < 1 || n > 6 || !get(x, F + 2, z) || get(x, F + 2, z) === "air" || get(x + i, F + 3, z + j) === "air") continue; put(x, F + 3, z, LAMP); was = s; break; } } }
  { const x = -2624, z = 3158; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) put(x + i - 4, F + 4, z + j - 3, i % 2 ? "white_wool" : "red_wool"); for (const i of [-4, 0]) for (const j of [-3, 0]) box(x + i, F + 1, z + j, x + i, F + 3, z + j, "acacia_fence"); box(x - 3, F + 1, z, x - 1, F + 1, z, "barrel|facing_direction=1"); put(x - 2, F + 1, z - 2, "red_carpet"); put(x - 3, F + 1, z - 2, "orange_carpet"); put(x - 1, F + 1, z - 2, "yellow_carpet"); put(x - 2, F + 2, z, LAMP); put(x + 1, F + 1, z - 1, "hay_block|pillar_axis=y"); }
  for (const [x, z] of [[-2656, 3158], [-2622, 3168], [-2668, 3167], [-2660, 3168]]) if (get(x, F + 1, z) === "air") { put(x, F, z, CUT); put(x, F + 1, z, LAMP); }
  // The hill has sand and gravel that would fall into what is cleared below it: solid rock takes their place first
  const wide = new Uint8Array(W * D); for (let i = 0; i < sky.length; i++) if (sky[i]) { const a = i % W, c = Math.floor(i / W) % D; for (let w = Math.max(0, c - 3); w <= Math.min(D - 1, c + 3); w++) for (let u = Math.max(0, a - 3); u <= Math.min(W - 1, a + 3); u++) wide[w * W + u] = 1; }
  for (const { x } of TOMBS) for (let z = 3143; z < 3156; z++) for (let u = x - 6; u <= x + 6; u++) wide[(z - SITE.z1) * W + u - SITE.x1] = 1;
  for (let z = FRONT; z <= SITE.z2; z++) for (let x = X - 15; x <= X + 15; x++) wide[(z - SITE.z1) * W + x - SITE.x1] = 1; for (let z = 3155; z <= 3169; z++) for (let x = -2617; x <= SITE.x2; x++) wide[(z - SITE.z1) * W + x - SITE.x1] = 1;
  const firm = []; for (let z = SITE.z1; z <= SITE.z2; z++) { let run; for (let x = SITE.x1; x <= SITE.x2; x++) { const g = ground(x, z); if (g <= F || !wide[(z - SITE.z1) * W + x - SITE.x1]) { run = undefined; continue; }
    for (let y = F + 1; y <= g; y++) if (!get(x, y, z)) put(x, y, z, "hardened_clay"); if (run?.[4] === g) run[3] = x; else firm.push((run = [x, F + 1, z, x, g, z, "hardened_clay"])); } }
  const placed = done(); placed.boxes.unshift(...firm);
  return (made = { name: "Petra", view: [X + 0.5, F + 1, 3160.5], look: [X, F + 22, FRONT], ground: hill, ...placed });
}
