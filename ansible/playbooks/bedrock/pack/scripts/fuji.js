// Mount Fuji geometry in world coordinates. Pure: no Minecraft imports, so worldgen/ can test and render it.
export const REGION = { x: -176, z: -672, w: 448, d: 496 };
export const PEAK = { x: 48, z: -440 }, BASE = 67, FLOOR = 56, LAKE = { x: -72, z: -212, rx: 40, rz: 15, y: 66 };
const R = 220, RISE = 224, K = 1.4, RIM = 15, DEEP = 7;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, t) => a + (b - a) * t;
export function hash(x, z, s = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, z, size, s) {
  const a = Math.floor(x / size), b = Math.floor(z / size), u = smooth(x / size - a), v = smooth(z / size - b);
  return lerp(lerp(hash(a, b, s), hash(a + 1, b, s), u), lerp(hash(a, b + 1, s), hash(a + 1, b + 1, s), u), v) * 2 - 1;
}
export const cone = (r) => BASE + RISE * ((Math.exp(K * clamp(1 - r / R)) - 1) / (Math.exp(K) - 1));
const coneInv = (h) => R * (1 - Math.log(((h - BASE) / RISE) * (Math.exp(K) - 1) + 1) / K);
const RIM_Y = cone(RIM);
export const SUMMIT = { x: PEAK.x, y: Math.round(RIM_Y - DEEP) + 1, z: PEAK.z };

/* Trail: points one block apart with a height each */
const APPROACH = [[-154, -177], [-154, -186], [-128, -189], [-90, -188], [-48, -188], [-26, -196], [-21, -212], [-23, -230], [-30, -248], [-60, -262]];
export const STREAM = [[-28, -312], [-40, -280], [-39, -256], [-48, -236], [-56, -222]];
export const marks = {};
function makeTrail() {
  const pts = [];
  for (let i = 0; i + 1 < APPROACH.length; i++) {
    const [a, b] = [APPROACH[i], APPROACH[i + 1]], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let k = 0; k < n; k++) { const x = lerp(a[0], b[0], k / n), z = lerp(a[1], b[1], k / n); pts.push([x, z, cone(Math.hypot(x - PEAK.x, z - PEAK.z))]); }
  }
  marks.torii = pts.length;
  // Two wraps at constant grade; the grade is chosen so the wrap ends at r=46.
  const [sx, sz] = APPROACH.at(-1), a0 = Math.atan2(sz - PEAK.z, sx - PEAK.x), h0 = cone(Math.hypot(sx - PEAK.x, sz - PEAK.z)), h1 = cone(46);
  const wrap = (g) => { const out = []; let h = h0, a = a0, r = coneInv(h); while (h < h1) { out.push([PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r, h]); h += g; const q = coneInv(h); a -= Math.sqrt(Math.max(0, 1 - (r - q) ** 2)) / r; r = q; } return { out, turn: a0 - a, a }; };
  let lo = 0.03, hi = 0.5; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; wrap(m).turn > 4 * Math.PI ? (lo = m) : (hi = m); }
  const spiral = wrap(lo); marks.huts = [0.2, 0.42, 0.64, 0.86].map((f) => pts.length + Math.round(spiral.out.length * f)); pts.push(...spiral.out); marks.snow = pts.length;
  // Switchbacks
  let h = h1, r = 46, a = spiral.a, dir = 1; const mid = a + 24 / r;
  while (r > RIM + 0.5) {
    pts.push([PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r, h]);
    h += 0.24; const q = coneInv(Math.min(h, RIM_Y)); a += (dir * Math.sqrt(Math.max(0, 1 - (r - q) ** 2))) / r; r = q;
    if (Math.sign(a - mid) === dir && Math.abs(a - mid) * r > 23) dir = -dir;
  }
  marks.rim = pts.length;
  for (let q = RIM; q > 0; q -= 1) pts.push([PEAK.x + Math.cos(a) * q, PEAK.z + Math.sin(a) * q, RIM_Y - DEEP * ((RIM - q) / RIM)]);
  // Steady the grade so every half step is at least a block from the next
  for (let i = 1; i < marks.rim; i++) pts[i][2] = clamp(pts[i][2], pts[i - 1][2] - 0.4, pts[i - 1][2] + 0.4);
  marks.angle = a;
  return pts.map(([x, z, y]) => [x, z, Math.round(y * 2) / 2]);
}
export const TRAIL = makeTrail();
export const key = (x, z) => (z - REGION.z) * REGION.w + (x - REGION.x);
const inside = (x, z) => x >= REGION.x && z >= REGION.z && x < REGION.x + REGION.w && z < REGION.z + REGION.d;
function near(points, reach) {
  const m = new Map();
  points.forEach(([px, pz, h], i) => {
    for (let z = Math.floor(pz - reach); z <= pz + reach + 1; z++) for (let x = Math.floor(px - reach); x <= px + reach + 1; x++) {
      const d = Math.hypot(x - px, z - pz); if (d > reach || !inside(x, z)) continue;
      const k = key(x, z), q = m.get(k); if (!q || d < q.d) m.set(k, { d, h, i });
    }
  });
  return m;
}
export const trailMap = near(TRAIL, 6);
const streamPts = []; for (let i = 0; i + 1 < STREAM.length; i++) for (let k = 0; k < 40; k++) { const x = lerp(STREAM[i][0], STREAM[i + 1][0], k / 40), z = lerp(STREAM[i][1], STREAM[i + 1][1], k / 40); streamPts.push([x, z, Math.max(LAKE.y + 1, Math.floor(cone(Math.hypot(x - PEAK.x, z - PEAK.z))))]); }
export const streamMap = near(streamPts, 3.5);
export const lakeD = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);

