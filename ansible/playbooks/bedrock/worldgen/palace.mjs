// Buckingham Palace at full size: the front, the quadrangle, the state rooms, the forecourt and the Victoria Memorial.
// Heights f count from the forecourt: f 0 is the paving, people stand on it at f 1.
import { GROUND as G, PALACE as P, MEMORIAL as M, GROUNDS as S } from "../pack/scripts/palace.js";
import { SITE as RANCH } from "../pack/scripts/ranch.js";
import { hash } from "../pack/scripts/fuji.js";
import { ground } from "./roads.mjs";
import { gridBoxes } from "./colosseum.mjs";

const EDGE = 10, LOW = -8, HIGH = 50, X0 = S.x1 - EDGE, Z0 = S.z1 - EDGE, W = S.x2 - S.x1 + 1 + 2 * EDGE, D = S.z2 - S.z1 + 1 + 2 * EDGE, H = HIGH - LOW + 1;
const STONE = "smooth_quartz", RUSTIC = "quartz_bricks", LINE = "polished_diorite", PILASTER = "quartz_pillar|pillar_axis=y", BAND = "quartz_block", FRAME = "bone_block|pillar_axis=y", GLASS = "glass_pane", GOLD = "gold_block", BARS = "iron_bars", LEAD = "deepslate_tiles", GRAVEL = "granite";
const RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (kind, d, down = false) => `${kind}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=${down}`, slab = (kind, half = "bottom") => `${kind}_slab|minecraft:vertical_half=${half}`;
const HANG = "lantern|hanging=true", STAND = "lantern|hanging=false", CANDLES = "white_candle|candles=2,lit=true", LEAVES = "oak_leaves|persistent_bit=true", RAIL = "diorite_wall", PARQUET = ["dark_oak_planks", "spruce_planks"];
const CX = 90.5, across = (x) => Math.abs(x - CX) - 0.5, along = (z) => Math.abs(z - 193);
export const FLOORS = [{ f: 1, top: 6 }, { f: 8, top: 14 }, { f: 16, top: 19 }], ROOF = 20;
// Bays of five: a pilaster, wall, a window two wide, wall
const bayX = (x) => { const k = (across(x) + 3) % 5; return k === 0 ? "p" : k === 2 || k === 3 ? "g" : "w"; }, bayZ = (z) => { const k = along(z) % 5; return k === 2 ? "p" : k === 4 || k === 0 ? "g" : "w"; };
const QUAD = { x1: 52, x2: 129, z1: 161, z2: 216 };

