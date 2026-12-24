// The Statue of Liberty at one and a half times life size, on its own island in the lake north of the castle. It faces south (+z).
// Heights f count from the lawn: f 0 is the grass, people stand on it at f 1. x and z count from the middle of the statue.
// Inside: a hall in the pedestal, a lift and stairs up to the balcony, a winding stair to the crown and a ladder to the torch.
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const GROUND = 64, ORIGIN = { x: 300, z: -1280 }, FORT = 9, BASE = 30, HEEL = 70; // tops of the star fort, its stepped foundation and the pedestal
const R = 84, SOUTH = 96, LOW = -34, HIGH = 146, W = 2 * R + 1, D = R + SOUTH + 1, H = HIGH - LOW + 1, O = ORIGIN, G = GROUND, SEA = -2; // the lake's surface is at y 62
const SKIN = "waxed_oxidized_copper", FOLD = "waxed_oxidized_cut_copper", EDGE = "waxed_oxidized_chiseled_copper", STONE = "smooth_sandstone", TRIM = "cut_sandstone", ROUGH = "sandstone", WALL = "stone_bricks", LAMP = "sea_lantern";
const HANG = "lantern|hanging=true", STAND = "lantern|hanging=false", RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (id, d) => `${id}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`, LADDER = "ladder|facing_direction=3";
const chance = (x, z, n = 0) => { let h = 2166136261; for (const q of [x, z, n]) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
const mix = (table, y) => { let i = 0; while (i < table.length - 2 && table[i + 1][0] <= y) i++; const [a, ...p] = table[i], [b, ...q] = table[i + 1], t = Math.max(0, Math.min(1, (y - a) / (b - a))); return p.map((v, k) => v + (q[k] - v) * t); };

/* ---- The figure. h counts from her heel; 1 where there is copper, 2 for a fold's shadow, 3 for gold ---- */
export const CROWN = 48, CHEST = 33; // floors inside: the room in the crown, and the landing where the stair ends
const ROBE = [[0, 9.4, 8.4], [3, 8.8, 7.9], [12, 8.3, 7.5], [22, 8, 7.2], [28, 7.6, 6.6], [33, 7.7, 6.3], [37, 7.4, 5.6], [39.5, 6, 4.6], [41, 4, 3.6], [42.5, 3.2, 3.2], [45, 3, 3.2]]; // half width, half depth
const capsule = (p, a, b, r1, r2) => { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]), t = Math.max(0, Math.min(1, ab.reduce((s, v, i) => s + v * ap[i], 0) / ab.reduce((s, v) => s + v * v, 0))); return Math.hypot(...ap.map((v, i) => v - ab[i] * t)) - (r1 + (r2 - r1) * t); };
export const ARM = { x: -8, z: 0 }; // the ladder to the torch runs straight up here
export function figure(x, h, z) {
  const p = [x, h, z], turn = Math.atan2(x, z); // 0 is straight ahead
  // Head, with a face to the south, hair gathered behind and the diadem
  const skull = Math.hypot(x / 4.3, (h - 47.8) / 5.5, (z - 0.4) / 4.7) - 1, diadem = Math.hypot(x, z - 0.2);
  if (h >= 51 && h < 53 && diadem < 5.4 && diadem > 3.2) return h >= 52 ? 4 : 1;
  if (h >= 43 && skull < 0) { const face = z > 2.6; if (face && h > 47 && h < 48 && Math.abs(Math.abs(x) - 2) < 1) return 2; if (face && h > 44 && h < 45 && Math.abs(x) < 1.6) return 2; return !face && h > 45 && Math.cos(h * 2.2 + x) > 0.3 ? 2 : 1; } // eyes, brows, mouth, waves of hair
  if (Math.abs(x) < 0.8 && h > 45.2 && h < 48 && z > 0 && z < 5.8) return 1; // nose
  if (Math.hypot(x / 2.6, (h - 45.8) / 2.6, (z + 4.6) / 2.2) < 1) return 2;
  // Raised right arm (west), its sleeve, and the torch
  const upper = capsule(p, [-6, 37, 0], [-8, 47, 0], 3.5, 2.6), fore = capsule(p, [-8, 47, 0], [-8, 57, 0], 2.6, 1.9); if (Math.min(upper, fore) < 0) return 1;
  const sleeve = capsule(p, [-7, 38, -0.6], [-8.2, 46, -1.4], 4.4, 3.1); if (sleeve < 0) return Math.cos(Math.atan2(x + 8, z) * 5 + h * 0.4) > 0.3 ? 2 : 1;
  const t = Math.hypot(x - ARM.x, z - ARM.z); if (h >= 57 && h < 60 && t < 1.8 + (h - 57) * 0.45) return 4; if (h >= 60 && h < 61 && t < 3.7) return 1; if (h >= 61 && h < 62 && t < 3.7 && t >= 2.9) return 5;
  // Left arm (east) and the tablet it holds, turned a little outward
  if (capsule(p, [6.2, 37, 0], [9.6, 29.5, 1.5], 3.3, 2.6) < 0 || capsule(p, [9.6, 29.5, 1.5], [7.2, 27, 7], 2.5, 1.6) < 0) return Math.cos(h * 1.6 + x) > 0.4 ? 2 : 1;
  { const a = 0.5, u = (x - 8.4) * Math.cos(a) - (z - 6) * Math.sin(a), w = (x - 8.4) * Math.sin(a) + (z - 6) * Math.cos(a) + (h - 32) * 0.12; if (Math.abs(u) < 3.2 && Math.abs(w) < 0.8 && h >= 26 && h < 38) return Math.abs(u) > 2.3 || h < 27 || h >= 37 ? 4 : 1; }
  // Robe: deep upright folds below, and the cloak thrown from her left shoulder to the right hip
  if (h >= 0 && h <= 45) {
    const [a, b] = mix(ROBE, h), r = Math.hypot(x / a, z / b), low = Math.max(0, 1 - h / 36), wave = Math.cos(turn * 11 + Math.sin(h * 0.11) * 1.2), fold = h < 41 ? 0.085 * low * wave + 0.02 * wave : 0;
    const cloak = h > 14 + 1.5 * x + 9 && h < 40 && z > -9 ? 0.07 : 0, hem = cloak && Math.abs(h - (23 + 1.5 * x)) < 1.6; if (r < 1 + fold + cloak) return hem || (h < 41 && wave < -0.35 && r > 0.8) ? 2 : cloak && Math.cos((h - 1.5 * x) * 1.1) > 0.75 ? 2 : 1;
    if (h < 2 && z > 6 && z < 10.6 && [-3.2, 3].some((f) => Math.abs(x - f) < 1.6)) return 1; // toes
  }
  return 0;
}
// The seven rays, as lines from the diadem
export const RAYS = [-75, -50, -25, 0, 25, 50, 75].map((d) => { const a = (d * Math.PI) / 180; return [Math.sin(a), Math.cos(a)]; });