// How much of the natural land is replaced: 1 = all of it
export function weight(x, z) {
  const mount = smooth((R + 4 - Math.hypot(x - PEAK.x, z - PEAK.z)) / 24);
  let garden = smooth((20 - x) / 12) * smooth((x + 176) / 6 + (z > -182 ? 1 : 0)) * smooth((z + 268) / 14);
  if (x > -18) garden *= smooth((-177 - z) / 12);
  return Math.max(mount, garden, trailMap.has(key(x, z)) ? 1 : 0);
}
export function shape(x, z) {
  const dx = x - PEAK.x, dz = z - PEAK.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  let h = cone(r);
  if (r < RIM + 2) h = r < 9 ? RIM_Y - DEEP : lerp(RIM_Y - DEEP, RIM_Y, smooth((r - 9) / 5));
  const rough = clamp((r - 18) / 30) * clamp((R - r) / 60);
  h += rough * (noise(x, z, 26, 1) * 4 + noise(x, z, 9, 2) * 1.6 + Math.sin(a * 17 + noise(x, z, 40, 3) * 2) * 1.8);
  const hoei = Math.hypot(x - (PEAK.x + 62), z - (PEAK.z + 46));
  if (hoei < 26) h -= 15 * smooth(1 - hoei / 26); else if (hoei < 34) h += 2.5 * Math.sin(((hoei - 26) / 8) * Math.PI);
  return h;
}
const SURFACE = {
  low: ["grass_block"], mid: ["grass_block", "coarse_dirt", "podzol", "grass_block"], red: ["granite", "packed_mud", "coarse_dirt", "red_terracotta", "granite"],
  rock: ["tuff", "basalt", "blackstone", "andesite", "tuff"], snow: ["snow"],
};
// Final column: {y, top, under, water, deck}. y is the top solid block; slab adds half a block on top.
export function column(x, z) {
  const k = key(x, z), t = trailMap.get(k), s = streamMap.get(k), lake = lakeD(x, z), r = Math.hypot(x - PEAK.x, z - PEAK.z), a = Math.atan2(z - PEAK.z, x - PEAK.x);
  let h = shape(x, z), c = {};
  if (lake < 1.6) h = lerp(BASE, h, smooth((lake - 1.05) / 0.5));
  if (s) h = s.d < 1.6 ? s.h - 2 : lerp(s.h, h, smooth((s.d - 2.4) / 1.4));
  if (s && s.d < 1.6) c.water = s.h - 1;
  if (lake < 1) { h = LAKE.y - 1 - Math.round(4 * smooth((1 - lake) * 1.6)); c.water = LAKE.y; }
  const wet = c.water !== undefined;
  if (t && !(wet && lake >= 1)) h = t.d <= 2.1 ? t.h : lerp(t.h, h, smooth((t.d - 2.1) / 3.9));
  if (s && !wet && s.d < 3.2 && !(t && t.d <= 2.1)) h = Math.max(h, s.h);
  if (wet && lake >= 1 && t && t.d < 3.6) { c.water = Math.min(c.water, Math.floor(t.h) - 1); h = Math.min(h, c.water - 1); }
  const y = Math.floor(h), n = hash(x, z, 7), pick = (l) => l[Math.floor((noise(x, z, 7, 5) * 0.5 + 0.5 + (n - 0.5) * 0.5) * l.length * 0.999 + l.length) % l.length];
  const snow = 202 + 18 * Math.sin(a * 9 + noise(x, z, 30, 9) * 2.5) + 10 * noise(x, z, 12, 8), band = y + noise(x, z, 14, 6) * 9;
  c.zone = r < 9 ? "crater" : y > snow ? "snow" : band > 168 ? "rock" : band > 122 ? "red" : band > 98 ? "mid" : "low";
  c.y = y; c.top = c.zone === "crater" ? pick(["blackstone", "basalt", "tuff"]) : pick(SURFACE[c.zone]); c.under = ["low", "mid"].includes(c.zone) ? "dirt" : c.zone === "snow" ? "snow" : "stone";
  if (wet) { c.top = n < 0.3 ? "clay" : "sand"; if (t && t.d <= 2.1 && lake >= 1) c.deck = t.h; }
  else if (t && t.d <= 2.1) {
    c.trail = true; const paved = c.zone === "low" ? ["dirt_path"] : c.zone === "mid" ? ["packed_mud"] : ["cobblestone", "andesite", "cobblestone"];
    c.top = paved[Math.floor(n * paved.length)]; if (t.h - y > 0.4) { c.slab = true; if (c.top === "dirt_path") c.top = "packed_mud"; } else if (c.top === "dirt_path") c.top = "packed_mud";
  }
  return c;
}

