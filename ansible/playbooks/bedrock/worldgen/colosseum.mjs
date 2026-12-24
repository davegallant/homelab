// The Colosseum in its prime, at full size, west of the castle. Shape and positions: pack/scripts/colosseum.js.
// Heights f count from the street: f 0 is the paving, people stand on it at f 1.
import { GROUND as G, CENTER as C, DEEP, oval, depth, DOORS } from "../pack/scripts/colosseum.js";
import { hash } from "../pack/scripts/fuji.js";

const BAYS = 80, LOW = -12, HIGH = 58, EDGE = 66, R = { x: 98, z: 108 };
const TRAVERTINE = "smooth_sandstone", TRIM = "smooth_quartz", COLUMN = "quartz_pillar|pillar_axis=y", MARBLE = "quartz_block", WOOD = "birch_planks", BARS = "iron_bars";
const RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (d, kind = "quartz") => `${kind}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`, lantern = "lantern|hanging=true", standing = "lantern|hanging=false";

// Height of the seating at each whole step back from the arena wall, and of the stairs cut through it
export const SEATS = Array.from({ length: 51 }, (_, d) => (d < 7 ? 4 : d < 19 ? 5 + ((d - 7) >> 1) : d < 22 ? 12 : d < 36 ? 17 + ((d - 22) >> 1) : d < 39 ? 24 : d < 46 ? 28 + ((d - 39) >> 1) : 31));
export const AISLE = SEATS.reduce((a, s, d) => [...a, d ? Math.min(s, a[d - 1] + 1) : s], []);

// Distance along the facade, so that all bays are equally wide
const STEPS = 7200, ARC = [0]; for (let i = 1; i <= STEPS; i++) { const [a, b] = oval(DEEP), p = (k) => [a * Math.cos((k * 2 * Math.PI) / STEPS), b * Math.sin((k * 2 * Math.PI) / STEPS)], [x, z] = p(i - 1), [q, w] = p(i); ARC.push(ARC[i - 1] + Math.hypot(q - x, w - z)); }
const BAY = ARC[STEPS] / BAYS;
const turn = (bay) => { const want = (((bay % BAYS) + BAYS) % BAYS) * BAY; let lo = 0, hi = STEPS; while (lo < hi) { const m = (lo + hi) >> 1; if (ARC[m] < want) lo = m + 1; else hi = m; } return (lo * 2 * Math.PI) / STEPS; };
const spot = (bay, d) => { const t = turn(bay), [a, b] = oval(d); return [Math.round(a * Math.cos(t)), Math.round(b * Math.sin(t))]; };
const LINES = Array.from({ length: BAYS }, (_, k) => { const t = turn(k), [a, b] = oval(0), [p, q] = oval(DEEP), x = a * Math.cos(t), z = b * Math.sin(t), dx = p * Math.cos(t) - x, dz = q * Math.sin(t) - z, l = Math.hypot(dx, dz); return [x, z, dx / l, dz / l]; });
const aside = (k, u, v) => { const [x, z, dx, dz] = LINES[((k % BAYS) + BAYS) % BAYS]; return Math.abs((u - x) * dz - (v - z) * dx); };

