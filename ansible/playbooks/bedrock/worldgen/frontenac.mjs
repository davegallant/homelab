// Château Frontenac, Québec, at full size: the wings round their two courtyards, the 1924 tower, Terrasse Dufferin and its slide.
// The plan is the outline on OpenStreetMap (ODbL), turned so that most walls follow the grid. x and z count from ORIGIN.
// Heights f count from the street: f 0 is the paving, people stand on it at f 1.
import { readFileSync } from "node:fs";
import { GROUND as G, ORIGIN as O, GROUNDS as S } from "../pack/scripts/frontenac.js";
import { gridBoxes } from "./colosseum.mjs";

const EDGE = 8, LOW = -50, HIGH = 92, X0 = S.x1 - EDGE - O.x, Z0 = S.z1 - EDGE - O.z, W = S.x2 - S.x1 + 1 + 2 * EDGE, D = S.z2 - S.z1 + 1 + 2 * EDGE, H = HIGH - LOW + 1;
const BRICK = "brick_block", ASHLAR = "stone_bricks", TRIM = "smooth_stone", COPPER = "waxed_oxidized_cut_copper", GLASS = "glass_pane", WOOD = "dark_oak_planks", PLANK = "spruce_planks", PANEL = "stripped_dark_oak_log|pillar_axis=y", GOLD = "gold_block", PLASTER = "white_terracotta";
const RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (kind, d, down = false) => `${kind}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=${down}`, slab = (kind, half = "bottom") => `${kind}_slab|minecraft:vertical_half=${half}`;
const HANG = "lantern|hanging=true", STAND = "lantern|hanging=false", CANDLES = "white_candle|candles=3,lit=true", LIGHT = "light_block_15", mod = (a, n) => ((a % n) + n) % n;
export const FLOORS = [0, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58];
const next = (f) => FLOORS[FLOORS.indexOf(f) + 1];

/* ---- The plan ---- */
const OUTER = [[69, 50], [27, 50], [27, 52], [21, 52], [21, 51], [8, 51], [8, 52], [4, 52], [4, 50], [-20, 48], [-26, 51], [-31, 47], [-30, 41], [-40, 20], [-41, 4], [-42, 0], [-28, -26], [-25, -27], [-20, -25], [-19, -22], [-12, -25], [-8, -29], [108, -29], [108, 27], [77, 27], [77, 25], [73, 25], [73, 30], [69, 30]];
const COURTS = [[[2, 35], [2, -14], [-10, -14], [-20, 6], [-19, 14], [-23, 14], [-16, 32], [-12, 34]], [[60, 17], [73, 17], [73, -12], [54, -13], [26, -14], [26, 30], [60, 30]]];
const ROUND = [{ x: -40, z: 12, r: 8.4, eave: 30, steep: 2.3 }, { x: -9, z: -27, r: 5, eave: 30, steep: 2.8 }, { x: -25, z: 45, r: 7.2, eave: 30, steep: 2 }];
export const TOWER = { x1: 5, x2: 25, z1: -13, z2: 29 };
const within = (poly, x, z) => { let odd = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) odd = !odd; } return odd; };
const round = (x, z) => ROUND.find((c) => Math.hypot(x - c.x, z - c.z) <= c.r), inTower = (x, z) => x >= TOWER.x1 && x <= TOWER.x2 && z >= TOWER.z1 && z <= TOWER.z2;
const house = (x, z) => inTower(x, z) || !!round(x, z) || (within(OUTER, x + 0.5, z + 0.5) && !COURTS.some((c) => within(c, x + 0.5, z + 0.5)));
// Height of the walls: 14 storeys in the tower, 5 or 6 in the wings
export const level = (x, z) => (!house(x, z) ? 0 : inTower(x, z) ? 58 : round(x, z)?.eave ?? (x >= 73 || (x >= 26 && z >= 30) || (x >= 57 && z >= 17) ? 22 : 26));
const P1 = { x: -52, z: -33 }, P2 = { x: 113, z: 57 }, plan = new Map(), key = (x, z) => (z + 200) * 1000 + x + 200;
for (let z = P1.z; z <= P2.z; z++) for (let x = P1.x; x <= P2.x; x++) plan.set(key(x, z), { x, z, eave: level(x, z) });
const eave = (x, z) => plan.get(key(x, z))?.eave ?? 0;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], AROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Distance to the nearest lower ground, which way it lies and the place along that wall
{ const rims = new Map(); for (const e of [22, 26, 30, 58, 1]) rims.set(e, [...plan.values()].filter((c) => c.eave < e && AROUND.some(([i, j]) => eave(c.x + i, c.z + j) >= e)));
  const nearest = (c, e) => { let d = 1e9, n; for (const q of rims.get(e)) { const l = (q.x - c.x) ** 2 + (q.z - c.z) ** 2; if (l < d) { d = l; n = q; } } const a = n.x - c.x, b = n.z - c.z, side = Math.abs(a) > Math.abs(b); return { d: Math.sqrt(d), along: side ? c.z : c.x, out: side ? (a > 0 ? "e" : "w") : b > 0 ? "s" : "n" }; };
  for (const c of plan.values()) if (c.eave) { c.room = nearest(c, 1); c.roof = nearest(c, c.eave); } }
const cellsIn = [...plan.values()].filter((c) => c.eave), at = (x, z) => plan.get(key(x, z));