/* Structures: Map "x,y,z" -> block, plus animal homes */
const st = (id, d, up = false) => `${id}|weirdo_direction=${{ e: 0, w: 1, s: 2, n: 3 }[d]},upside_down_bit=${up}`;
function structures() {
  const m = new Map(), set = (x, y, z, b) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (inside(x, z) || z >= -177) m.set(`${x},${y},${z}`, b); };
  const box = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) set(x, y, z, b); };
  const torii = (x, y, z, along, half = 3, tall = 6) => {
    const p = (o, yy, b, w = 0) => along === "x" ? set(x + o, yy, z + w, b) : set(x + w, yy, z + o, b);
    for (const o of [-half, half]) { for (let yy = y - 4; yy <= y + tall; yy++) p(o, yy, yy < y ? "stone_bricks" : yy === y ? "polished_blackstone" : "red_concrete"); }
    for (let o = -half - 1; o <= half + 1; o++) p(o, y + tall - 2, "red_concrete");
    for (let o = -half - 2; o <= half + 2; o++) { p(o, y + tall + 1, "red_concrete"); p(o, y + tall + 2, "polished_blackstone"); }
    p(-half - 3, y + tall + 2, "polished_blackstone"); p(half + 3, y + tall + 2, "polished_blackstone"); p(0, y + tall - 1, "gold_block"); p(0, y + tall, "red_concrete");
  };
  const at = (i) => { const [x, z, h] = TRAIL[i], [a, b] = [TRAIL[Math.max(0, i - 2)], TRAIL[Math.min(TRAIL.length - 1, i + 2)]]; return { x: Math.round(x), z: Math.round(z), y: Math.ceil(h) + 1, along: Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? "z" : "x" }; };
  // Castle north gate: opens the rampart and joins the plot road
  box(-155, 68, -176, -152, 75, -176, "air"); box(-154, 67, -176, -153, 67, -157, "cobblestone"); torii(-153, 68, -178, "x", 3, 6);
  for (const i of [marks.torii - 12, marks.snow + 6]) { const p = at(i); torii(p.x, p.y, p.z, p.along); }
  { const p = at(marks.rim - 3); torii(p.x, p.y, p.z, p.along, 3, 5); }
  // Lanterns beside the trail
  for (let i = 8; i < marks.rim - 4; i += 11) {
    const [x, z] = TRAIL[i], [x2, z2] = TRAIL[i + 1], l = Math.hypot(x2 - x, z2 - z) || 1, s = (i / 11) % 2 < 1 ? 1 : -1, px = Math.round(x + (-(z2 - z) / l) * 3.2 * s), pz = Math.round(z + ((x2 - x) / l) * 3.2 * s);
    const t = trailMap.get(key(px, pz)); if (!inside(px, pz) || (t && t.d <= 2.1) || lakeD(px, pz) < 1.02 || (streamMap.get(key(px, pz))?.d ?? 9) < 2.5) continue;
    const y = column(px, pz).y; set(px, y + 1, pz, "stone_brick_wall"); set(px, y + 2, pz, "lantern|hanging=false");
  }
  // Rest huts on the downhill side, on stone footings
  const homes = [];
  for (const i of marks.huts) {
    const [x, z, h] = TRAIL[i], a = Math.atan2(z - PEAK.z, x - PEAK.x), r = Math.hypot(x - PEAK.x, z - PEAK.z) + 7, cx = Math.round(PEAK.x + Math.cos(a) * r), cz = Math.round(PEAK.z + Math.sin(a) * r), y = Math.floor(h);
    const ew = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)), out = ew ? Math.sign(Math.cos(a)) : Math.sign(Math.sin(a));
    box(cx - 3, y - 14, cz - 3, cx + 3, y - 1, cz + 3, "stone_bricks"); box(cx - 3, y, cz - 3, cx + 3, y, cz + 3, "spruce_planks"); box(cx - 3, y + 1, cz - 3, cx + 3, y + 7, cz + 3, "air");
    for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) {
      const e = Math.max(Math.abs(u), Math.abs(v)) === 3, c = Math.abs(u) === 3 && Math.abs(v) === 3; if (!e) continue;
      for (let q = 1; q <= 3; q++) set(cx + u, y + q, cz + v, c ? "dark_oak_log|pillar_axis=y" : q === 2 && (u === 0 || v === 0) ? "white_stained_glass" : "white_terracotta");
    }
    for (let q = 0; q < 4; q++) for (let u = -4 + q; u <= 4 - q; u++) for (let v = -4 + q; v <= 4 - q; v++) if (q === 3 || Math.max(Math.abs(u), Math.abs(v)) === 4 - q) set(cx + u, y + 4 + q, cz + v, "dark_oak_planks");
    // Door faces the trail; a deck joins the two
    for (let q = 3; q <= 7; q++) for (const w of [-1, 0, 1]) { const u = ew ? -out * q : w, v = ew ? w : -out * q, t = trailMap.get(key(cx + u, cz + v)); if (q > 3 && t && t.d <= 2.1) continue; if (q === 3 && w) continue; box(cx + u, y + 1, cz + v, cx + u, y + 3, cz + v, "air"); set(cx + u, y, cz + v, "spruce_planks"); }
    set(cx + 2, y + 1, cz + 2, "campfire"); set(cx - 2, y + 1, cz + 2, "barrel|facing_direction=1"); set(cx - 2, y + 1, cz - 2, "crafting_table"); set(cx, y + 6, cz, "dark_oak_planks"); set(cx, y + 5, cz, "lantern|hanging=true");
    homes.push(["cat", cx, y + 1, cz, 1]);
  }
  // Five-storey pagoda by the lake
  { const px = -6, pz = -212; box(px - 6, FLOOR, pz - 6, px + 6, BASE, pz + 6, "stone_bricks"); let y = BASE + 1;
    for (let f = 0; f < 5; f++) { const w = 5 - Math.floor(f * 0.7); box(px - w, y, pz - w, px + w, y + 4, pz + w, "air");
      for (let u = -w; u <= w; u++) for (let v = -w; v <= w; v++) { const e = Math.max(Math.abs(u), Math.abs(v)) === w, c = Math.abs(u) === w && Math.abs(v) === w; set(px + u, y - 1, pz + v, "dark_oak_planks"); if (e) for (let q = 0; q < 4; q++) set(px + u, y + q, pz + v, c || q === 3 ? "red_concrete" : q === 1 && Math.abs(u + v) % 2 === 1 ? "white_stained_glass" : "white_concrete"); }
      for (let q = 0; q < 3; q++) for (let u = -w - 3 + q; u <= w + 3 - q; u++) for (let v = -w - 3 + q; v <= w + 3 - q; v++) if (Math.max(Math.abs(u), Math.abs(v)) > w - 1 && Math.max(Math.abs(u), Math.abs(v)) >= w + 2 - q) set(px + u, y + 4 + (q > 0 ? 1 : Math.abs(u) === w + 3 && Math.abs(v) === w + 3 ? 1 : 0), pz + v, q === 2 ? "dark_oak_planks" : "deepslate_tiles");
      box(px - w, y + 5, pz - w, px + w, y + 5, pz + w, "dark_oak_planks"); set(px, y + 4, pz, "lantern|hanging=true"); for (let q = -1; q <= 4; q++) if (f < 4 || q < 0) set(px + 2, y + q, pz - w + 1 + (f % 2 ? 0 : 0), "ladder|facing_direction=3");
      y += 6; }
    for (let f = 0; f < 5; f++) { const w = 5 - Math.floor(f * 0.7), b = BASE + 1 + 6 * f; for (let q = -1; q <= 5; q++) if ((f > 0 || q >= 0) && (f < 4 || q < 0)) { set(px + 1, b + q, pz - 1, "dark_oak_planks"); set(px + 1, b + q, pz, "ladder|facing_direction=3"); } set(px + 2, b, pz - w + 1, "air"); for (let q = 0; q <= 4; q++) set(px + 2, b + q, pz - w + 1, "air"); if (f < 5) set(px + 2, b - 1, pz - w + 1, "dark_oak_planks"); }
    box(px - 5, BASE + 1, pz, px - 5, BASE + 3, pz, "air"); for (let q = 0; q < 3; q++) for (let u = -3 + q; u <= 3 - q; u++) for (let v = -3 + q; v <= 3 - q; v++) set(px + u, y + q - 1, pz + v, "deepslate_tiles"); for (let q = 2; q < 8; q++) set(px, y + q, pz, "gold_block"); set(px, y + 8, pz, "lightning_rod|facing_direction=1");
    for (let x = -21; x <= px - 6; x++) for (const z of [pz - 1, pz, pz + 1]) if (!((trailMap.get(key(x, z))?.d ?? 9) <= 2.1)) set(x, BASE, z, "stone_bricks"); }
  // Lake pier
  for (let z = -193; z >= -206; z--) for (const x of [-73, -72, -71]) { set(x, BASE, z, "spruce_planks"); if (z % 4 === 0 && x !== -72) { box(x, 61, z, x, 66, z, "spruce_log|pillar_axis=y"); set(x, 68, z, "spruce_fence"); set(x, 69, z, "lantern|hanging=false"); } }
  // Crater shrine opposite the way in
  { const a = marks.angle + Math.PI, x = Math.round(PEAK.x + Math.cos(a) * 5), z = Math.round(PEAK.z + Math.sin(a) * 5), y = SUMMIT.y - 1; box(x - 2, y, z - 2, x + 2, y, z + 2, "smooth_stone"); for (const u of [-2, 2]) for (const v of [-2, 2]) box(x + u, y + 1, z + v, x + u, y + 3, z + v, "red_concrete"); set(x, y + 1, z, "gold_block"); set(x, y + 2, z, "bell");
    for (let q = 0; q < 3; q++) for (let u = -3 + q; u <= 3 - q; u++) for (let v = -3 + q; v <= 3 - q; v++) set(x + u, y + 4 + q, z + v, "polished_blackstone"); set(x, y + 7, z, "gold_block"); set(x, y + 3, z, "lantern|hanging=true"); }
  return { m, homes };
}
export const { m: STRUCTURES, homes: HUT_CATS } = structures();
const blocked = new Set(); for (const q of STRUCTURES.keys()) { const [x, , z] = q.split(",").map(Number); for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) if (inside(x + u, z + v)) blocked.add(key(x + u, z + v)); }