export function colosseum() {
  const W = 2 * R.x + 1, D = 2 * R.z + 1, H = HIGH - LOW + 1, grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]);
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const at = (u, f, v) => ((f - LOW) * D + v + R.z) * W + u + R.x;
  const set = (u, f, v, b) => { grid[at(u, f, v)] = id(b); }, up = (u, v, f1, f2, b) => { for (let f = f1; f <= f2; f++) set(u, f, v, b); };
  const get = (u, f, v) => names[grid[at(u, f, v)]];

  for (let v = -R.z; v <= R.z; v++) for (let u = -R.x; u <= R.x; u++) {
    const d = depth(C.x + u, C.z + v); if (d >= EDGE) continue;
    const n = Math.floor(d), [a, b] = oval(DEEP), t = Math.atan2(v / b, u / a), i = (((t / (2 * Math.PI)) * STEPS + STEPS) % STEPS), bays = ARC[Math.floor(i)] / BAY, bay = Math.round(bays) % BAYS, off = (bays - Math.round(bays)) * BAY;
    const out = Math.abs(u / a) > Math.abs(v / b) ? (u > 0 ? "e" : "w") : v > 0 ? "s" : "n", back = { e: "w", w: "e", s: "n", n: "s" }[out];
    if (d >= 58) { up(u, v, Math.floor(d - 57), HIGH - 10, "air"); continue; }
    up(u, v, d < 22 ? LOW + 3 : -4, -1, "stone"); /* shallow under the stands: there is a dungeon below */ up(u, v, 1, HIGH, "air"); set(u, 0, v, (Math.floor(d) + Math.round(bays * 2)) % 4 ? TRAVERTINE : "cut_sandstone");

    if (d < 0) { // The sand lies on a wooden floor over the hypogeum
      set(u, 0, v, "sand"); set(u, -1, v, "dark_oak_planks"); set(u, -7, v, "stone_bricks");
      if (d >= -1) set(u, 4, v, TRIM); // a lip that climbing beasts cannot pass
      const w = Math.abs(u), door = Math.abs(v) % 12 < 3, wall = d >= -2.2 || (d < -6 && w % 5 === 4 && !door);
      if (wall) up(u, v, -6, -2, w % 5 === 4 && d < -6 && w === 9 && Math.abs(v) % 12 > 4 && Math.abs(v) % 12 < 11 ? BARS : "stone_bricks");
      else { up(u, v, -6, -2, "air"); if (d < -6 && w > 9 && w < 14) { if (Math.abs(v) % 12 === 7) up(u, v, -6, -2, BARS); else if (!door && hash(u, v, 5) < 0.3) set(u, -6, v, "hay_block|pillar_axis=y"); } }
      continue;
    }
    if (n < 51) { // Seating on a solid body, with stairs cut into it
      const aisle = aside(Math.round((bay - 2) / 5) * 5 + 2, u, v) <= 1.45, s = aisle ? AISLE[n] : SEATS[n];
      up(u, v, 1, s, TRAVERTINE);
      if (aisle && n && s > AISLE[n - 1]) set(u, s, v, stair(out)); else set(u, s, v, n < 7 ? TRIM : (n > 18 && n < 22) || (n > 35 && n < 39) || n > 45 ? "cut_sandstone" : n > 38 ? WOOD : n % 2 ? TRIM : MARBLE);
      if (!aisle && (n === 22 || n === 39)) for (let f = SEATS[n - 1] + 1; f < s; f++) set(u, f, v, Math.abs(off) < BAY / 4 ? "polished_granite" : TRIM);
      if (n <= 1) up(u, v, 1, 3, Math.abs(off) < BAY / 3 ? "polished_granite" : TRIM); if (n === 0) set(u, 5, v, "diorite_wall");
      if (n >= 46) { // Covered walks behind the arches, one above the other, and the wooden gallery on top
        up(u, v, 1, 10, "air"); up(u, v, 13, 22, "air"); up(u, v, 25, 30, "air");
        for (const f of [0, 12, 24]) set(u, f, v, (n + bay) % 2 ? "cut_sandstone" : TRAVERTINE);
      }
      if (n === 45) for (const [f, top] of [[1, 10], [13, 22], [25, 30]]) { up(u, v, f, f + 1, "hardened_clay"); set(u, f + 2, v, TRIM); up(u, v, f + 3, top, "bone_block|pillar_axis=y"); }
      if (n >= 45) set(u, 44, v, WOOD);
      if (n >= 14) { const f = (o) => Math.round(47 - (51 - o) * 0.2); up(u, v, Math.min(f(d), f(Math.max(14, d - 1.5))), f(d), bay % 2 ? "red_wool" : "white_wool"); }
    } else if (d < 54.2) { // Facade: three arcades and the attic
      const side = Math.abs(off), pier = side > BAY / 2 - 1, band = [11, 12, 23, 24, 34, 35, 47, 48];
      if (d < DEEP) up(u, v, 1, 48, TRAVERTINE);
      if (d >= DEEP - 1 && pier) { up(u, v, 1, 46, COLUMN); for (const f of [1, 10, 13, 22, 25, 33, 36, 46]) set(u, f, v, TRIM); }
      for (const f of band) set(u, f, v, TRIM);
      if (side <= 2.35 && d < DEEP) for (const [base, spring] of [[1, 7], [13, 18], [25, 28]]) { up(u, v, base, spring + Math.floor(Math.sqrt(2.35 ** 2 - side ** 2)), "air"); if (base > 1 && d >= DEEP - 1) set(u, base, v, "diorite_wall"); }
      if (bay % 2 && side < 0.9 && d < DEEP) up(u, v, 40, 42, "air");
      if (!(bay % 2) && d >= DEEP) for (let f = 39; f <= 43; f++) { const r = Math.hypot(off, f - 41); if (r < 2.2) set(u, f, v, r < 0.9 ? "gold_block" : "waxed_copper"); }
    }

    // Ways in: stairs up to the first walk round the seats, and level passages from the covered walks above
    const way = Math.round((bay - 4) / 5) * 5 + 4;
    if (n >= 22 && n < 46 && aside(way, u, v) <= 1.45) {
      if (way % 10 === 9) { const f = Math.min(12, 45 - n); if (n < 45 && n > 32) set(u, f, v, stair(back)); else set(u, n > 44 ? 0 : 12, v, TRAVERTINE); up(u, v, n > 44 ? 1 : f + 1, n > 44 ? 4 : Math.min(f + 4, 15), "air"); }
      else up(u, v, 13, 15, "air");
      if (n >= 39) up(u, v, 25, 27, "air");
    }
    const across = Math.min(Math.abs(u), Math.abs(v)), long = Math.abs(u) < 20 && Math.abs(v) > 30;
    if (across <= 2 && (long || Math.abs(v) < 20) && d < DEEP + 1.3) {
      const floor = long || n > 20 ? 0 : Math.min(4, 21 - n), roof = n < 51 ? Math.min(SEATS[n] - 1, floor + 6) : 8;
      if (long || n >= 7) { if (floor && n > 16) { up(u, v, 1, floor, TRAVERTINE); set(u, floor, v, stair(back)); } else set(u, floor, v, "cut_sandstone"); up(u, v, floor + 1, long || n > 13 ? roof : 10, "air"); }
    }
    // Down to the hypogeum, beside both fighters' passages
    if (long && u >= 2 && u <= 6 && n < 20) {
      if (n > 16) { if (u > 2) up(u, v, 1, 3, "air"); }
      else if (u > 3) { const floor = Math.max(-7, n - 17); up(u, v, floor + 1, floor + 4, "air"); set(u, floor, v, floor > -7 ? stair(out, "stone_brick") : "stone_bricks"); }
    }
  }
  for (const s of [-1, 1]) for (let u = 4; u <= 6; u++) for (let v = 36; v <= 44; v++) if (depth(C.x + u, C.z + v) >= -3) { up(u, s * v, -6, -3, "air"); set(u, -7, s * v, "stone_bricks"); }

  // Statues in the upper arches, masts for the awning, columns along the gallery, lamps in the covered walks
  for (let k = 0; k < BAYS; k++) {
    const [u, v] = spot(k, DEEP - 0.5), body = k % 4 === 0 ? "gold_block" : k % 4 === 2 ? "waxed_copper" : MARBLE;
    for (const f of [13, 25]) { set(u, f, v, "chiseled_quartz_block|pillar_axis=y"); set(u, f + 1, v, "diorite_wall"); set(u, f + 2, v, body); set(u, f + 3, v, "diorite_wall"); }
    for (const e of [0, 0.5]) { const [p, q] = spot(k + e, DEEP + 1.7); for (const o of [0, 0.5, 1, 1.4]) { const [i, j] = spot(k + e, DEEP + o); set(i, 43, j, TRIM); set(p, 43, j, TRIM); } set(p, 43, q, TRIM); up(p, q, 44, 53, "stripped_dark_oak_log|pillar_axis=y"); }
    { const [p, q] = spot(k + 0.5, 46.4); up(p, q, 32, 43, COLUMN); }
    { const [p, q] = spot(k, 48.5); if (k % 2) for (const f of [10, 22, 30]) set(p, f, q, lantern); else set(p, 43, q, lantern); }
    if (k % 4 === 0) { const [p, q] = spot(k + 1.5, 0.5); if (get(p, 5, q) === "diorite_wall") set(p, 6, q, standing); }
    if (k % 5 === 4) { const [p, q] = spot(k, 34); set(p, 15, q, lantern); }
    // Light that cannot be seen, so that the shaded seats and the sand stay bright at night
    if (k % 4 === 0) for (const d of [-14, -5, 4, 11, 18, 25, 32, 40]) { const [p, q] = spot(k + (d % 2 ? 2 : 0), d), f = d < 0 ? 7 : SEATS[d] + 4; if (get(p, f, q) === "air") set(p, f, q, "light_block_15"); }
  }
  for (let v = -32; v <= 32; v += 8) for (const u of [-12, -6, 0, 6, 12]) if (depth(C.x + u, C.z + v) < -6 && get(u, -2, v) === "air") set(u, -2, v, lantern);
  for (let k = 0; k < 24; k++) { const [u, v] = spot((k * BAYS) / 24, -4); if (get(u, -2, v) === "air") set(u, -2, v, lantern); }
  for (const s of [-1, 1]) for (const n of [8, 15, 26, 36]) { const [, b] = oval(n), v = s * Math.round(b); if (get(0, SEATS[n] - 1 > 6 ? 6 : SEATS[n] - 1, v) === "air") set(0, SEATS[n] - 1 > 6 ? 6 : SEATS[n] - 1, v, lantern); }

  // Boxes for the emperor (east) and the magistrates (west), under a canopy
  for (const s of [-1, 1]) {
    const cloth = s > 0 ? "purple_wool" : "red_wool", carpet = s > 0 ? "purple_carpet" : "red_carpet";
    for (let u = 25; u <= 31; u++) for (let v = -5; v <= 5; v++) {
      const rim = u === 25 || u === 31 || Math.abs(v) === 5; up(s * u, v, 5, 10, "air"); set(s * u, 4, v, "polished_blackstone"); set(s * u, 11, v, rim ? "gold_block" : cloth);
      if ((u === 25 || u === 31) && Math.abs(v) === 5) up(s * u, v, 5, 10, COLUMN); else if (u === 25) set(s * u, 5, v, "diorite_wall"); else set(s * u, 5, v, carpet);
    }
    set(s * 28, 5, 0, stair(s > 0 ? "e" : "w")); for (const v of [-1, 1]) set(s * 28, 5, v, "gold_block"); for (const v of [-3, 3]) set(s * 28, 10, v, lantern);
  }

  // A porch with a golden four-horse chariot over each main entrance
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const face = Math.round(dx ? oval(DEEP)[0] : oval(DEEP)[1]), p = (o, w) => [dx ? dx * (face + o) : w, dx ? w : dz * (face + o)];
    const fill = (o1, o2, w1, w2, f1, f2, b) => { for (let o = o1; o <= o2; o++) for (let w = w1; w <= w2; w++) { const [u, v] = p(o, w); up(u, v, f1, f2, b); } };
    fill(1, 5, -5, 5, 10, 11, TRIM); fill(1, 5, -2, 2, 1, 9, "air"); for (const w of [-5, 5]) { fill(4, 5, w, w, 1, 9, COLUMN); fill(1, 1, w, w, 1, 9, COLUMN); } for (const w of [-3, 3]) fill(4, 5, w, w, 1, 9, COLUMN);
    for (const w of [-3, -1, 1, 3]) { fill(3, 5, w, w, 13, 13, "gold_block"); fill(5, 5, w, w, 14, 14, "gold_block"); for (const o of [3, 5]) fill(o, o, w, w, 12, 12, "diorite_wall"); }
    fill(1, 1, -1, 1, 12, 13, "gold_block"); fill(1, 1, 0, 0, 14, 15, "gold_block"); fill(3, 3, 0, 0, 9, 9, lantern);
  }
  // The road from the castle's side
  for (let u = 70; u <= R.x; u++) for (let v = -4; v <= 4; v++) if (depth(C.x + u, C.z + v) >= 57.5) { up(u, v, -4, -1, "stone"); set(u, 0, v, Math.abs(v) === 4 ? TRIM : (u + v) % 4 ? TRAVERTINE : "cut_sandstone"); up(u, v, 1, 20, "air"); if (Math.abs(v) === 4 && u % 8 === 0) { up(u, v, 1, 2, COLUMN); set(u, 3, v, standing); } }
  for (const { x, y, z } of DOORS) { // Barred beast doors in the arena wall, behind each place where they appear
    const u = Math.floor(x) - C.x, v = Math.floor(z) - C.z, l = Math.hypot(u, v); for (let o = 1; o < 7; o++) { const p = Math.round(u + (u / l) * o), q = Math.round(v + (v / l) * o); if (depth(C.x + p, C.z + q) >= 0) { up(p, q, y - G, y - G + 1, BARS); break; } }
  }
  // Like the cells of the other landmarks: "x,y,z" in the world -> block
  const cells = { get: (key) => { const [x, y, z] = key.split(",").map(Number), u = x - C.x, f = y - G, v = z - C.z; return Math.abs(u) > R.x || Math.abs(v) > R.z || f < LOW || f > HIGH ? undefined : get(u, f, v) || undefined; } };
  return { name: "Colosseum", view: [C.x + R.x - 0.5, G + 1, C.z + 0.5], look: [C.x + 60, G + 24, C.z], cells, grid, names, size: [W, H, D], ...gridBoxes(grid, names, [W, H, D], [C.x - R.x, G + LOW, C.z - R.z]) };
}