/* ---- Ground plan of the fort: an eleven-pointed star ---- */
const star = (x, z) => { const t = (((Math.atan2(x, -z) / (2 * Math.PI)) * 11) % 1 + 1) % 1, k = Math.abs(t - 0.5) * 2; const inner = 39, outer = 54, half = Math.PI / 11, a = (1 - k) * half, r = Math.hypot(x, z); // one straight side from a point to the notch beside it
  const px = outer, qx = inner * Math.cos(half), qy = inner * Math.sin(half), nx = qy, ny = px - qx, l = Math.hypot(nx, ny); return (px * nx - (r * Math.cos(a) * nx + r * Math.sin(a) * ny)) / l; }; // how far inside the wall
const shore = (x, z) => { const t = Math.atan2(x, z); return (69 + 3 * Math.sin(3 * t + 1) + 2 * Math.sin(7 * t)) - Math.hypot(x, z); };
export const PIER = { x: 3, z1: 60, z2: 92 };

export function liberty() {
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), i3 = (x, f, z) => ((f - LOW) * D + z + R) * W + x + R, inside = (x, f, z) => Math.abs(x) <= R && z >= -R && z <= SOUTH && f >= LOW && f <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, f, z, b) => { if (!inside(x, f, z)) throw new Error(`outside the site: ${x} ${f} ${z}`); grid[i3(x, f, z)] = id(b); };
  const get = (x, f, z) => (inside(x, f, z) ? names[grid[i3(x, f, z)]] : ""), box = (x1, f1, z1, x2, f2, z2, b) => { for (let f = f1; f <= f2; f++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, f, z, b); };
  const bed = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("liberty.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => bed.set(`${x1 + i - O.x},${z - O.z}`, [parseInt(v.replace("~", "")) - G, v[0] === "~"]));

  /* ---- Island: rock from the lake bed up, a sea wall, lawns, trees and paths ---- */
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
    const s = shore(x, z); if (s < -12) continue; const [n] = bed.get(`${x},${z}`), top = s >= 0 ? 0 : Math.round(SEA - 1 + s * 1.6); if (top <= n) continue;
    box(x, Math.max(LOW, n), z, x, top - (s >= 0 ? 1 : 0), z, s >= 0 ? (s < 2.5 ? WALL : "dirt") : chance(x, z) < 0.3 ? "mossy_cobblestone" : "stone"); if (s < 0) continue;
    const r = Math.hypot(x, z), path = s < 4.5 || Math.abs(star(x, z) + 5) < 2 || (Math.abs(x) <= 3 && z > 40); put(x, 0, z, s < 1.2 ? "polished_andesite" : path ? "smooth_stone" : "grass_block"); box(x, 1, z, x, 12, z, "air");
    if (s < 1.2 && !(Math.abs(x) <= 3 && z > 0)) put(x, 1, z, "stone_brick_wall");
    if (!path && star(x, z) < -8 && s > 7 && r > 50 && chance(x, z, 3) < 0.03) put(x, 1, z, ["short_grass", "poppy", "cornflower", "oxeye_daisy"][Math.floor(chance(x, z, 4) * 4)]);
  }
  for (let k = 0; k < 26; k++) { const t = ((k + 0.5) / 26) * 2 * Math.PI, x = Math.round(Math.sin(t) * 61), z = Math.round(Math.cos(t) * 61); if (Math.abs(x) < 9 && z > 0) continue; if (star(x, z) > -4.5 || shore(x, z) < 6) continue;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let q = 5; q <= 9; q++) if (Math.hypot(i, (q - 7) * 1.2, j) < 3 + chance(x + i, z + j, q) * 0.5 && get(x + i, q, z + j) === "air") put(x + i, q, z + j, "oak_leaves|persistent_bit=true"); box(x, 1, z, x, 7, z, "oak_log|pillar_axis=y"); }
  // The pier to the south, with lamps and the flag beside the way in
  { const { x: w, z1, z2 } = PIER; for (let z = z1; z <= z2; z++) for (let x = -w; x <= w; x++) { if (shore(x, z) >= 1.2) continue; put(x, 0, z, Math.abs(x) === w ? "stripped_spruce_log|pillar_axis=z" : "spruce_planks"); box(x, 1, z, x, 4, z, "air"); const n = bed.get(`${x},${z}`)?.[0] ?? -20; if (Math.abs(x) === w && z % 6 === 0) { box(x, Math.max(LOW, n), z, x, 0, z, "stripped_spruce_log|pillar_axis=y"); put(x, 1, z, "spruce_fence"); put(x, 2, z, STAND); } }
    for (let z = z2 - 6; z <= z2; z++) for (const s of [-1, 1]) for (let x = w + 1; x <= w + 5; x++) { put(s * x, 0, z, "spruce_planks"); box(s * x, 1, z, s * x, 4, z, "air"); } }
  { const X = 14, Z = 62; if (get(X, 0, Z)) { box(X, 1, Z, X, 26, Z, "iron_bars"); put(X, 27, Z, "gold_block"); for (let i = 1; i <= 13; i++) for (let j = 0; j < 7; j++) put(X + i, 26 - j, Z, i <= 5 && j < 4 ? ((i + j) % 2 ? "blue_wool" : "white_wool") : j % 2 ? "white_wool" : "red_wool"); } }

  /* ---- Fort Wood ---- */
  for (let z = -56; z <= 56; z++) for (let x = -56; x <= 56; x++) { const s = star(x, z); if (s < 0) continue; put(x, 0, z, WALL);
    if (s < 2.6) { box(x, 1, z, x, FORT, z, s < 1.2 && chance(x, z, 2) < 0.2 ? "cracked_stone_bricks" : WALL); put(x, FORT, z, "polished_andesite"); put(x, FORT + 1, z, s < 1.3 ? "stone_brick_wall" : "air"); }
    else { box(x, 1, z, x, FORT - 1, z, "dirt"); put(x, FORT, z, s > 3 && Math.max(Math.abs(x), Math.abs(z)) > 25 && (Math.abs(x) > 3 && Math.abs(z) > 3) ? "grass_block" : "smooth_stone"); } }
  // Way in through the south wall: a passage at ground level under the terrace, with stairs up beside it
  const front = (() => { let z = 56; while (star(0, z) < 0) z--; return z; })();
  box(-4, 1, 20, 4, 8, front + 1, WALL); box(-3, 0, 20, 3, 0, front + 1, "polished_andesite"); box(-3, 1, 20, 3, 6, front + 1, "air"); for (let z = 23; z < front; z += 5) { put(0, 6, z, HANG); put(0, 7, z, WALL); }
  box(-5, 1, front - 1, 5, 9, front, STONE); box(-3, 1, front - 1, 3, 6, front, "air"); box(-2, 7, front, 2, 7, front, "chiseled_sandstone"); for (const x of [-4, 4]) put(x, 10, front, STAND);
  for (let k = 0; k < FORT; k++) { const z = front - 3 - k; box(5, k + 1, z, 7, FORT + 2, z, "air"); box(5, k + 1, z, 7, k + 1, z, stair("stone_brick", "n")); } // it climbs north from inside the passage
  box(4, 1, front - 4, 4, 3, front - 2, "air"); box(5, 1, front - 2, 7, FORT, front - 2, "air"); box(5, 0, front - 2, 7, 0, front - 2, WALL); box(4, FORT + 1, front - 11, 4, FORT + 1, front - 2, "stone_brick_wall"); box(8, FORT + 1, front - 11, 8, FORT + 1, front - 2, "stone_brick_wall"); box(4, FORT + 1, front - 2, 8, FORT + 1, front - 2, "stone_brick_wall");

  /* ---- The stepped foundation, then the pedestal ---- */
  for (let f = FORT; f <= BASE; f++) { const h = 23 - Math.floor((f - FORT) / 3.5); box(-h, f, -h, h, f, h, (f - FORT) % 7 === 6 ? TRIM : ROUGH); }
  box(-21, 1, -21, 21, FORT, 21, ROUGH);
  const side = (f) => Math.round(14.5 - (3.5 * (f - BASE)) / (HEEL - BASE)); // half the pedestal's width
  for (let f = BASE + 1; f <= HEEL; f++) { const h = side(f); box(-h, f, -h, h, f, h, STONE); }
  for (let f = BASE + 1; f <= HEEL - 8; f += 1) { const h = side(f); if (f % 3 === 0 && f < 40) box(-h, f, -h, h, f, h, TRIM); for (const [a, b] of [[-h, -h], [h, -h], [-h, h], [h, h]]) box(Math.min(a, a - Math.sign(a) * 2), f, Math.min(b, b - Math.sign(b) * 2), Math.max(a, a - Math.sign(a) * 2), f, Math.max(b, b - Math.sign(b) * 2), f % 4 === 0 ? TRIM : "chiseled_sandstone" && STONE); }
  for (const [f, e] of [[BASE + 1, 1], [BASE + 2, 1], [42, 1], [60, 1], [61, 2], [HEEL - 8, 1]]) { const h = side(f) + e; for (let a = -h; a <= h; a++) for (const s of [-h, h]) { put(a, f, s, TRIM); put(s, f, a, TRIM); } if (e > 1) for (let a = -h + 1; a < h; a++) for (const s of [-h + 1, h - 1]) { put(a, f, s, TRIM); put(s, f, a, TRIM); } }
  // Forty shields, as for the states of the time, and the loggia with four columns on each side
  const around = (a, f, d, b) => { for (const [x, z] of [[a, d], [d, -a], [-a, -d], [-d, a]]) put(x, f, z, b); };
  for (let a = -9; a <= 9; a += 2) around(a, 40, side(40), "chiseled_quartz_block|pillar_axis=y");
  for (let f = 45; f <= 57; f++) { const h = side(f); for (let a = -7; a <= 7; a++) { const col = Math.abs(a) === 7 || Math.abs(a) === 3; for (let k = 0; k < 3; k++) around(a, f, h - k, k === 0 && col ? "quartz_pillar|pillar_axis=y" : k === 0 && f === 45 ? "sandstone_wall" : "air"); around(a, f, h - 3, STONE); } }
  for (let a = -7; a <= 7; a++) for (let k = 1; k < 3; k++) around(a, 44, side(45) - k, "smooth_stone"); for (const a of [-5, 0, 5]) around(a, 57, side(57) - 1, HANG);

  /* ---- Inside the pedestal: a hall 40 blocks high would be dull, so three floors round one stair ---- */
  const HALL = 9, room = (f1, f2, h = HALL) => { box(-h, f1, -h, h, f2, h, "air"); };
  box(-20, 1, -20, 20, 7, 20, "air"); box(-20, 0, -20, 20, 0, 20, "polished_andesite"); box(-20, 8, -20, 20, 8, 20, STONE); box(-3, 1, 20, 3, 6, 24, "air"); // the museum in the foundation
  for (const x of [-13, 13]) for (const z of [-13, 0, 13]) { box(x - 1, 1, z - 1, x + 1, 7, z + 1, TRIM); put(x, 4, z + 2, "wall_banner|facing_direction=3"); put(x, 4, z + 2, "air"); } for (let x = -16; x <= 16; x += 8) for (let z = -16; z <= 16; z += 8) if (Math.max(Math.abs(x), Math.abs(z)) > 8) put(x, 8, z, LAMP);
  room(9, 43); room(45, 59, 7); for (const f of [21, 33]) { box(-HALL, f, -HALL, HALL, f, HALL, "spruce_planks"); }
  box(-9, 44, -9, 9, 44, 9, "spruce_planks"); room(HEEL - 9, HEEL - 1, 7); box(-7, HEEL - 10, -7, 7, HEEL - 10, 7, "spruce_planks"); for (const f of [20, 32, 43, 59]) for (const x of [-6, 6]) for (const z of [-6, 6]) put(x, f, z, HANG); for (const x of [-6, 6]) for (const z of [-6, 6]) { put(x, HEEL - 1, z, HANG); }
  // Balcony round the top of the pedestal
  { const f = HEEL - 9, h = side(f) + 3; for (let x = -h; x <= h; x++) for (let z = -h; z <= h; z++) { const m = Math.max(Math.abs(x), Math.abs(z)), s = side(f); if (m > s) { put(x, f, z, "smooth_stone"); if (m < h) { box(x, f + 1, z, x, f + 4, z, "air"); } else { put(x, f, z, TRIM); put(x, f + 1, z, "sandstone_wall"); } } } for (const s of [-1, 1]) { box(-1, f + 1, s > 0 ? 8 : -side(f), 1, f + 3, s > 0 ? side(f) : -8, "air"); box(s > 0 ? 8 : -side(f), f + 1, -1, s > 0 ? side(f) : -8, f + 3, 1, "air"); }
    for (const [x, z] of [[h, h], [-h, h], [h, -h], [-h, -h]]) put(x, f + 2, z, STAND); box(-7, f, -7, 7, f, 7, "spruce_planks"); }

  /* ---- The figure, hollow inside ---- */
  const kinds = [0, SKIN, FOLD, "gold_block", EDGE, "waxed_oxidized_copper_grate", "polished_blackstone"], f0 = HEEL + 1, copper = (x, h, z) => figure(x, h, z);
  box(-14, HEEL + 1, -13, 14, HIGH, 13, "air"); for (let h = 0; h <= 62; h++) for (let z = -12; z <= 12; z++) for (let x = -14; x <= 14; x++) { const k = copper(x, h + 0.5, z); if (k) put(x, f0 + h, z, kinds[k]); }
  for (const [i, [a, b]] of RAYS.entries()) for (let d = 1; d <= (i < 1 ? 7 : 11); d += 0.3) { const x = Math.round(a * d), h = Math.round(51.5 + b * d * 0.95); if (h >= 53 || Math.abs(x) > 4) put(x, f0 + h, 0, EDGE); }
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(ARM.x + i, f0 + 61, j, ARM.x + i, f0 + 63, j, EDGE); // room to stand under the flame
  for (let h = 64; h <= 69; h++) for (let x = -12; x <= -4; x++) for (let z = -4; z <= 4; z++) { const t = Math.hypot(x - ARM.x, z), r = [1.6, 2.2, 2.3, 1.8, 1.1, 0.5][h - 64]; if (r && t < r) put(x, f0 + h, z, t < 1 && h < 67 ? "shroomlight" : "gold_block"); }

  /* ---- Stairs: a winding one on a square plan, half a block at a time, round a middle that stays free for the lift ---- */
  // Each cell of the ring belongs to an angle, and gets a step wherever the stair passes it. per is the height of one turn
  const TURN = (r1, r2, f1, f2, per, step, slab, from = 7) => { for (let z = -r2; z <= r2; z++) for (let x = -r2; x <= r2; x++) { const m = Math.max(Math.abs(x), Math.abs(z)); if (m < r1) continue; box(x, f1 + 1, z, x, f2, z, "air");
    const a = m === Math.abs(x) && x > 0 ? 1 + z / m : m === Math.abs(z) && z > 0 ? 3 - x / m : m === Math.abs(x) ? 5 - z / m : 7 + x / m; // 0..8 round the square
    for (let k = 0; ; k++) { const top = f1 + (((a + from) % 8) / 8 + k) * per, half = Math.floor(top * 2) / 2; if (half > f2) break; if (half <= f1) continue; const f = Math.floor(half); if (half % 1) put(x, f + 1, z, `${slab}|minecraft:vertical_half=bottom`); else put(x, f, z, step); } } };
  // The lift: a column of bubbles in glass in the middle, from the hall to the landing below her shoulders
  const TOP = f0 + CHEST;
  TURN(3, 5, 0, HEEL - 9, 12, "polished_andesite", "polished_andesite_slab"); box(-2, 1, -2, 2, HEEL - 10, 2, STONE);
  TURN(2, 3, HEEL - 9, TOP - 1, 10, "waxed_exposed_copper", "waxed_exposed_cut_copper_slab", 4.5); // it ends where the way to the torch begins
  box(-1, HEEL - 9, -1, 1, TOP - 1, 1, "waxed_copper"); for (let f = HEEL - 6; f < TOP; f += 6) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x, f, z, LAMP); for (let f = 6; f < HEEL - 12; f += 6) for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) put(x, f, z, LAMP);
  put(0, 0, 0, "soul_sand"); box(0, 1, 0, 0, TOP - 1, 0, "water"); box(0, 1, 1, 0, 2, 2, "air"); for (const f of [1, 2]) put(0, f, 1, "wall_sign|facing_direction=5"); put(-1, 1, 1, STONE); put(-1, 2, 1, STONE); // signs hold the water back

  // Landing below the shoulders, the ladder through the neck into the crown, and the one up the arm
  for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { box(x, TOP, z, x, TOP + 3, z, "air"); if (Math.max(Math.abs(x), Math.abs(z)) < 2 && (x || z)) put(x, TOP - 1, z, "waxed_copper"); }
  box(-ARM.x > 0 ? ARM.x : 0, TOP + 3, 0, -4, TOP + 5, 0, "air");
  const NECK = -2; box(0, TOP, NECK, 0, f0 + CROWN, NECK, "air"); box(0, TOP, NECK - 1, 0, f0 + CROWN - 1, NECK - 1, SKIN); box(0, TOP, NECK, 0, f0 + CROWN - 1, NECK, LADDER);
  const dome = (x, h, z) => Math.hypot(x / 3.3, (h + 0.5 - 47.8) / 5, (z - 0.4) / 3.7) < 1;
  for (let h = CROWN - 1; h < CROWN + 4; h++) for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (dome(x, h, z)) put(x, f0 + h, z, h < CROWN ? (x || z !== NECK ? "waxed_copper" : LADDER) : "air"); put(0, f0 + CROWN + 4, 0, LAMP);
  for (const x of [-3, -1, 1, 3]) for (let z = 5; z > 0; z--) if (/copper/.test(get(x, f0 + CROWN + 1, z))) put(x, f0 + CROWN + 1, z, "light_blue_stained_glass"); // the windows of the crown, under the rays
  { const x = ARM.x, f1 = TOP; for (let q = x - 1; q <= -4; q++) for (let f = f1 - 1; f <= f1 + 3; f++) for (const z of [-1, 0, 1]) if (!/copper/.test(get(q, f, z))) put(q, f, z, SKIN); for (let f = f1 - 1; f <= f0 + 60; f++) for (let q = x - 1; q <= x + 1; q++) for (const z of [-1, 0, 1]) if (!/copper/.test(get(q, f, z))) put(q, f, z, SKIN); box(x, f1, 0, -3, f1 + 2, 0, "air"); for (let q = x; q <= -4; q++) if (q > x) put(q, f1 - 1, 0, "waxed_copper"); else put(q, f1 - 1, 0, SKIN); box(x, f1, 0, x, f0 + 60, 0, "air"); box(x, f1, -1, x, f0 + 60, -1, SKIN); box(x, f1, 0, x, f0 + 60, 0, LADDER); box(x, f0 + 61, 0, x, f0 + 61, 0, "air"); }
  const cells = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x - O.x, y - G, z - O.z) || undefined; } }, from = [O.x - R, G + LOW, O.z - R], placed = gridBoxes(grid, names, [W, H, D], from);
  placed.boxes = [...placed.boxes.filter((q) => q[6] !== "water"), [O.x, G + 1, O.z, O.x, G + TOP - 1, O.z, "water"]]; // the lift last: a sign placed in water keeps it, and leaks
  return { name: "Statue of Liberty", view: [O.x + 0.5, G + 1, O.z + 78.5], look: [O.x, G + 90, O.z], cells, get, grid, names, size: [W, H, D], from, ...placed };
}