// alone: the grounds by themselves on a level foundation, for a world without our hill (pack-builds.mjs)
export function palace({ alone = false } = {}) {
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), inside = (x, f, z) => x >= X0 && x < X0 + W && z >= Z0 && z < Z0 + D && f >= LOW && f <= HIGH;
  const put = (x, f, z, b) => { if (!inside(x, f, z)) throw new Error(`outside the site: ${x} ${f} ${z}`); if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } grid[((f - LOW) * D + z - Z0) * W + x - X0] = ids.get(b); };
  const get = (x, f, z) => (inside(x, f, z) ? names[grid[((f - LOW) * D + z - Z0) * W + x - X0]] : "");
  const box = (x1, f1, z1, x2, f2, z2, b) => { for (let f = Math.min(f1, f2); f <= Math.max(f1, f2); f++) for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) { const q = typeof b === "function" ? b(x, f, z) : b; if (q) put(x, f, z, q); } };
  const both = (x) => [x, 2 * CX - x]; // mirror across the palace's axis
  const checker = (a, b) => (x, f, z) => ((x + z) % 2 ? a : b), air = (x, f, z) => get(x, f, z) === "air";

  // A pond on the hill reaches into the graded strip: a bank as high as its shore keeps the water out
  const shore = (x, z) => { let y = -99; for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const g = ground(x + a, z + b); if (g && !g.wet && Math.hypot(a, b) <= 7) y = Math.max(y, g.y); } return y; };
  // Land: level inside the grounds, then graded into the hills and shores around them
  if (alone) { box(S.x1, LOW, S.z1, S.x2, -1, S.z2, "dirt"); box(S.x1, 0, S.z1, S.x2, 0, S.z2, "grass_block"); box(S.x1, 1, S.z1, S.x2, HIGH, S.z2, "air"); }
  else for (let z = Z0; z < Z0 + D; z++) for (let x = X0; x < X0 + W; x++) {
    const m = Math.max(S.x1 - x, x - S.x2, S.z1 - z, z - S.z2, 0), g = ground(x, z); if ((x >= RANCH.x1 && z <= RANCH.z2) || !g || (m && g.built)) continue;
    const pond = m && g.wet; if (pond && z > 235) continue;
    const t = pond ? Math.min(HIGH - 13, Math.max(0, shore(x, z) - G)) : m ? Math.round(G + ((g.y - G) * m) / (EDGE + 1)) - G : 0, up = Math.max(HIGH - 20, 0); if (t < LOW || t > HIGH - 12) continue;
    if (t > LOW) box(x, Math.max(LOW, Math.min(t - 3, g.y - G)), z, x, t - 1, z, "dirt"); put(x, t, z, "grass_block"); box(x, t + 1, z, x, m ? Math.max(t + 8, Math.min(HIGH, g.y - G + 10)) : Math.max(up, Math.min(HIGH, g.y - G + 12)), z, "air");
  }
  box(P.x1 - 2, 1, P.z1 - 4, P.x2 + 2, HIGH, P.z2 + 8, "air");

  /* ---- Walls, floors and roof ---- */
  const solid = (x, z) => x >= P.x1 && x <= P.x2 && z >= P.z1 && z <= P.z2 && !(x >= QUAD.x1 && x <= QUAD.x2 && z >= QUAD.z1 && z <= QUAD.z2);
  const column = (kind, x, z, [dx, dz], plain) => {
    for (let f = 1; f <= 19; f++) {
      let b = f <= 6 ? (f % 3 === 0 ? LINE : RUSTIC) : STONE;
      if (f === 7 || f === 15) b = BAND;
      if (kind === "g" && ((f >= 2 && f <= 5) || (f >= 9 && f <= 13) || (f >= 16 && f <= 18))) b = GLASS;
      if (kind === "w" && ((f >= 2 && f <= 5) || (f >= 9 && f <= 13) || (f >= 16 && f <= 18))) b = f <= 6 ? b : FRAME;
      put(x, f, z, b);
    }
    put(x, ROOF, z, BAND);
    const o = (f, b) => put(x + dx, f, z + dz, b), d = dx ? (dx > 0 ? "w" : "e") : dz > 0 ? "n" : "s";
    o(1, LINE); o(7, slab(STONE, "top")); o(20, BAND); o(19, stair("smooth_quartz", d, true));
    if (kind === "p") { for (let f = 7; f <= 18; f++) o(f, f === 7 || f === 18 ? "chiseled_quartz_block|pillar_axis=y" : PILASTER); for (let f = 2; f <= 6; f++) o(f, f % 3 ? RUSTIC : LINE); o(19, BAND); }
    else if (!plain) { o(8, slab(STONE)); o(14, kind === "g" ? stair("smooth_quartz", d, true) : slab(STONE, "top")); if (kind === "g") o(6, slab(STONE, "top")); }
    // Balustrade with urns
    put(x, 21, z, kind === "p" ? BAND : "diorite_wall"); put(x, 22, z, kind === "p" ? BAND : slab(STONE)); if (kind === "p" && (dx ? along(z) : across(x)) % 10 === 2) put(x, 23, z, "diorite_wall");
  };
  for (let z = P.z1; z <= P.z2; z++) for (let x = P.x1; x <= P.x2; x++) {
    if (!solid(x, z)) { put(x, 0, z, across(x) === 38 || z === QUAD.z1 || z === QUAD.z2 ? "smooth_stone" : GRAVEL); continue; }
    put(x, 0, z, checker("polished_diorite", STONE)(x, 0, z)); for (const f of [7, 15]) put(x, f, z, PARQUET[(x + z) % 2]); put(x, ROOF, z, "smooth_stone");
  }
  for (let x = P.x1; x <= P.x2; x++) { column(bayX(x), x, P.z1, [0, -1]); column(bayX(x), x, P.z2, [0, 1]); if (x >= QUAD.x1 && x <= QUAD.x2) { column(bayX(x), x, QUAD.z1 - 1, [0, 1]); column(bayX(x), x, QUAD.z2 + 1, [0, -1]); } }
  for (let z = P.z1; z <= P.z2; z++) { column(bayZ(z), P.x1, z, [-1, 0]); column(bayZ(z), P.x2, z, [1, 0]); if (z >= QUAD.z1 && z <= QUAD.z2) { column(bayZ(z), QUAD.x1 - 1, z, [1, 0]); column(bayZ(z), QUAD.x2 + 1, z, [-1, 0]); } }
  for (const x of [P.x1, P.x2]) for (const z of [P.z1, P.z2]) for (let f = 1; f <= 22; f++) put(x, f, z, f <= 6 ? RUSTIC : f < 19 ? PILASTER : BAND);
  // Low lead roofs behind the balustrade, with chimneys
  const hip = (x1, z1, x2, z2) => { for (let k = 0; k < 6 && x1 + k <= x2 - k && z1 + k <= z2 - k; k++) box(x1 + k, 21 + k, z1 + k, x2 - k, 21 + k, z2 - k, LEAD); };
  hip(P.x1 + 2, P.z1 + 2, P.x2 - 2, QUAD.z1 - 3); hip(P.x1 + 2, QUAD.z2 + 3, P.x2 - 2, P.z2 - 2); for (const [a, b] of [[P.x1 + 2, QUAD.x1 - 3], [QUAD.x2 + 3, P.x2 - 2]]) hip(a, P.z1 + 6, b, P.z2 - 6);
  for (const a of [20, 35, 47]) for (const x of both(CX + a + 0.5)) for (const z of [153, a > 40 ? 229 : 221]) { box(x, 21, z - 1, x, 29, z + 1, "smooth_stone"); box(x, 30, z - 1, x, 30, z + 1, "flower_pot"); }

  /* ---- The front: centre and end pavilions, the balcony, three gates ---- */
  const pavilion = (a1, a2, top) => { for (let x = P.x1 - 1; x <= P.x2 + 1; x++) { const a = across(x); if (a < a1 || a > a2) continue; const kind = bayX(x);
    for (const z of [P.z1 - 1, P.z1 - 2]) for (let f = 1; f <= 20; f++) { const face = z === P.z1 - 2; if (f <= 6) { if (!(kind === "g" && f >= 2 && f <= 5)) put(x, f, z, f % 3 ? RUSTIC : LINE); else put(x, f, z, "air"); } else if (f === 7 || f >= 19) put(x, f, z, BAND); else if (face) put(x, f, z, kind === "p" ? PILASTER : "air"); }
    put(x, 0, P.z1 - 2, STONE); put(x, 21, P.z1 - 2, kind === "p" ? BAND : "diorite_wall"); }
    const mid = (a1 + a2) / 2, half = (a2 - a1) / 2; for (const x of Array.from({ length: P.x2 - P.x1 + 3 }, (_, i) => P.x1 - 1 + i)) { const a = across(x), off = a1 ? Math.abs(a - mid) : a; if (a < a1 || a > a2) continue; const rise = Math.max(0, Math.round((1 - off / ((a1 ? half : a2) + 0.5)) * top)); for (let k = 0; k <= rise; k++) box(x, 21 + k, P.z1 - 2, x, 21 + k, P.z1, k === rise ? BAND : k && k < rise - 1 ? "white_concrete" : STONE); } };
  pavilion(0, 12, 6); for (const [a, b] of [[42, 52]]) pavilion(a, b, 4);
  // The royal arms in the pediment
  for (const [x, f] of [[90, 23], [91, 23], [90, 24], [91, 24], [88, 23], [93, 23], [87, 22], [94, 22]]) put(x, f, P.z1 - 3, GOLD); put(90, 25, P.z1 - 3, "red_wool"); put(91, 25, P.z1 - 3, "red_wool"); for (const x of [89, 92]) put(x, 23, P.z1 - 3, "blue_wool");
  box(86, 21, P.z1 - 3, 95, 21, P.z1 - 3, BAND); for (const x of [87, 94]) put(x, 23, P.z1 - 3, GOLD); for (const x of [89, 90, 91, 92]) put(x, 22, P.z1 - 3, STONE); for (const x of [88, 93]) put(x, 22, P.z1 - 3, STONE);
  // The balcony: red drapes on a stone balustrade
  box(82, 7, P.z1 - 5, 99, 7, P.z1 - 3, BAND); for (const x of [83, 88, 93, 98]) box(x, 5, P.z1 - 4, x, 6, P.z1 - 3, BAND);
  for (let x = 82; x <= 99; x++) { put(x, 8, P.z1 - 5, x % 4 === 2 || x === 99 ? BAND : "diorite_wall"); if (across(x) < 5) { put(x, 7, P.z1 - 6, "red_wool"); put(x, 8, P.z1 - 6, "red_wool"); put(x, 6, P.z1 - 6, GOLD); } } for (const x of [82, 99]) for (const z of [P.z1 - 4, P.z1 - 3]) put(x, 8, z, "diorite_wall");
  box(89, 8, P.z1 - 2, 92, 11, P.z1, "air"); // the balcony doors
  // Gates through the front into the quadrangle
  for (let x = 85; x <= 96; x++) { const a = across(x), arch = a <= 1 ? 6 : a >= 4 && a <= 5 ? 5 : 0; if (!arch) continue; for (let z = P.z1 - 2; z <= QUAD.z1; z++) if (z <= P.z1 || z >= QUAD.z1 - 1) { box(x, 1, z, x, arch - 1, z, "air"); } }
  for (const x of [89, 92, 86, 95]) for (const z of [P.z1 - 2, QUAD.z1]) put(x, 6, z, "chiseled_quartz_block|pillar_axis=y");

  /* ---- Inside: walls between rooms, stairs, doors ---- */
  for (let x = P.x1 + 1; x < P.x2; x++) for (let z = P.z1 + 1; z < P.z2; z++) if (solid(x, z) && solid(x + 1, z) && solid(x - 1, z) && solid(x, z + 1) && solid(x, z - 1)) for (const { f, top } of FLOORS) box(x, f, z, x, top, z, "air");
  const LINING = ["white_terracotta", "white_terracotta", "birch_planks"];
  const doorways = [], doorstep = (x, f, z) => doorways.some(([a, q, b, flat]) => q === f && (flat ? (x === a || x === a + 1) && Math.abs(z - b) < 3 : (z === b || z === b + 1) && Math.abs(x - a) < 3));
  const wall = (x1, z1, x2, z2, doors, levels = [0, 1, 2], b) => { for (const l of levels) { const { f, top } = FLOORS[l]; box(x1, f, z1, x2, top, z2, (x, q, z) => (air(x, q, z) ? (q === f ? "dark_oak_planks" : q === top ? STONE : b ?? LINING[l]) : undefined)); for (const [x, z] of doors) { doorways.push([x, f, z, z1 === z2]); box(x, f, z, x + (z1 === z2 ? 1 : 0), f + 2, z + (z1 === z2 ? 0 : 1), "air"); } } };
  const DIV = [12, 27, 42], doorsAt = (list, z) => list.flatMap((a) => both(CX + a + 0.5).map((x) => [Math.min(x, x), z]));
  // North range: rooms on the forecourt, the Principal Corridor behind
  for (const s of [-1, 1]) { const X = (a) => (s > 0 ? 91 + a : 90 - a), near = (a) => (s > 0 ? X(a) : X(a) - 1);
    wall(X(12), 147, X(12), 159, [[X(12), 156]]); wall(Math.min(X(13), X(51)), 154, Math.max(X(13), X(51)), 154, [[near(19), 154], [near(34), 154], [near(46), 154]], [0]); wall(Math.min(X(13), X(51)), 154, Math.max(X(13), X(51)), 154, [[near(19), 154], [near(34), 154]], [1, 2]); wall(X(27), 147, X(27), 153, [[X(27), 150]]); for (const [l, z] of [[0, 150], [1, 149], [2, 151]]) wall(X(42), 147, X(42), 153, [[X(42), z]], [l]); // the stairs climb out through the top door
    const ends = [Math.min(X(39), X(52)), Math.max(X(39), X(52))]; wall(ends[0], 160, ends[1], 160, [[near(45), 160]], s > 0 ? [0] : [0, 1]); if (s > 0) wall(ends[0], 160, ends[1], 160, [[near(40), 160]], [1, 2]); if (s < 0) wall(ends[0], 160, ends[1], 160, [], [2]); // the Ballroom has no upper floor
    for (const [l, a] of [[0, 40], [1, s > 0 ? 40 : 50], [2, s > 0 ? 40 : undefined]]) wall(ends[0], 217, ends[1], 217, a ? [[near(a), 217]] : [], [l]);
    // South range: state rooms towards the garden, a gallery along the middle, rooms towards the quadrangle
    wall(Math.min(X(0), X(51)), 232, Math.max(X(0), X(51)), 232, [[near(6), 232], [near(19), 232], [near(34), 232], [near(46), 232]], [0, 1]); wall(Math.min(X(0), X(51)), 232, Math.max(X(0), X(51)), 232, [[near(46), 232]], [2]); wall(Math.min(X(7), X(51)), 224, Math.max(X(7), X(51)), 224, [[near(14), 224], [near(34), 224], [near(46), 224]], [0]); wall(Math.min(X(7), X(51)), 224, Math.max(X(7), X(51)), 224, [[near(14), 224], [near(34), 224]], [1]); wall(Math.min(X(7), X(51)), 224, Math.max(X(7), X(51)), 224, [], [2]); box(X(43), 16, 224, X(43), 18, 224, "air");
    for (const a of DIV) wall(X(a), 233, X(a), 239, [[X(a), 235]]); for (const a of [7, 27]) for (const l of [0, 1, 2]) wall(X(a), 218, X(a), 223, a === 7 || (l === 1 && s > 0) /* behind the throne */ ? [] : [[X(a), 220]], [l]); for (const [l, z] of [[0, 220], [1, 220], [2, 222]]) wall(X(42), 218, X(42), 223, [[X(42), z]], [l]); wall(X(42), 225, X(42), 231, [[X(42), 228]], [0, 1]); wall(X(42), 225, X(42), 231, [], [2]);
    // Corner staircases
    const steps = (a, f, z, up) => { put(X(a), f, z, stair("quartz", (up > 0) === (s > 0) ? "e" : "w")); };
    for (const z0 of [147, 218]) { for (let k = 0; k < 7; k++) for (const z of [z0, z0 + 1]) { steps(44 + k, 1 + k, z, 1); if (k) box(X(44 + k), 1, z, X(44 + k), k, z, STONE); box(X(44 + k), 2 + k, z, X(44 + k), k < 3 ? 6 : 5 + k, z, "air"); } for (let a = 47; a <= 49; a++) for (const z of [z0, z0 + 1]) put(X(a), 7, z, "air"); // only where a head needs it
      for (let k = 0; k < 8; k++) for (const z of [z0 + 4, z0 + 5]) { steps(50 - k, 8 + k, z, -1); if (k) box(X(50 - k), 8, z, X(50 - k), 7 + k, z, STONE); box(X(50 - k), 9 + k, z, X(50 - k), Math.min(19, 12 + k), z, "air"); }
      // Rails round both stairwells
      const rail = (a, f, z) => { if (air(X(a), f, z) && !air(X(a), f - 1, z)) put(X(a), f, z, RAIL); };
      for (let a = 46; a <= 49; a++) rail(a, 8, z0 + 2); for (const z of [z0, z0 + 1]) rail(46, 8, z); for (let a = 44; a <= 47; a++) for (const z of [z0 + 3, z0 + 6]) rail(a, 16, z); for (const z of [z0 + 3, z0 + 4, z0 + 5, z0 + 6]) rail(48, 16, z); }
    // Side ranges: a corridor on the quadrangle side
    if (s > 0) { wall(134, 161, 134, 216, [166, 176, 186, 196, 206, 212].map((z) => [134, z]), [1, 2]); for (const z of [171, 181, 191, 201]) wall(135, z, 142, z, [], [1, 2]); wall(131, 188, 142, 188, [[136, 188]], [0]); }
    else wall(39, 188, 50, 188, [[44, 188]], [0]);
  }

  /* ---- Rooms ---- */
  const chandelier = (x, z, top, big) => { for (const q of [x, x + 1]) { put(q, top, z, GOLD); put(q, top - 1, z, "glowstone"); put(q, top - 2, z, HANG); } if (big) for (const q of [x - 1, x + 2]) { put(q, top, z, GOLD); put(q, top - 1, z, HANG); } };
  const carpet = (x1, z1, x2, z2, f, main, rim) => box(x1, f, z1, x2, f, z2, (x, q, z) => (air(x, q, z) ? `${x === x1 || x === x2 || z === z1 || z === z2 ? rim : main}_carpet` : undefined));
  const set = (x, f, z, b) => { put(x, f, z, b); }, sofa = (x1, x2, f, z, d, kind = "mangrove") => box(x1, f, z, x2, f, z, stair(kind, d));
  // Table tops stand on legs: upturned stairs at the ends and edges, and a pedestal every fourth block of a long one
  const top = (x, z, x1, z1, x2, z2, wood) => (x1 === x2 ? `${wood}_planks` : x === x1 || x === x2 ? stair(wood, x === x1 ? "w" : "e", true) : z1 !== z2 && (z === z1 || z === z2) ? stair(wood, z === z1 ? "n" : "s", true) : z1 === z2 && (x - x1) % 4 === 0 ? `${wood}_planks` : slab(wood, "top"));
  const table = (x1, z1, x2, z2, f, wood = "dark_oak") => { box(x1, f, z1, x2, f, z2, (x, q, z) => top(x, z, x1, z1, x2, z2, wood)); for (let x = x1; x <= x2; x += 3) put(x, f + 1, Math.round((z1 + z2) / 2), CANDLES); };
  const hearths = [], hearth = (x, f, z, dz) => { hearths.push([x, f, z, dz]); box(x - 1, f, z, x + 2, f + 2, z, STONE); box(x, f, z, x + 1, f, z, "campfire"); box(x, f + 1, z, x + 1, f + 1, z, "air"); put(x - 1, f + 3, z, CANDLES); put(x + 2, f + 3, z, CANDLES); };
  const bed = (x, f, z, colour) => { box(x, f, z, x + 1, f, z + 2, `${colour}_wool`); box(x, f, z, x + 1, f, z, "white_wool"); box(x - 1, f, z - 0, x - 1, f + 2, z, "dark_oak_fence"); box(x + 2, f, z, x + 2, f + 2, z, "dark_oak_fence"); for (const q of [x - 1, x + 2]) box(q, f, z + 3, q, f + 2, z + 3, "dark_oak_fence"); box(x - 1, f + 3, z, x + 2, f + 3, z + 3, `${colour}_wool`); };
  const pictures = [], picture = (x, f, z, turn, i) => { pictures.push([x, f, z]); const c = ["blue", "red", "green", "yellow", "purple", "cyan", "orange", "light_blue"][i % 8]; for (let k = -1; k <= 2; k++) for (let q = -1; q <= 2; q++) { const edge = k < 0 || k > 1 || q < 0 || q > 1, at = turn ? [x, f + q, z + k] : [x + k, f + q, z]; if (/terracotta|smooth_quartz/.test(get(...at))) put(...at, edge ? GOLD : `${c}_glazed_terracotta|facing_direction=${2 + ((k + 2 * q) % 4)}`); } };
  const drapes = (z, inner, colour, x1, x2) => { for (let x = x1; x <= x2; x++) if (bayX(x) === "w" && air(x, 9, inner)) box(x, 8, inner, x, 13, inner, `${colour}_wool`); };
  const each = (f) => { for (const s of [-1, 1]) f(s, (a) => (s > 0 ? 91 + a : 90 - a), (a, b) => (s > 0 ? [91 + a, 91 + b] : [90 - b, 90 - a])); };

  // Ground floor, front: the gateway, and offices either side
  box(79, 1, 147, 102, 6, 159, (x, f, z) => (across(x) === 7 && f < 7 && (z % 4 === 1) ? "polished_granite" : undefined)); for (const x of [84, 97]) for (const z of [150, 156]) put(x, 6, z, HANG); for (const z of [150, 156]) put(90, 6, z, HANG);
  each((s, X, span) => {
    for (const [a, b, colour] of [[13, 26, "green"], [28, 41, "blue"]]) { const [x1, x2] = span(a, b); carpet(x1 + 2, 148, x2 - 2, 152, 1, colour, "yellow"); table(x1 + 5, 150, x2 - 5, 150, 1); sofa(x1 + 5, x2 - 5, 1, 151, "s", "dark_oak"); box(x1, 1, 153, x1 + 3, 3, 153, (x, f, z) => (air(x, f, z) ? "bookshelf" : undefined)); chandelier(Math.floor((x1 + x2) / 2), 150, 6); }
    { const [x1, x2] = span(13, 51); carpet(x1, 156, x2, 158, 1, "red", "red"); for (let a = 16; a < 52; a += 8) put(X(a), 6, 157, HANG); }
  });
  // First floor, front: the Centre Room behind the balcony, yellow and gold, and the drawing rooms along the front
  carpet(80, 149, 101, 157, 8, "yellow", "red"); chandelier(90, 153, 14, true); chandelier(83, 153, 14); chandelier(97, 153, 14); for (const [x1, x2] of [[82, 85], [96, 99]]) { sofa(x1, x2, 8, 156, "s"); table(x1 + 1, 154, x2 - 1, 154, 8); } for (const x of [80, 101]) { put(x, 8, 158, "flowering_azalea"); } drapes(P.z1, 147, "red", 79, 102); box(88, 8, 147, 93, 11, 147, "air");
  each((s, X, span) => {
    for (const [a, b, colour, wood] of [[13, 26, "light_blue", "birch"], [28, 41, "pink", "cherry"]]) { const [x1, x2] = span(a, b), m = Math.floor((x1 + x2) / 2); carpet(x1 + 1, 148, x2 - 1, 152, 8, colour, "white"); drapes(P.z1, 147, colour, x1, x2); sofa(s > 0 ? x1 : x2 - 3, s > 0 ? x1 + 3 : x2, 8, 152, "s", wood); sofa(m - 1, m + 2, 8, 148, "n", wood); /* clear of the fire and the doors */ table(m, 150, m + 1, 150, 8, wood); chandelier(m, 150, 14); hearth(s > 0 ? x2 - 3 : x1 + 2, 8, 153, -1); picture(s > 0 ? x1 : x2 - 1, 11, 154, false, a); }
    { const [x1, x2] = span(13, 51); carpet(x1, 156, x2, 158, 8, "red", "red"); for (let a = 16; a < 52; a += 7) { put(X(a), 14, 157, GOLD); put(X(a), 13, 157, HANG); } for (const a of [23, 30, 38]) picture(X(a), 11, 154, false, a + (s > 0 ? 1 : 0)); }
  });
  // Second floor: bedrooms
  each((s, X, span) => { for (const [a, b, c] of [[13, 26, "blue"], [28, 41, "purple"]]) for (const [z, zc] of [[147, 0], [236, 1]]) { const [x1, x2] = span(a, b), m = Math.floor((x1 + x2) / 2); bed(m - 3, 16, z, c); carpet(m, z + 1, m + 3, z + 2, 16, c, "white"); put(m + 4, 16, z, "bookshelf"); put(m + 4, 17, z, "bookshelf"); for (const x of [x1 + 1, m + 1]) put(x, 19, z + 2, HANG); } { const [x1, x2] = span(13, 51); carpet(x1, 157, x2, 157, 16, "green", "green"); for (let a = 16; a < 52; a += 8) put(X(a), 19, 157, HANG); } });
  for (const x of [84, 90, 97]) put(x, 19, 153, HANG); for (const x of [82, 88, 94]) { bed(x, 16, 148, "red"); }

  // West range: kitchens and the Queen's Gallery below, the Ballroom above through two floors
  box(40, 1, 163, 41, 1, 185, (x, f, z) => (z % 6 === 0 ? "cauldron|cauldron_liquid=water,fill_level=6" : z % 3 === 0 ? "furnace|minecraft:cardinal_direction=east" : "smooth_stone")); table(44, 165, 47, 183, 1, "oak"); for (let z = 166; z < 186; z += 6) { put(45, 6, z, HANG); put(49, 1, z, "barrel|facing_direction=1,open_bit=false"); put(49, 2, z, "barrel|facing_direction=1,open_bit=false"); }
  for (let z = 191; z < 214; z += 6) { put(44, 6, z, HANG); box(44, 1, z, 45, 2, z + 1, "polished_blackstone"); put(44, 3, z, GOLD); put(45, 3, z + 1, "amethyst_block"); }
  box(39, 15, 161, 50, 15, 216, "air"); box(39, 7, 161, 50, 7, 216, (x, f, z) => ((Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? "oak_planks" : "birch_planks"));
  for (let z = 164; z < 215; z += 5) { for (const x of [39, 50]) { if (bayZ(z) !== "g") box(x, 8, z, x, 18, z, z % 2 ? PILASTER : "red_wool"); } } for (let z = 168; z <= 210; z += 8) chandelier(44, z, 19, true); for (let z = 163; z <= 214; z++) { put(39, 19, z, GOLD); put(50, 19, z, GOLD); }
  box(41, 8, 211, 48, 8, 215, "polished_blackstone"); carpet(41, 211, 48, 215, 9, "red", "yellow"); for (const x of [43, 46]) { put(x, 9, 214, stair("mangrove", "s")); put(x, 10, 215, GOLD); } box(41, 13, 214, 48, 13, 215, "red_wool"); for (const x of [41, 48]) box(x, 9, 214, x, 12, 214, "gold_block"); for (let x = 42; x <= 47; x++) box(x, 14, 215, x, 15 + (x % 3), 215, GOLD); // canopy and thrones
  box(41, 8, 161, 48, 9, 161, "dark_oak_planks"); for (let x = 41; x <= 48; x++) box(x, 10, 161, x, 13 + ((x * 3) % 5), 161, x % 2 ? GOLD : "iron_block"); box(44, 8, 160, 45, 10, 163, "air"); // the organ, over the door
  for (let z = 170; z < 208; z += 4) for (const [x, d] of [[40, "w"], [49, "e"]]) put(x, 8, z, stair("mangrove", d));

  // East range: the pool and the cinema below, private rooms above
  box(133, 0, 164, 140, 0, 184, "water"); box(132, -1, 163, 141, -1, 185, "prismarine_bricks"); for (const [x1, z1, x2, z2] of [[132, 163, 141, 163], [132, 185, 141, 185], [132, 163, 132, 185], [141, 163, 141, 185]]) box(x1, 0, z1, x2, 0, z2, "smooth_quartz"); for (let z = 166; z < 186; z += 6) put(137, 6, z, HANG);
  box(133, 2, 216, 140, 5, 216, "white_concrete"); for (let z = 193; z < 208; z += 3) box(133, 1, z, 140, 1, z, stair("mangrove", "n")); for (const z of [195, 207]) put(131, 6, z, HANG);
  for (const [i, z] of [162, 172, 182, 192, 202].entries()) for (const f of [8, 16]) { const c = ["red", "blue", "green", "purple", "yellow"][(i + f) % 5]; bed(138, f, z, c); carpet(135, z + 4, 140, z + 6, f, c, "white"); put(142, f, z + 6, "bookshelf"); put(142, f + 1, z + 6, "bookshelf"); put(137, f === 8 ? 14 : 19, z + 6, HANG); put(142, f, z, "flowering_azalea"); }
  for (const f of [8, 16]) { carpet(132, 161, 132, 216, f, "red", "red"); for (let z = 164; z < 216; z += 8) put(132, f === 8 ? 14 : 19, z, HANG); }

  // South range, ground floor: the Grand Hall and staircase, the Marble Hall, the Bow Room
  box(83, 1, 217, 98, 6, 217, (x) => (across(x) <= 1 || across(x) === 4 || across(x) === 5 ? "air" : undefined));
  for (let x = 48; x <= 133; x += 6) for (const z of [225, 231]) if (x % 12 && air(x, 1, z) && !doorstep(x, 1, z)) box(x, 1, z, x, 6, z, "polished_granite"); carpet(50, 227, 131, 229, 1, "red", "yellow"); for (let x = 54; x <= 130; x += 8) put(x, 6, 228, HANG);
  box(87, 7, 218, 94, 7, 224, "air"); for (let k = 0; k < 7; k++) { box(87, 1, 219 + k, 94, k, 219 + k, STONE); box(87, k + 1, 219 + k, 94, k + 1, 219 + k, (x) => (x === 87 || x === 94 ? BAND : stair("quartz", "s"))); for (const x of [87, 94]) put(x, k + 2, 219 + k, GOLD); box(88, k + 2, 219 + k, 93, Math.min(k + 6, 14), 219 + k, "air"); }
  for (const x of [86, 95]) for (let z = 218; z <= 225; z++) if (air(x, 8, z)) put(x, 8, z, RAIL); // the landing above the stairs
  for (const x of [83, 98]) for (const f of [6, 14]) put(x, f, 221, HANG);
  // The bow at the back, three floors tall. Its wall turns corners block by block, without diagonal gaps, and is glazed with
  // whole blocks, because panes do not join round a curve. Posts are counted from the middle, so both halves match.
  const inBow = (x, z) => Math.hypot(x - CX, (z - P.z2) * 1.45) <= 10.2, bowWall = (x, z) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => z + j > P.z2 && !inBow(x + i, z + j)));
  const posts = new Set(); { let x = 91, z = P.z2 + 7; while (!(inBow(x, z) && bowWall(x, z))) z--; for (let k = 0, went = new Set(); z > P.z2; k++) { went.add(`${x},${z}`); if (k % 5 === 3) posts.add(`${across(x)},${z}`); const n = [[1, 0], [0, -1], [0, 1]].map(([i, j]) => [x + i, z + j]).find(([a, b]) => inBow(a, b) && bowWall(a, b) && !went.has(`${a},${b}`)); if (!n) break; [x, z] = n; } }
  for (let x = 79; x <= 102; x++) for (let z = P.z2; z <= P.z2 + 7; z++) { const r = Math.hypot(x - CX, (z - P.z2) * 1.45); if (r > 10.2) continue; const shell = bowWall(x, z); if (z === P.z2 && !shell) { for (const { f, top } of FLOORS) box(x, f, z, x, top, z, "air"); continue; } if (z === P.z2) continue;
    put(x, 0, z, "polished_diorite"); for (const f of [7, 15]) put(x, f, z, shell ? BAND : PARQUET[(x + z) % 2]); put(x, 20, z, BAND); put(x, 21, z, shell ? "diorite_wall" : LEAD); if (!shell) { put(x, 22, z, r < 7 ? LEAD : "air"); }
    for (const { f, top } of FLOORS) for (let q = f; q <= top; q++) put(x, q, z, !shell ? "air" : !posts.has(`${across(x)},${z}`) && q > f && q < top ? "glass" : q <= 6 ? RUSTIC : STONE); }
  carpet(83, 234, 98, 243, 1, "light_blue", "white"); chandelier(90, 238, 6); // Bow Room
  box(89, 1, 246, 92, 4, 247, (x, f, z) => (get(x, f, z) === "air" || !get(x, f, z) ? undefined : "air")); for (let z = 240; z <= 247; z++) box(90, 1, z, 91, 3, z, "air");
  carpet(83, 234, 98, 243, 8, "blue", "yellow"); chandelier(90, 238, 14, true); chandelier(84, 236, 14); chandelier(96, 236, 14); // Music Room and its piano
  box(86, 8, 241, 88, 8, 242, "polished_blackstone"); put(89, 8, 241, stair("quartz", "w")); put(90, 8, 241, stair("mangrove", "w")); for (const x of [82, 99]) put(x, 8, 238, "flowering_azalea");
  each((s, X, span) => {
    // Garden side: State Dining Room and White Drawing Room upstairs, morning rooms below
    for (const [a, b, below, above] of [[13, 26, "yellow", s > 0 ? "white" : "red"], [28, 41, "green", s > 0 ? "light_blue" : "green"]]) { const [x1, x2] = span(a, b), m = Math.floor((x1 + x2) / 2);
      carpet(x1 + 1, 234, x2 - 1, 238, 1, below, "white"); sofa(m - 3, m - 1, 1, 238, "s", "cherry"); table(m + 1, 236, m + 3, 236, 1, "cherry"); chandelier(m, 236, 6);
      carpet(x1 + 1, 234, x2 - 1, 238, 8, above, "yellow"); drapes(P.z2, 239, above === "white" ? "yellow" : above, x1, x2); chandelier(m, 236, 14, true); hearth(s > 0 ? x1 + 9 : x1 + 2, 8, 233, 1); picture(m + (s > 0 ? -5 : 3), 11, 232, false, a + s + 3);
      if (a === 13 && s < 0) { table(x1 + 3, 236, x2 - 3, 236, 8); for (let x = x1 + 3; x <= x2 - 3; x++) { if (x > x1 + 4) put(x, 8, 235, stair("mangrove", "n")); put(x, 8, 237, stair("mangrove", "s")); } } else { sofa(m - 4, m - 2, 8, 237, "s", "birch"); sofa(m + 2, m + 4, 8, 237, "s", "birch"); table(m - 1, 236, m + 1, 236, 8, "birch"); } }
    // Quadrangle side, first floor: Throne Room (east) and Green Drawing Room (west)
    const [x1, x2] = span(8, 26), m = Math.floor((x1 + x2) / 2); drapes(QUAD.z2 + 1, 218, s > 0 ? "red" : "green", x1, x2); carpet(x1, 219, x2, 223, 8, s > 0 ? "red" : "green", s > 0 ? "red" : "yellow"); for (const x of [x1 + 3, m, x2 - 4]) chandelier(x, 221, 14);
    if (s > 0) { box(x2 - 3, 8, 218, x2, 8, 223, "polished_blackstone"); box(x2 - 3, 9, 219, x2, 9, 222, "red_carpet"); for (const z of [220, 221]) { put(x2 - 1, 9, z, stair("mangrove", "e")); put(x2, 9, z, "red_wool"); put(x2, 10, z, GOLD); } box(x2 - 2, 13, 219, x2, 13, 222, "red_wool"); box(x2 - 3, 13, 219, x2 - 3, 13, 222, GOLD); for (const z of [218, 223]) box(x2 - 3, 9, z, x2 - 3, 13, z, GOLD); }
    else { sofa(m - 5, m - 3, 8, 222, "s", "warped"); sofa(m + 3, m + 5, 8, 222, "s", "warped"); for (let x = m - 5; x <= m + 5; x++) if (doorstep(x, 8, 222)) put(x, 8, 222, "air"); table(m, 221, m + 1, 221, 8); }
    for (const l of [0]) { const [a, b] = span(28, 41); box(a, 1, 218, b, 3, 218, (x, f, z) => (bayX(x) === "g" || across(x) > 38 || !air(x, f, z) ? undefined : "bookshelf")); chandelier(Math.floor((a + b) / 2), 221, 6); table(a + 3, 221, b - 3, 221, 1); }
    { const [a, b] = span(28, 41); carpet(a, 219, b, 223, 8, "purple", "yellow"); chandelier(Math.floor((a + b) / 2), 221, 14); }
  });
  // The Picture Gallery runs through two floors to a glass roof
  box(50, 15, 225, 131, 15, 231, (x) => (across(x) < 41 ? "air" : undefined)); box(50, 20, 226, 131, 26, 230, (x, f, z) => (across(x) < 40 ? (f === 20 || (f === 21 && z !== 226 && z !== 230) ? "glass" : "air") : undefined)); box(50, 21, 226, 131, 26, 230, (x, f) => (across(x) < 40 && f > 20 ? "air" : undefined));
  carpet(52, 227, 129, 229, 8, "red", "yellow"); for (let x = 54, i = 0; x < 130; x += 6, i++) for (const z of [224, 232]) if (![87, 88, 89, 90, 91, 92, 93, 94].includes(x + (z === 224 ? 0 : 99))) picture(x, 10, z, false, i + (z === 224 ? 0 : 3)); for (let x = 58; x < 128; x += 11) for (const z of [225, 231]) if (air(x, 8, z) && !(z === 225 && across(x) < 6)) /* the head of the stairs */ { put(x, 8, z, STONE); put(x, 9, z, "diorite_wall"); put(x, 10, z, x % 2 ? BAND : GOLD); }
  for (let x = 60; x <= 122; x += 12) { put(x, 8, 228, slab("dark_oak")); put(x + 1, 8, 228, slab("dark_oak")); }

  /* ---- Furniture for the quieter rooms. It only goes where there is floor and space ---- */
  const free = (x, f, z) => !doorstep(x, f, z) && air(x, f, z) && air(x, f + 1, z) && !air(x, f - 1, z), add = (x, f, z, b) => { if (free(x, f, z)) put(x, f, z, b); }, row = (x1, x2, f, z, b) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) add(x, f, z, b); };
  const tub = (x, f, z) => add(x, f, z, "flowering_azalea"), lamp = (x, f, z, wood = "dark_oak") => { if (free(x, f, z)) { put(x, f, z, `${wood}_planks`); put(x, f + 1, z, STAND); } };
  const desk = (x, f, z, wood = "dark_oak") => { if (![0, 1, 2].every((k) => free(x + k, f, z) && free(x + k, f, z + 1))) return; for (const k of [0, 1, 2]) put(x + k, f, z, top(x + k, z, x, z, x + 2, z, wood)); put(x, f + 1, z, CANDLES); put(x + 1, f, z + 1, stair(wood, "s")); };
  const shelves = (x1, x2, f, z, tall) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) if (!doorstep(x, f, z)) for (let q = f; q < f + tall && air(x, q, z); q++) put(x, q, z, "bookshelf"); };
  each((s, X, span) => {
    // Quadrangle side, ground floor: the 1844 Room and the Household Dining Room
    { const [x1, x2] = span(8, 26), m = Math.floor((x1 + x2) / 2), colour = s > 0 ? "blue" : "red"; carpet(x1 + 2, 219, x2 - 2, 222, 1, colour, "yellow"); table(m - 4, 221, m + 4, 221, 1, "spruce"); for (let x = m - 4; x <= m + 4; x += 2) { put(x, 1, 220, stair("spruce", "n")); if (!doorstep(x, 1, 222)) put(x, 1, 222, stair("spruce", "s")); } chandelier(m, 221, 6); for (const x of [x1, x2]) for (const z of [218, 223]) lamp(x, 1, z); }
    // Lobbies at the ends of the long galleries
    for (const f of [1, 8, 16]) { const [x1, x2] = span(44, 50); carpet(x1, 227, x2, 229, f, "red", "yellow"); for (const x of [x1, x2]) for (const z of [225, 231]) tub(x, f, z); put(X(47), f === 1 ? 6 : f === 8 ? 14 : 19, 228, HANG); }
    // Second floor, quadrangle side: sitting rooms and studies
    { const [x1, x2] = span(8, 26), m = Math.floor((x1 + x2) / 2), colour = s > 0 ? "cyan" : "orange"; carpet(m - 5, 219, m + 5, 222, 16, colour, "white"); for (let x = m - 4; x <= m + 4; x++) if (Math.abs(x - m) > 1) put(x, 16, 222, stair("cherry", "s")); table(m - 1, 220, m + 1, 220, 16, "cherry"); shelves(x1, x1 + 2, 16, 223, 3); shelves(x2 - 2, x2, 16, 223, 3); for (const x of [m - 5, m + 5]) { put(x, 19, 221, HANG); tub(x, 16, 223); } }
    { const [x1, x2] = span(28, 41), m = Math.floor((x1 + x2) / 2); carpet(m - 3, 219, m + 3, 222, 16, "green", "yellow"); desk(m - 1, 16, 220); shelves(m - 5, m - 1, 16, 223, 3); lamp(m + 5, 16, 223); put(m, 19, 221, HANG); }
    // Bedrooms: a night table either side of the bed, a writing desk and a wardrobe
    for (const [a, b] of [[13, 26], [28, 41]]) for (const z of [147, 236]) { const [x1, x2] = span(a, b), m = Math.floor((x1 + x2) / 2); lamp(m - 5, 16, z); lamp(m, 16, z); if (z === 147) { desk(x1 + 2, 16, 151); for (const q of [0, 1]) for (const f of [16, 17]) if (air(x2 - 1 + q, f, 153)) put(x2 - 1 + q, f, 153, "stripped_dark_oak_log|pillar_axis=y"); } else { desk(m + 1, 16, 233); tub(x1, 16, 233); } }
    // Corner stairs
    for (const f of [1, 8, 16]) for (const z of [153, 223]) tub(X(51), f, z);
  });
  // Second floor: the private library in the bow, and what the family's rooms in the east range lacked
  shelves(80, 88, 16, 233, 3); shelves(93, 101, 16, 233, 3); carpet(84, 235, 97, 242, 16, "red", "yellow"); for (const [x1, x2] of [[85, 88], [93, 96]]) { for (let x = x1; x <= x2; x++) put(x, 16, 241, stair("mangrove", "s")); table(x1 + 1, 238, x2 - 1, 238, 16); } for (const x of [84, 90, 97]) put(x, 19, 238, HANG); for (const x of [80, 101]) tub(x, 16, 239);
  for (const z of [162, 172, 182, 192, 202]) for (const f of [8, 16]) { lamp(136, f, z); desk(137, f, z + 7, "birch"); }
  for (const f of [8, 16]) { box(139, f, 213, 142, f, 216, "smooth_quartz"); box(140, f, 214, 141, f, 215, "water"); add(136, f, 216, "cauldron|cauldron_liquid=water,fill_level=6"); add(138, f, 211, "white_wool"); put(138, f === 8 ? 14 : 19, 213, HANG); }
  for (let z = 166; z <= 184; z += 6) add(142, 1, z, stair("smooth_quartz", "e")); for (let x = 58; x <= 124; x += 12) for (const z of [225, 231]) tub(x, 1, z); // loungers by the pool, plants in the hall

  for (const x of both(CX + 42.5)) for (const z of [228, 229]) if (air(x, 16, z)) put(x, 16, z, RAIL);

  /* ---- Quadrangle: the Grand Entrance's portico ---- */
  box(82, 1, 211, 99, 6, 216, "air"); box(82, 0, 211, 99, 0, 216, STONE); box(82, 7, 211, 99, 8, 216, BAND); for (const x of [82, 86, 95, 99]) for (const z of [211]) { box(x, 1, z, x, 6, z, PILASTER); box(x, 9, z, x, 9, z, GOLD); } for (let x = 82; x <= 99; x++) if (air(x, 9, 211)) put(x, 9, 211, "diorite_wall"); for (const x of [82, 99]) box(x, 9, 212, x, 9, 215, "diorite_wall"); put(90, 6, 213, HANG); put(91, 6, 213, HANG); box(89, 8, 216, 92, 8, 216, BAND);
  for (const x of [58, 123]) for (const z of [167, 188, 209]) { put(x, 1, z, STONE); box(x, 2, z, x, 4, z, "polished_blackstone_wall"); put(x, 5, z, STAND); }

  /* ---- Forecourt: railings, gates, sentry boxes, the flag. The guards are entities: ../pack/scripts/guards.js ---- */
  box(P.x1 - 4, 0, 111, P.x2 + 4, 0, P.z1 - 3, GRAVEL); box(83, 0, 111, 98, 0, P.z1 - 3, (x) => (across(x) === 7 ? "smooth_stone" : "brick_block")); box(P.x1 - 2, 0, P.z1 - 4, P.x2 + 2, 0, P.z1 - 1, "smooth_stone");
  const rail = (x, z, pier) => { put(x, 0, z, "smooth_stone"); put(x, 1, z, STONE); if (pier) { box(x, 2, z, x, 5, z, BAND); put(x, 6, z, STAND); } else { box(x, 2, z, x, 4, z, BARS); } };
  for (let x = P.x1 - 4; x <= P.x2 + 4; x++) { const a = across(x); rail(x, 110, a % 8 === 7 || a === 56); } for (let z = 111; z < P.z1; z++) for (const x of [P.x1 - 4, P.x2 + 4]) rail(x, z, z % 8 === 6);
  for (let z = 144; z <= 145; z++) for (const x of [P.x1 - 4, P.x1 - 3, P.x1 - 2, P.x2 + 2, P.x2 + 3, P.x2 + 4]) rail(x, 145, false);
  for (const [a1, a2, high] of [[0, 3, 7], [24, 26, 5]]) for (let x = 34; x <= 147; x++) { const a = across(x); if (a < a1 || a > a2) { if (a === a1 - 1 || a === a2 + 1) { box(x, 1, 110, x, high, 110, BAND); put(x, high + 1, 110, "chiseled_quartz_block|pillar_axis=y"); put(x, high + 2, 110, GOLD); } continue; } box(x, 1, 110, x, 6, 110, "air"); put(x, 0, 110, "smooth_stone"); put(x, high, 110, GOLD); put(x, high - 1, 110, BARS); if (a === a1 && !a1) { put(x, high + 1, 110, GOLD); put(x, high + 2, 110, "red_wool"); } } // gold-topped gates, standing open
  for (const a of [9, 21, 34]) for (const x of both(CX + a + 0.5)) { box(x - 1, 1, P.z1 - 5, x + 1, 4, P.z1 - 4, "blue_concrete"); box(x, 1, P.z1 - 5, x, 3, P.z1 - 5, "air"); put(x, 5, P.z1 - 4, slab("smooth_stone")); }
  for (const x of both(CX + 40.5)) for (const z of [119, 134]) { put(x, 1, z, STONE); box(x, 2, z, x, 5, z, "polished_blackstone_wall"); put(x, 6, z, STAND); }
  // The Union Flag over the centre
  box(90, 21, 153, 90, 46, 153, "iron_block"); put(90, 47, 153, GOLD);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 7; j++) { const u = i - 6, v = j - 3, diag = Math.abs(Math.abs(u) - Math.abs(v) * 2); put(91 + i, 39 + j, 153, u === 0 || v === 0 ? "red_wool" : Math.abs(u) === 1 || Math.abs(v) === 1 ? "white_wool" : diag === 0 ? "red_wool" : diag === 1 ? "white_wool" : "blue_wool"); }

  /* ---- Victoria Memorial ---- */
  const MX = M.x, MZ = M.z, disc = (r1, r2, f, b) => { for (let x = Math.ceil(MX - r2); x <= MX + r2; x++) for (let z = Math.ceil(MZ - r2); z <= MZ + r2; z++) { const r = Math.hypot(x - MX, z - MZ); if (r >= r1 && r <= r2) { const q = typeof b === "function" ? b(x, z, r) : b; if (q) put(x, f, z, q); } } };
  disc(0, M.r, 0, (x, z, r) => (r > 18.8 ? "smooth_stone" : "brick_block")); box(84, 0, 107, 97, 0, 110, "smooth_stone");
  for (let k = 0; k < 3; k++) disc(0, 11 - k, 1 + k, (x, z, r) => (r > 10 - k ? stair("smooth_quartz", Math.abs(x - MX) > Math.abs(z - MZ) ? (x > MX ? "w" : "e") : z > MZ ? "n" : "s") : STONE));
  disc(6.2, 7.6, 4, BAND); disc(4.2, 6.2, 3, "prismarine_bricks"); disc(4.2, 6.2, 4, "water"); disc(0, 4.2, 4, BAND); for (let f = 5; f <= 13; f++) disc(0, f < 7 ? 3.6 : 2.6, f, f === 7 || f === 13 ? BAND : STONE); for (let f = 14; f <= 19; f++) disc(0, 1.6, f, f === 19 ? BAND : PILASTER);
  box(89, 14, 84, 92, 14, 85, BAND); // Victoria sits facing the Mall
  box(89, 8, 84, 92, 8, 85, BAND); box(90, 9, 85, 91, 12, 85, "bone_block|pillar_axis=y"); box(90, 9, 84, 91, 10, 84, "calcite"); put(90, 13, 85, GOLD); put(91, 13, 85, GOLD); box(89, 9, 85, 89, 10, 85, BAND); box(92, 9, 85, 92, 10, 85, BAND); box(89, 5, 84, 92, 7, 85, STONE); box(89, 14, 84, 92, 14, 85, "air");
  for (const x of [90, 91]) { box(x, 20, 88, x, 23, 88, GOLD); } for (const x of [88, 89, 92, 93]) { put(x, 22, 88, GOLD); put(x, 23, 88, GOLD); } for (const x of [87, 94]) { put(x, 23, 88, GOLD); put(x, 24, 88, GOLD); } put(91, 24, 88, GOLD); put(91, 25, 88, GOLD); // Winged Victory
  for (const [x, z] of [[82, 80], [98, 80], [82, 95], [98, 95]]) { box(x, 1, z, x + 1, 4, z + 1, STONE); box(x, 5, z, x + 1, 5, z + 1, "waxed_copper"); put(x, 6, z, "waxed_copper"); put(x + 1, 6, z, "waxed_copper"); put(x, 7, z, "waxed_copper"); } // bronze lions and figures
  for (let k = 0; k < 12; k++) { const t = (k / 12) * 2 * Math.PI + 0.26, x = Math.round(MX + Math.cos(t) * 18), z = Math.round(MZ + Math.sin(t) * 18); put(x, 1, z, STONE); box(x, 2, z, x, 3, z, "polished_blackstone_wall"); put(x, 4, z, STAND); }

  /* ---- Gardens ---- */
  const FLOWERS = ["poppy", "red_tulip", "orange_tulip", "allium", "cornflower", "oxeye_daisy"], bedOf = (x1, z1, x2, z2, kinds) => box(x1, 1, z1, x2, 1, z2, (x, f, z) => (get(x, 0, z) === "grass_block" && air(x, 1, z) ? (x === x1 || x === x2 || z === z1 || z === z2 ? "azalea" : kinds[(x + z) % kinds.length]) : undefined));
  for (const s of [0, 1]) for (const [x1, x2] of [[36, 48], [51, 63]]) for (const [z1, z2] of [[98, 101], [104, 107]]) bedOf(s ? 181 - x2 : x1, z1, s ? 181 - x1 : x2, z2, ["poppy", "red_tulip"]);
  const tree = (x, z, h = 5) => { if (get(x, 0, z) !== "grass_block") return; for (let f = h - 1; f <= h + 2; f++) { const r = f > h ? 1.5 : 2.6; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (Math.hypot(a, b) <= r && air(x + a, f, z + b)) put(x + a, f, z + b, LEAVES); } box(x, 1, z, x, h, z, "oak_log|pillar_axis=y"); };
  for (let x = 36; x <= 64; x += 7) for (const q of both(x)) for (const z of [73, 82, 91]) tree(q, z, 5 + Math.floor(hash(q, z, 2) * 3));
  // Terrace and steps at the back, then lawn down to the lake
  box(P.x1, 0, P.z2 + 1, P.x2, 0, P.z2 + 10, (x, f, z) => (get(x, 0, z) === "grass_block" ? ((x + z) % 2 ? "polished_diorite" : "smooth_stone") : undefined)); for (let x = P.x1; x <= P.x2; x++) if (across(x) > 5 && air(x, 1, P.z2 + 10)) { put(x, 1, P.z2 + 10, across(x) % 8 === 7 ? BAND : "diorite_wall"); if (across(x) % 16 === 7) put(x, 2, P.z2 + 10, STAND); }
  for (let x = 41; x <= 66; x += 9) for (const q of [x, 181 - x - 4]) box(q, 1, 246, q + 4, 1, 247, (a, f, z) => (air(a, 1, z) ? (z === 246 ? "azalea" : "flowering_azalea") : undefined));
  for (let z = 252; z <= S.z2; z++) for (let x = S.x1; x <= S.x2; x++) if (get(x, 0, z) === "grass_block" && air(x, 1, z) && hash(x, z, 9) < 0.07) put(x, 1, z, FLOWERS[Math.floor(hash(z, x, 4) * FLOWERS.length)]);
  for (const z of [118, 128, 138, 152, 164, 176, 188, 200, 212, 224, 236]) for (const x of [32, 149]) tree(x, z, 5 + Math.floor(hash(x, z, 3) * 3));

  // Plants need soil, also in the flower pots of a drawing room
  for (let i = W * D; i < grid.length; i++) if (/poppy|tulip|allium|cornflower|daisy|azalea/.test(names[grid[i]])) { const x = X0 + (i % W), z = Z0 + (Math.floor(i / W) % D), f = Math.floor(i / W / D) + LOW; if (!/grass_block|dirt/.test(get(x, f - 1, z))) put(x, f - 1, z, "moss_block"); }

  // Light that cannot be seen keeps every room bright
  for (const { f, top } of FLOORS) for (let x = P.x1 + 4; x < P.x2; x += 7) for (let z = P.z1 + 4; z < P.z2; z += 6) if (solid(x, z) && air(x, top - 1, z)) put(x, top - 1, z, "light_block_12");
  const box3 = gridBoxes(grid, names, [W, H, D], [X0, G + LOW, Z0]);
  const cells = { get: (key) => { const [x, y, z] = key.split(",").map(Number); return get(x, y - G, z) || undefined; } };
  return { name: "Buckingham Palace", view: [90.5, G + 1, 113.5], look: [90.5, G + 12, 146], cells, grid, names, size: [W, H, D], from: [X0, G + LOW, Z0], pictures, doorways, hearths, ...box3 };
}