// Boxes that rebuild a grid when placed in order. The commonest blocks go first and may run through later ones.
export function gridBoxes(grid, names, [W, H, D], [X, Y, Z]) {
  const count = new Array(names.length).fill(0); for (const q of grid) count[q]++;
  const loose = (b) => /^(lantern|.*_carpet|.*candle|poppy|.*tulip|allium|cornflower|oxeye_daisy|.*azalea$|flower_pot)/.test(names[b]), order = names.map((_, i) => i).slice(2).sort((a, b) => loose(a) - loose(b) || count[b] - count[a]); order.unshift(1);
  const rank = new Array(names.length).fill(-1); order.forEach((b, i) => { rank[b] = i; }); const done = new Uint8Array(grid.length), boxes = []; let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  const at = (x, y, z) => (y * D + z) * W + x;
  for (const b of order) for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (grid[at(x, y, z)] !== b || done[at(x, y, z)]) continue;
    const fits = (x1, y1, z1, x2, y2, z2) => { for (let q = y1; q <= y2; q++) for (let w = z1; w <= z2; w++) for (let u = x1; u <= x2; u++) if (rank[grid[at(u, q, w)]] < rank[b]) return false; return true; };
    let x2 = x, y2 = y, z2 = z; while (x2 + 1 < W && fits(x2 + 1, y, z, x2 + 1, y, z)) x2++;
    while (z2 + 1 < D && fits(x, y, z2 + 1, x2, y, z2 + 1)) z2++;
    while (y2 + 1 < H && (x2 - x + 1) * (z2 - z + 1) * (y2 - y + 2) <= 32768 && fits(x, y2 + 1, z, x2, y2 + 1, z2)) y2++;
    for (let q = y; q <= y2; q++) for (let w = z; w <= z2; w++) for (let u = x; u <= x2; u++) if (grid[at(u, q, w)] === b) done[at(u, q, w)] = 1;
    boxes.push([X + x, Y + y, Z + z, X + x2, Y + y2, Z + z2, names[b]]);
    min = [Math.min(min[0], X + x), Math.min(min[1], Y + y), Math.min(min[2], Z + z)]; max = [Math.max(max[0], X + x2), Math.max(max[1], Y + y2), Math.max(max[2], Z + z2)];
  }
  return { boxes, bounds: { min, max } };
}