// Public rooms on the ground floor
export const hall = (x, z) => (!house(x, z) ? "" : inTower(x, z) ? "lobby" : round(x, z) === ROUND[0] ? "bar" : x >= 73 ? "pool" : x >= 57 && z >= 17 && z < 31 ? "link" : x >= 26 && z >= 30 ? "ballroom" : x >= 4 && z > 29 ? "salon" : z > 30 && x >= -12 && x <= -6 ? "arch" : z > 30 && x > -6 ? "cafe" : z >= 15 && x < 0 ? "shops" : z < 15 && x < -9 ? "dining" : x >= 54 ? "kitchen" : "gallery");
const VOID = (x, z) => (x >= 29 && x <= 66 && z >= 32 && z <= 48 ? 10 : x >= 73 && at(x, z).room.d >= 12 ? 99 : 0); // the ballroom and the pool are taller
const STAIRS = [{ x: 6, z: -12, top: 54, lobby: true }, { x: 77, z: -10, top: 18 }];
const inStairs = (x, z) => STAIRS.some((s) => x >= s.x - 1 && x <= s.x + 4 && z >= s.z - 1 && z <= s.z + 8);

const ground = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("frontenac.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => ground.set(key(x1 + i - O.x, z - O.z), { y: +v.replace(/[~]|!.*/g, "") - G, wet: v.startsWith("~") }));

export function frontenac() {
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), i3 = (x, f, z) => ((f - LOW) * D + z - Z0) * W + x - X0, inside = (x, f, z) => x >= X0 && x < X0 + W && z >= Z0 && z < Z0 + D && f >= LOW && f <= HIGH;
  const put = (x, f, z, b) => { if (!inside(x, f, z)) throw new Error(`outside the site: ${x} ${f} ${z}`); if (!ids.has(b)) { ids.set(b, names.length); names.push(b); if (names.length > 255) throw new Error("too many kinds of block"); } grid[i3(x, f, z)] = ids.get(b); };
  const get = (x, f, z) => (inside(x, f, z) ? names[grid[i3(x, f, z)]] : ""), air = (x, f, z) => get(x, f, z) === "air";
  const box = (x1, f1, z1, x2, f2, z2, b) => { for (let f = f1; f <= f2; f++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const q = typeof b === "function" ? b(x, f, z) : b; if (q) put(x, f, z, q); } };
  const soft = (x, f, z, b) => { if (air(x, f, z)) put(x, f, z, b); };

  /* ---- Land: level under the hotel, a stone wall under the terrace, graded elsewhere ---- */
  const g1 = { x1: S.x1 - O.x, x2: S.x2 - O.x, z1: S.z1 - O.z, z2: S.z2 - O.z }, TERRACE = (x, z) => x <= -52 && x >= g1.x1 && z >= g1.z1 && z <= g1.z2;
  for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X0 + W; x++) {
    const n = ground.get(key(x, z)); if (!n) throw new Error(`no survey at ${x} ${z}`);
    const m = Math.max(g1.x1 - x, x - g1.x2, g1.z1 - z, z - g1.z2, 0); if (x < g1.x1) continue;
    const t = m ? Math.round((n.y * m) / (EDGE + 1)) : 0, base = Math.max(LOW, Math.min(n.y - 2, t - 3));
    if (t > base) box(x, base, z, x, t - 1, z, TERRACE(x, z) ? (x === g1.x1 || z === g1.z1 || z === g1.z2 ? ASHLAR : "stone") : "dirt");
    put(x, t, z, TERRACE(x, z) ? PLANK : "grass_block"); box(x, t + 1, z, x, Math.max(t + 8, Math.min(HIGH, n.y + 14)), z, "air");
  }
  box(P1.x, 1, P1.z, P2.x, HIGH, P2.z, "air");

  /* ---- Floors, walls and windows ---- */
  for (const c of cellsIn) { const { x, z } = c, v = VOID(x, z);
    for (const f of FLOORS) { if (f > c.eave) break; if (f && f < v) continue; put(x, f, z, f === 0 ? ((x + z) % 2 ? "polished_diorite" : "polished_andesite") : f === c.eave ? TRIM : WOOD); }
    const corner = x > -8 && SIDES.filter(([i, j]) => !eave(x + i, z + j)).length === 2;
    for (let f = 1; f <= c.eave; f++) {
      const wall = AROUND.some(([i, j]) => eave(x + i, z + j) < f); if (!wall) continue;
      const p = mod(c.roof.along, 4), F = FLOORS.findLast((q) => q < f), up = f - F, high = c.eave === 58 && f > 50, pane = !corner && (p === 1 || p === 2) && (F ? up === 2 || up === 3 : up >= 2 && up <= 4);
      put(x, f, z, pane ? GLASS : f <= 5 || corner ? ASHLAR : FLOORS.includes(f) ? (f === 6 || f === c.eave || f === 50 ? TRIM : p === 1 || p === 2 ? TRIM : BRICK) : high ? ASHLAR : BRICK);
    }
  }
  // Ledges at the foot of the brick and under the roofs
  for (const c of plan.values()) for (const f of [6, 22, 26, 30, 50, 58]) { if (c.eave >= f) continue; const s = SIDES.find(([i, j]) => { const e = eave(c.x + i, c.z + j); return e >= f && (f === 6 || f === e || (f === 50 && e === 58)); }); if (s && air(c.x, f, c.z)) put(c.x, f, c.z, f === 6 ? slab("smooth_stone", "top") : stair("stone_brick", s[0] ? (s[0] > 0 ? "e" : "w") : s[1] > 0 ? "s" : "n", true)); }

  /* ---- Roofs ---- */
  const peak = new Map(), rise = (c) => { const r = round(c.x, c.z); if (r && !inTower(c.x, c.z)) return c.eave + 1 + Math.floor((r.r - Math.hypot(c.x - r.x, c.z - r.z)) * r.steep); if (c.x >= 73) return c.eave + Math.min(8, Math.floor(c.roof.d * 1.8)); return c.eave + Math.floor(Math.min(c.roof.d, c.eave === 58 ? 11 : 9.4) * (c.eave === 58 ? 1.9 : 1.7)); };
  for (const c of cellsIn) peak.set(key(c.x, c.z), rise(c));
  for (const c of cellsIn) { const { x, z } = c, h = peak.get(key(x, z)), low = Math.min(h, ...SIDES.map(([i, j]) => (eave(x + i, z + j) >= c.eave ? peak.get(key(x + i, z + j)) : c.eave + 1)));
    box(x, Math.max(c.eave + 1, low), z, x, h, z, COPPER); }
  // Dormers with a window, over every second pair of windows
  for (const c of cellsIn) { const { x, z } = c, e = c.eave, q = mod(c.roof.along, 8), tall = e === 58 ? 7 : 5, h = peak.get(key(x, z)); if (round(x, z) || q < 4 || c.roof.d > 4.6 || [-1, 1].some((k) => { const n = c.roof.out === "e" || c.roof.out === "w" ? at(x, z + k * (k < 0 ? q - 3 : 8 - q)) : at(x + k * (k < 0 ? q - 3 : 8 - q), z); return !n?.eave || n.eave !== e || n.roof.out !== c.roof.out; })) continue;
    const mid = q === 5 || q === 6, top = e + tall + (mid ? 1 : 0); if (h >= top) continue;
    if (c.roof.d < 1.5) { box(x, e + 1, z, x, top - 1, z, (_, f) => (mid && f > e + 1 && f < e + tall ? GLASS : ASHLAR)); put(x, top, z, COPPER); }
    else { if (mid) box(x, e + 1, z, x, top - 1, z, "air"); else box(x, h, z, x, top, z, COPPER); put(x, top, z, COPPER); } }
  // Finials, ridge cresting and flags
  for (const r of ROUND) { const h = Math.max(...cellsIn.filter((c) => round(c.x, c.z) === r).map((c) => peak.get(key(c.x, c.z)))); box(r.x, h + 1, r.z, r.x, h + 2, r.z, COPPER); put(r.x, h + 3, r.z, GOLD); box(r.x, h + 4, r.z, r.x, h + 5, r.z, "iron_bars"); }
  { const h = peak.get(key(15, 8)); for (let z = -3; z <= 19; z++) put(15, h + 1, z, z % 2 ? "iron_bars" : COPPER); for (const [z, w] of [[-3, "blue_wool"], [19, "red_wool"]]) { box(15, h + 1, z, 15, h + 9, z, "iron_bars"); box(15, h + 7, z + 1, 15, h + 9, z + 5, (_, f, q) => (w === "red_wool" ? (q === z + 3 ? (f === h + 8 ? "red_wool" : "white_wool") : q === z + 2 || q === z + 4 ? "white_wool" : w) : q === z + 3 || f === h + 8 ? "white_wool" : w)); } }
  // Turrets on the tower's corners, and the big chimneys
  for (const x of [TOWER.x1, TOWER.x2]) for (const z of [TOWER.z1, TOWER.z2]) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const l = Math.hypot(i, j); for (let f = 42; f <= 74; f++) { const r = f < 46 ? (f - 41) * 0.75 : f <= 63 ? 3.2 : 3.4 - (f - 63) * 0.32; if (l <= r) put(x + i, f, z + j, f > 63 ? COPPER : f < 46 || f === 58 || f === 63 ? TRIM : l > 2.4 && (i === 0 || j === 0) && (f - 47) % 4 < 2 && f > 46 ? "gray_stained_glass" : f > 50 ? ASHLAR : BRICK); } if (!l) { put(x, 74, z, COPPER); put(x, 75, z, GOLD); } }
  for (const [x, z, h] of [[9, 3, 76], [21, 3, 76], [9, 13, 76], [21, 13, 76], [35, 40, 42], [48, 40, 42], [61, 40, 42], [15, 41, 50], [-6, 41, 46], [30, -21, 46], [44, -21, 46], [62, -21, 46], [-30, 24, 46], [-26, -4, 46]]) { const b = peak.get(key(x, z)); if (b === undefined) throw new Error(`chimney ${x} ${z}`); box(x - 1, eave(x, z) + 1, z - 1, x + 1, h - 1, z + 1, BRICK); box(x - 1, h, z - 1, x + 1, h, z + 1, TRIM); for (const q of [-1, 1]) put(x, h + 1, z + q, "flower_pot"); }
  // The roof garden and its bees, around the glass over the pool
  for (const c of cellsIn) if (c.x >= 73) { const { x, z } = c, h = c.eave + 8; if (c.room.d >= 12) { box(x, c.eave, z, x, h - 1, z, "air"); put(x, h, z, x % 4 && z % 4 ? "glass" : TRIM); } else if (c.roof.d >= 6) { put(x, h, z, "grass_block"); if (c.room.d >= 11) put(x, h, z, TRIM); else if (mod(x * 3 + z, 7) === 0) put(x, h + 1, z, ["poppy", "cornflower", "oxeye_daisy", "allium"][mod(x + z, 4)]); } else if (c.roof.d >= 5) put(x, h, z, TRIM); }
  for (const z of [-20, -18, -16, -14]) { put(82, 31, z, PLANK); put(82, 32, z, "bee_nest|direction=1,honey_level=5"); }

  /* ---- Guest floors: a corridor along the middle of each wing, rooms on both sides ---- */
  for (const c of cellsIn) { const { x, z } = c, { d, along } = c.room, a = mod(along, 8);
    for (const F of FLOORS) { if (!F || F >= c.eave) continue; const top = next(F) - 1, v = VOID(x, z);
      const wall = (b, door) => { for (let f = F + 1; f <= top; f++) if (!(door && f <= F + 2)) soft(x, f, z, b); };
      if (F < v) continue;
      if (inTower(x, z)) { // Across the tower: a corridor from north to south
        const rim = x === TOWER.x1 || x === TOWER.x2 || z === TOWER.z1 || z === TOWER.z2; if (rim) { const s = x === TOWER.x1 || x === TOWER.x2 ? z : x; wall(BRICK, mod(s, 8) === 3 || mod(s, 8) === 4); continue; }
        if (F === 54) continue; const q = mod(z, 8), low = z < -3;
        if (x === 13 || x === 17) { if (!(low && x === 13)) wall(PLASTER, q === 4); } else if (x < 13 ? z === -3 || (z > 0 && q === 0) : x > 17 && q === 0) wall(PLASTER);
        else if (x > 13 && x < 17) { put(x, F + 1, z, x === 15 ? "red_carpet" : "yellow_carpet"); if (q === 4 && x === 15) put(x, top, z, HANG); }
        continue; }
      if (AROUND.some(([i, j]) => { const n = at(x + i, z + j); return n?.eave && VOID(x + i, z + j) > F; })) { if (x >= 73) put(x, F + 1, z, "dark_oak_fence"); else wall(PLASTER); continue; }
      if (round(x, z)) { if (mod(x, 5) === 0 && mod(z, 5) === 0) soft(x, top, z, HANG); continue; }
      if (d >= 6 && d < 7) wall(PLASTER, a === 4 || a === 3); else if (d < 6 && a === 0) wall(PLASTER, d >= 4 && d < 5.3);
      else if (d >= 7) { soft(x, F + 1, z, "red_carpet"); if (mod(x, 5) === 0 && mod(z, 4) === 0) soft(x, top, z, HANG); } }
  }
  for (const F of [6, 10, 14, 18, 22]) box(20, F + 1, 31, 20, F + 2, 31, "air"); // the room beside the tower
  // Furniture for each room: a bed, a desk, a rug and a lamp
  // Doorways, found before the furniture goes in: open below, wall above and on both sides. Two steps either way stay clear.
  const doorways = [], clear = new Set(), pass = (b) => /^(air|lantern|.*_carpet)/.test(b ?? ""), walled = (b) => /terracotta|brick_block|stone_bricks|smooth_stone$/.test(b ?? "");
  for (const { x, z, eave: e } of cellsIn) for (const F of FLOORS) { if (!F || F >= Math.min(e, 58) || !pass(get(x, F + 1, z)) || !pass(get(x, F + 2, z)) || !walled(get(x, F + 3, z))) continue;
    for (const [i, j] of [[1, 0], [0, 1]]) { if (![-1, 1].every((q) => [1, 2, 3].some((k) => walled(get(x + j * q * k, F + 1, z + i * q * k))))) continue; doorways.push([x, F + 1, z, i, j]); for (let k = -2; k <= 2; k++) clear.add(`${x + i * k},${F},${z + j * k}`); } }
  const COLOURS = ["red", "blue", "green", "purple", "cyan"];
  for (const c of cellsIn) { const { x, z } = c, a = mod(c.room.along, 8), d = Math.floor(c.room.d); if (inStairs(x, z) || round(x, z)) continue;
    for (const F of FLOORS) { if (!F || F >= Math.min(c.eave, 54) || F < VOID(x, z)) continue; const top = next(F) - 1; let u = a, v = d;
      if (inTower(x, z)) { if (x > 12 && x < 18) continue; if (z < -3 && x < 13) continue; u = mod(z, 8); v = x < 13 ? x - 4 : 26 - x; }
      const colour = COLOURS[mod(Math.floor((inTower(x, z) ? z : c.room.along) / 8) + F, 5)];
      const add = (b, lift) => { if (!clear.has(`${x},${F},${z}`) && air(x, F + 1, z) && air(x, F + 2, z) && !air(x, F, z)) { put(x, F + 1, z, b); if (lift) put(x, F + 2, z, lift); } };
      if (v === 4 && u === 4) soft(x, top, z, HANG);
      if ((v === 2 || v === 3) && u === 2) { // two beds side by side; the pillow is towards the wall
        const flat = !inTower(x, z) && (c.room.out === "n" || c.room.out === "s"), i = flat ? -1 : 0, j = flat ? 0 : -1, open = (a, b) => !clear.has(`${a},${F},${b}`) && air(a, F + 1, b) && air(a, F + 2, b) && !air(a, F, b);
        if (open(x, z) && open(x + i, z + j) && !inStairs(x + i, z + j)) { const way = flat ? 1 : 2; put(x, F + 1, z, `bed|direction=${way},head_piece_bit=false`); put(x + i, F + 1, z + j, `bed|direction=${way},head_piece_bit=true`); }
      }
      if (v === 2) { if (u === 4) add("dark_oak_planks", STAND); else if (u === 5) add("dark_oak_planks", CANDLES); else if (u === 6 || u === 7) add("bookshelf", u === 7 ? "bookshelf" : undefined); }
      if (v === 3 && u === 7) add("moss_block", F % 8 === 2 ? "flowering_azalea" : "azalea"); else if (u >= 4 && u <= 6 && (v === 3 || v === 4)) add(u === 5 ? "white_carpet" : `${colour}_carpet`);
      if (inTower(x, z) && v === 7) { if (u === 1 || u === 2) add(stair("mangrove", x < 13 ? "e" : "w")); else if (u === 6) add("cauldron|cauldron_liquid=water,fill_level=6"); else if (u === 7) add("barrel|facing_direction=1,open_bit=false"); } }
  }
  // The lounge at the top of the tower
  for (let z = -2; z <= 26; z += 7) { for (const x of [9, 21]) { put(x, 55, z, "dark_oak_planks"); put(x, 56, z, CANDLES); put(x - 1, 55, z, stair("mangrove", "w")); put(x + 1, 55, z, stair("mangrove", "e")); put(x, 57, z, HANG); } put(15, 57, z, HANG); }
  box(13, 55, -2, 17, 55, 26, "blue_carpet");
  // Attics are closed; hidden light keeps them empty
  for (const c of cellsIn) if (mod(c.x, 6) === 0 && mod(c.z, 6) === 0 && peak.get(key(c.x, c.z)) > c.eave + 4) soft(c.x, c.eave + 2, c.z, LIGHT);

  /* ---- Ground floor ---- */
  for (const c of cellsIn) { const { x, z } = c, h = hall(x, z), s = [[1, 0], [0, 1]].map(([i, j]) => hall(x + i, z + j)).find((n) => n && n !== h); if (s) for (let f = 1; f <= 5; f++) soft(x, f, z, f === 5 ? TRIM : h === "arch" || s === "arch" ? ASHLAR : f === 1 ? WOOD : PLASTER); }
  // One wide doorway between each pair of rooms, in the middle of the longest straight wall they share
  const shared = new Map(); for (const { x, z } of cellsIn) for (const [i, j] of [[1, 0], [0, 1]]) { const a = hall(x, z), b = hall(x + i, z + j); if (b && a !== b) { const k = `${[a, b].sort()}|${i ? `x${x}` : `z${z}`}`; if (!shared.has(k)) shared.set(k, []); shared.get(k).push([x, z, i]); } }
  const best = new Map(); for (const [k, list] of shared) { const pair = k.split("|")[0]; if (!best.has(pair) || best.get(pair).length < list.length) best.set(pair, list); }
  for (const list of best.values()) { const [x, z, i] = list[list.length >> 1]; for (let o = -1; o <= 1; o++) for (let t = -1; t <= 2; t++) { const u = i ? x + t : x + o, w = i ? z + o : z + t; if (house(u, w)) box(u, 1, w, u, 3, w, "air"); } }
  const every = (name, f) => { for (const c of cellsIn) if (hall(c.x, c.z) === name && !inStairs(c.x, c.z)) f(c.x, c.z, c.room.d, c); };
  const free = (x, z) => AROUND.every(([i, j]) => air(x + i, 1, z + j)) && air(x, 1, z), lamps = (n, m = n) => (x, z) => { if (mod(x, n) === 0 && mod(z, m) === 0) soft(x, 5, z, HANG); };
  const table = (x, z, wood = "dark_oak") => { if (!free(x, z)) return; put(x, 1, z, `${wood}_planks`); put(x, 2, z, CANDLES); put(x - 1, 1, z, stair("mangrove", "w")); put(x + 1, 1, z, stair("mangrove", "e")); };
  // Lobby: panelled columns, a coffered ceiling, the desk and armchairs
  for (let z = -8; z <= 24; z += 8) for (const x of [12, 18]) { box(x, 1, z, x, 4, z, PANEL); put(x, 5, z, GOLD); }
  for (let z = -11; z <= 27; z++) for (let x = 11; x <= 24; x++) if ((mod(x, 3) === 0 || mod(z, 4) === 0) && air(x, 5, z)) put(x, 5, z, slab("dark_oak", "top"));
  for (let z = -10; z <= 26; z += 4) for (const x of [10, 14, 16, 20]) if (get(x, 5, z)?.startsWith("dark_oak_slab") || air(x, 5, z)) put(x, 5, z, HANG);
  box(14, 1, -11, 16, 1, 27, "red_carpet"); box(22, 1, 2, 22, 1, 14, (_, f, z) => (z === 2 || z === 14 ? PANEL : z % 4 ? slab("dark_oak", "top") : WOOD)); for (const z of [4, 8, 12]) put(22, 2, z, CANDLES); box(24, 1, 3, 24, 3, 13, "bookshelf");
  for (const z of [18, 22]) { box(20, 1, z, 22, 1, z, stair("mangrove", "n")); put(21, 1, z + 2, "dark_oak_planks"); put(8, 1, z, stair("mangrove", "w")); put(8, 1, z + 2, "azalea"); }
  for (const z of [20, 24]) put(8, 0, z, "moss_block");
  every("dining", (x, z, d) => { lamps(5)(x, z); if (d >= 3 && mod(x, 5) === 0 && mod(z, 4) === 0) table(x, z); });
  every("cafe", (x, z, d) => { lamps(4)(x, z); if (d >= 3 && mod(x, 4) === 0 && mod(z, 4) === 0) table(x, z, "birch"); });
  every("salon", (x, z, d) => { lamps(5)(x, z); if (d >= 4 && mod(x, 5) === 0 && mod(z, 5) === 0) table(x, z); });
  every("gallery", (x, z, d) => { lamps(6, 4)(x, z); if (d >= 7) soft(x, 1, z, "red_carpet"); if (d >= 5 && d < 6 && mod(x, 8) === 0 && air(x, 1, z)) box(x, 1, z, x, 4, z, PANEL); });
  every("shops", (x, z, d) => { lamps(5)(x, z); if (d >= 4 && d < 5 && mod(z, 5) > 1 && air(x, 1, z)) box(x, 1, z, x, 2, z, mod(z, 10) < 5 ? "bookshelf" : "barrel|facing_direction=1,open_bit=false"); });
  every("link", lamps(4)); every("kitchen", (x, z, d) => { lamps(5)(x, z); if (z === -20 && x > 58 && x < 69) put(x, 1, z, ["furnace", "smoker", "crafting_table", "cauldron"][mod(x, 4)]); if (z === -17 && x > 58 && x < 69) put(x, 1, z, TRIM); });
  every("bar", (x, z) => { const l = Math.hypot(x + 40, z - 12); if (l >= 2.5 && l < 3.5 && !(x > -39 && z === 12)) put(x, 1, z, WOOD); if (l < 1) box(x, 1, z, x, 3, z, "bookshelf"); if (l >= 4.5 && l < 5.4 && mod(x + z, 3) === 0) soft(x, 1, z, "crimson_fence"); lamps(4)(x, z); });
  // Fires in the salon, drapes beside the tall windows
  for (const x of [8, 20]) { box(x - 1, 1, 30, x + 2, 4, 30, TRIM); box(x, 1, 30, x + 1, 1, 30, "campfire"); box(x, 2, 30, x + 1, 2, 30, "air"); for (const q of [x - 1, x + 2]) put(q, 5, 30, CANDLES); for (const q of [x, x + 1]) if (air(q, 1, 33)) put(q, 1, 33, stair("mangrove", "s")); }
  const DRAPES = { ballroom: "red", salon: "green", lobby: "blue", cafe: "yellow", dining: "red" }; for (const c of cellsIn) { const { x, z } = c, colour = DRAPES[hall(x, z)], { d, along, out } = c.room, [i, j] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[out]; if (!colour || d < 1.9 || d > 2.1 || mod(along, 4) !== 0 || get(x + i, 3, z + j) === "air" || get(x + i, 3, z + j) === GLASS) continue; for (let f = 1; f <= (hall(x, z) === "ballroom" ? 9 : 4); f++) soft(x, f, z, `${colour}_wool`); }
  // Ballroom: two storeys, a sprung floor, chandeliers and a stage
  box(29, 0, 32, 66, 0, 48, (x, _, z) => ((x + z) % 2 ? "birch_planks" : "oak_planks")); for (let x = 33; x <= 63; x += 10) for (const z of [36, 40, 44]) { put(x, 9, z, GOLD); put(x, 8, z, "glowstone"); put(x, 7, z, HANG); }
  box(61, 1, 35, 66, 1, 45, "red_wool"); box(67, 2, 35, 67, 7, 45, (x, f, z) => (house(x, z) && get(x, f, z) !== GLASS ? "red_wool" : undefined)); put(60, 1, 40, stair("dark_oak", "e")); put(64, 2, 40, "noteblock"); box(64, 2, 42, 64, 2, 43, "jukebox");
  // Pool
  box(85, -4, -10, 96, 0, 12, (x, f, z) => (x === 85 || x === 96 || z === -10 || z === 12 || f === -4 ? (f === 0 ? "quartz_block" : "prismarine_bricks") : f === 0 ? "air" : "water")); box(89, -4, -7, 92, -4, 9, (x, f, z) => (z % 4 === 0 ? "sea_lantern" : undefined)); every("pool", (x, z, d) => { if (d < 12) lamps(5)(x, z); if (d >= 9 && d < 10 && mod(x + z, 5) === 0 && air(x, 1, z)) put(x, 1, z, stair("birch", "n")); });
  for (const z of [-6, 1, 8]) put(97, 1, z, STAND);

  /* ---- Stairs ---- */
  for (const s of STAIRS) { const zs = (k) => s.z + k, tops = FLOORS.filter((f) => f <= s.top);
    box(s.x, 1, s.z, s.x + 3, next(s.top) - 1, s.z + 7, (x, f, z) => (FLOORS.includes(f) ? undefined : "air"));
    for (const f of FLOORS) if (f && f <= s.top) box(s.x, f, s.z + (f === 6 ? 6 : 0), s.x + 3, f, s.z + 7, PLANK); box(s.x, 6, s.z, s.x + 3, 6, s.z + 5, "air");
    for (let f = 1; f < next(s.top); f++) { for (let k = -1; k <= 8; k++) for (const x of [s.x - 1, s.x + 4]) if (!eaveWall(x, zs(k), f)) put(x, f, zs(k), PANEL_WALL(f)); for (let x = s.x; x <= s.x + 3; x++) for (const k of [-1, 8]) if (!eaveWall(x, zs(k), f)) put(x, f, zs(k), PANEL_WALL(f)); }
    tops.forEach((F, n) => { const end = n % 2 ? 7 : 0; box(s.x + 4, F + 1, zs(end), s.x + 4, F + 2, zs(end), "air"); for (let t = 5; t <= (s.lobby ? 7 : 5); t++) if (get(s.x + t, F + 1, zs(end)) !== undefined && !/glass|brick/.test(get(s.x + t, F + 1, zs(end)))) box(s.x + t, F + 1, zs(end), s.x + t, F + 2, zs(end), "air"); });
    tops.slice(0, -1).forEach((F, n) => { const up = n % 2 === 0, lane = up ? s.x : s.x + 2, run = next(F) - F; for (let k = 0; k < run; k++) { const z = up ? zs(1 + k) : zs(6 - k), f = F + 1 + k; box(lane, f + 1, z, lane + 1, Math.min(f + 3, next(next(F)) - 1), z, "air"); box(lane, f, z, lane + 1, f, z, stair("spruce", up ? "s" : "n")); } });
    tops.forEach((F, n) => { put(n % 2 ? s.x : s.x + 3, next(F) - 1, zs(n % 2 ? 0 : 7), HANG); });
  }
  function eaveWall(x, z, f) { return AROUND.some(([i, j]) => eave(x + i, z + j) < f); }
  function PANEL_WALL(f) { return FLOORS.includes(f) ? WOOD : PLASTER; }

  /* ---- Ways in ---- */
  // The arch from the street into the courtyard, then the porte-cochère and the lobby
  for (let z = 30; z <= 53; z++) for (let x = -11; x <= -7; x++) { if (!house(x, z)) continue; box(x, 1, z, x, x === -11 || x === -7 ? 4 : 5, z, "air"); put(x, 0, z, "polished_andesite"); if (z % 5 === 0 && x === -9) put(x, 5, z, HANG); }
  const DOOR = 8; box(-6, 0, DOOR - 3, 1, 0, DOOR + 3, "polished_andesite"); box(2, 1, DOOR - 1, 5, 3, DOOR + 1, "air"); for (const x of [-5, -1]) for (const z of [DOOR - 4, DOOR + 4]) box(x, 1, z, x, 4, z, ASHLAR); box(-6, 5, DOOR - 5, 1, 5, DOOR + 5, TRIM);
  for (let k = 0; k < 5; k++) box(-6 + k, 6 + k, DOOR - 5 + k, 1 - (k > 2 ? k - 2 : 0), 6 + k, DOOR + 5 - k, COPPER); box(-2, 11, DOOR, -2, 12, DOOR, COPPER); put(-2, 13, DOOR, GOLD); for (const z of [DOOR - 2, DOOR + 2]) put(-3, 4, z, HANG);
  const doorway = (x1, z1, x2, z2) => box(x1, 1, z1, x2, 3, z2, "air");
  doorway(24, 16, 26, 18); doorway(46, 47, 48, 51); doorway(107, -2, 109, 0); doorway(36, -15, 38, -13);
  // From the dining room to the terrace: through the wall wherever it is, straight west
  for (let z = -10; z <= -8; z++) { let x = -26; while (house(x, z)) { box(x, 1, z, x, 3, z, "air"); x--; } }
  // Courtyards: paving, lawns, a fountain and lamps
  const court = (x, z) => COURTS.findIndex((c) => within(c, x + 0.5, z + 0.5));
  for (const c of plan.values()) { if (c.eave) continue; const k = court(c.x, c.z); if (k === 0) put(c.x, 0, c.z, mod(c.x + c.z, 5) ? "stone_bricks" : "polished_andesite"); if (k === 1) { const path = Math.abs(c.z - 8) < 2 || Math.abs(c.x - 45) < 2; if (path) put(c.x, 0, c.z, "gravel"); else if (mod(c.x, 6) === 0 && mod(c.z, 6) === 2) { put(c.x, 1, c.z, "azalea"); } } }
  const fountain = (x, z) => { for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const l = Math.hypot(i, j); if (l > 4.3) continue; put(x + i, 0, z + j, TRIM); put(x + i, 1, z + j, l > 3.3 ? TRIM : "water"); } box(x, 1, z, x, 4, z, ASHLAR); put(x, 5, z, GOLD); }; fountain(45, 8);
  const lamp = (x, z) => { box(x, 1, z, x, 3, z, "polished_blackstone_wall"); put(x, 4, z, STAND); };
  for (const [x, z] of [[-14, 6], [-12, 25], [-4, 25], [-3, -8], [32, 4], [32, 12], [54, 4], [54, 12], [40, 24], [50, 24], [40, -8], [50, -8]]) lamp(x, z);

  // Spruces on the lawns, beds of flowers under the windows
  const FLOWERS = ["poppy", "cornflower", "oxeye_daisy", "allium"], spruce = (x, z, h) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (get(x + i, 0, z + j) !== "grass_block" || !air(x + i, 1, z + j)) return; for (let f = 2; f <= h + 1; f++) { const l = f > h ? 0 : ((h - f) % 3) * 0.8 + 0.9 + (f < h / 2 ? 0.5 : 0); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) <= l && air(x + i, f, z + j)) put(x + i, f, z + j, "spruce_leaves|persistent_bit=true"); } box(x, 1, z, x, h, z, "spruce_log|pillar_axis=y"); };
  for (let x = -40; x <= 104; x += 9) { spruce(x, -46 - mod(x, 4) * 2, 9 + mod(x, 3) * 2); spruce(x + 4, -56 + mod(x, 3), 8 + mod(x, 4)); spruce(x + 6, 64, 7 + mod(x, 3)); }
  for (let z = -26; z <= 26; z += 5) for (let x = 29; x <= 56; x += 27) if (Math.abs(z - 8) > 5) spruce(x, z, 6);
  for (const c of plan.values()) if (!c.eave && c.z < 51 && get(c.x, 0, c.z) === "grass_block" && air(c.x, 1, c.z) && SIDES.some(([i, j]) => eave(c.x + i, c.z + j)) && !SIDES.some(([i, j]) => air(c.x + i, 1, c.z + j) && eave(c.x + i, c.z + j))) put(c.x, 1, c.z, mod(c.x + c.z, 5) ? FLOWERS[mod(c.x * 3 + c.z, 4)] : "azalea");

  /* ---- The street, the terrace, the slide and the Champlain monument ---- */
  for (let z = 52; z <= 58; z++) for (let x = -50; x <= 112; x++) if (!house(x, z)) { put(x, 0, z, z === 52 || z === 58 ? TRIM : mod(x * 3 + z * 5, 7) ? "cobblestone" : "andesite"); }
  for (let z = 46; z < 52; z++) for (let x = -11; x <= -7; x++) if (!house(x, z)) put(x, 0, z, "polished_andesite"); for (let z = -34; z <= 52; z++) for (let x = 110; x <= 112; x++) put(x, 0, z, "cobblestone"); put(109, 0, -1, "cobblestone"); put(109, 0, -2, "cobblestone"); put(109, 0, 0, "cobblestone");
  for (let x = -45; x <= 105; x += 12) lamp(x, 59);
  for (let x = -51; x <= -27; x++) for (let z = -10; z <= -8; z++) if (!house(x, z)) put(x, 0, z, "gravel");
  const RAIL = "warped_fence"; for (let z = g1.z1; z <= g1.z2; z++) { if (Math.abs(z - 14) <= 2) continue; /* the stairs from the ranch: roads.mjs */ put(g1.x1, 1, z, RAIL); if (mod(z, 10) === 0) { put(g1.x1, 2, z, RAIL); put(g1.x1, 3, z, STAND); if (!(z > -11 && z < -7) && z < 50) { put(-52, 1, z, stair("spruce", "e")); put(-52, 1, z + 1, stair("spruce", "e")); } } } for (let x = g1.x1; x <= -53; x++) for (const z of [g1.z1, g1.z2]) put(x, 1, z, RAIL);
  for (const z of [4, 24, 44]) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const l = Math.hypot(i, j), x = -60; if (l > 4.4) continue; for (let k = 0; k < 4; k++) if (l <= 4.4 - k * 1.2) put(x + i, 5 + k, z + j, k % 2 ? "white_wool" : COPPER); if (l > 3.5 && Math.abs(i * j) === 6) box(x + i, 1, z + j, x + i, 4, z + j, RAIL); if (!l) { put(x, 4, z, HANG); put(x, 9, z, GOLD); } }
  // The toboggan slide: three lanes of ice, with stairs beside it
  const TOP = 18, SZ = g1.z1 + 4, slope = (z) => (z < SZ + 5 ? TOP : Math.max(1, TOP - Math.floor((z - SZ - 5) / 2.6)));
  for (let z = SZ; slope(z) > 1 || z < SZ + 5; z++) { const h = slope(z); for (let x = -66; x <= -60; x++) { const lane = (x + 66) % 2; put(x, h, z, lane ? "packed_ice" : PLANK); if (!lane && z >= SZ + 5) put(x, h + 1, z, RAIL); else if (z === SZ || (x === -66 && z < SZ + 5)) put(x, h + 1, z, RAIL); if (z % 6 === 0 && (x === -66 || x === -60)) box(x, 1, z, x, h - 1, z, "spruce_log|pillar_axis=y"); if (z % 6 === 0 && h > 4) put(x, h - 1, z, "spruce_log|pillar_axis=x"); } }
  for (let k = 0; k < TOP; k++) { const z = SZ + 4 + TOP - k; for (const x of [-59, -58]) { put(x, 1 + k, z, stair("spruce", "n")); if (k) put(x, k, z, PLANK); } put(-57, 1 + k, z, RAIL); put(-57, 2 + k, z, RAIL); if (k && k % 6 === 0) box(-58, 1, z, -58, k - 1, z, "spruce_log|pillar_axis=y"); } box(-59, TOP, SZ, -57, TOP, SZ + 4, PLANK); for (let z = SZ; z <= SZ + 4; z++) put(-57, TOP + 1, z, RAIL); for (const x of [-59, -58]) put(x, TOP + 1, SZ, RAIL); box(-58, 1, SZ + 1, -58, TOP - 1, SZ + 1, "spruce_log|pillar_axis=y"); put(-63, TOP + 1, SZ, RAIL); put(-57, TOP + 2, SZ, STAND); put(-57, TOP + 2, SZ + 4, STAND);
  // Samuel de Champlain, hat in hand, on his pedestal
  { const x = -44, z = 50; box(x - 3, 1, z - 3, x + 3, 1, z + 3, TRIM); box(x - 2, 2, z - 2, x + 2, 3, z + 2, ASHLAR); box(x - 1, 4, z - 1, x + 1, 9, z + 1, "smooth_quartz"); box(x - 2, 10, z - 2, x + 2, 10, z + 2, TRIM); box(x, 11, z - 1, x, 12, z + 1, "waxed_weathered_copper"); put(x, 12, z, "waxed_weathered_copper"); box(x, 13, z - 1, x, 14, z + 1, "waxed_weathered_copper"); put(x, 15, z, "waxed_weathered_copper"); put(x - 1, 14, z + 1, "waxed_weathered_copper"); put(x - 1, 15, z + 1, "waxed_weathered_copper"); }

  const cells = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x - O.x, y - G, z - O.z) || undefined; } };
  // The game turns whichever half of a bed is placed into its head and adds the foot itself: clear both, then place the heads last
  const from = [O.x + X0, G + LOW, O.z + Z0], bare = grid.map((b) => (names[b].startsWith("bed|") ? 1 : b)), placed = gridBoxes(bare, names, [W, H, D], from);
  grid.forEach((b, i) => { if (/^bed.*head_piece_bit=true/.test(names[b])) { const p = [from[0] + (i % W), from[1] + Math.floor(i / W / D), from[2] + (Math.floor(i / W) % D)]; placed.boxes.push([...p, ...p, names[b]]); } });
  return { name: "Château Frontenac", view: [O.x - 65.5, G + 1, O.z + 14.5], look: [O.x + 15, G + 34, O.z + 8], doorways, cells, get, grid, names, size: [W, H, D], from, ...placed };
}