/* Trees: one candidate per 8x8 cell */
export const TREES = [];
for (let cz = REGION.z; cz < REGION.z + REGION.d; cz += 8) for (let cx = REGION.x; cx < REGION.x + REGION.w; cx += 8) {
  const x = cx + 1 + Math.floor(hash(cx, cz, 11) * 7), z = cz + 1 + Math.floor(hash(cx, cz, 12) * 7), k = key(x, z), r = Math.hypot(x - PEAK.x, z - PEAK.z), n = hash(cx, cz, 13);
  if (weight(x, z) < 1 || blocked.has(k) || trailMap.has(k) || streamMap.has(k) || lakeD(x, z) < 1.12 || x < REGION.x + 5 || z > -183 || x > REGION.x + REGION.w - 6) continue;
  const c = column(x, z), garden = z > -258 && r > 178;
  if (garden ? n < 0.62 : c.y < 132 && n < 0.8 - Math.max(0, c.y - 105) / 45) TREES.push({ x, z, y: c.y + 1, kind: garden ? "cherry" : hash(cx, cz, 14) < 0.12 ? "birch" : "spruce", h: 6 + Math.floor(hash(cx, cz, 15) * 5) });
}
export function treeCells({ x, y, z, kind, h }) {
  const out = [], leaf = `${kind}_leaves|persistent_bit=true`, seen = new Set(), put = (a, b, c, m) => { const k = `${a},${b},${c}`; if (!seen.has(k)) { seen.add(k); out.push([a, b, c, m]); } };
  if (kind === "cherry") h = 5 + (h % 2);
  for (let i = 0; i < h; i++) put(x, y + i, z, `${kind}_log|pillar_axis=y`);
  const layer = (yy, r) => { const R = Math.ceil(r); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (Math.hypot(a, b) <= r + 0.2) put(x + a, yy, z + b, leaf); };
  if (kind === "spruce") { for (let i = 2; i <= h; i++) layer(y + i, i === h ? 0 : (h - i) % 2 ? Math.min(2.4, 0.8 + (h - i) * 0.35) : Math.min(1.8, 0.4 + (h - i) * 0.25)); put(x, y + h + 1, z, leaf); }
  else for (const [d, r] of kind === "cherry" ? [[-2, 2.4], [-1, 3.4], [0, 3], [1, 1.6]] : [[-2, 2.2], [-1, 2.2], [0, 1.2], [1, 0]]) layer(y + h + d, r);
  return out;
}

/* Animals: [type, x, y, z, count] */
export const ANIMALS = [...HUT_CATS];
{ const ground = (x, z) => { const c = column(x, z); return c.y + 1; }, polar = (deg, r) => [Math.round(PEAK.x + Math.cos((deg * Math.PI) / 180) * r), Math.round(PEAK.z + Math.sin((deg * Math.PI) / 180) * r)];
  const herd = (type, n, x, z, y) => ANIMALS.push([type, x, y ?? ground(x, z) + 1, z, n]);
  for (const d of [20, 75, 130, 200, 260, 320]) herd("fox", 3, ...polar(d, 160)); for (const d of [0, 60, 140, 220, 300]) herd("goat", 3, ...polar(d, 72)); for (const d of [50, 110, 170, 240, 340]) herd("pig", 3, ...polar(d, 178));
  herd("rabbit", 4, -140, -205); herd("rabbit", 4, -130, -236); herd("chicken", 4, -112, -192); herd("chicken", 3, -34, -205);
  herd("bee", 3, -120, -222, 73); herd("bee", 3, -60, -240, 78); herd("frog", 4, -108, -214, 68); herd("salmon", 6, -72, -212, 64); herd("salmon", 5, -58, -212, 64); }
