// Big Ben and the Palace of Westminster by a stretch of the Thames. The clock tower is a quarter taller than life; the palace is
// shorter than the real one but has its rooms in their true order: Westminster Hall, St Stephen's Hall, the Central Lobby with the Commons
// to the north and the Lords to the south, the library by the river, and the Victoria Tower. h counts from the ground people walk on.
import { site, survey } from "./grid.mjs";
import { GROUND, TOWER, DIAL, FACE, HAND, HUB, SIDES, CELLS, cellAt, clock, hands } from "../pack/scripts/bigben.js";
export { GROUND, TOWER };
export const SITE = { x1: -332, z1: 598, x2: -212, z2: 750 }, LEVEL = [-322, 606, -222, 740], LOW = -14, HIGH = 131, WATER = -2;
export const HALL = [-312, 642, -294, 684], RIVER = [-265, 636, -253, 728], SPINE = [-280, 636, -266, 717], VICTORIA = { x: -284, z: 726 }, LOBBY = { x: -273, z: 682 }, BANK = [-246, -229]; // BANK: the river between them
export const BELFRY = 79, ROOM = 59; // the floors with the bells and behind the dials
const G = GROUND, STONE = "smooth_sandstone", PANEL = "cut_sandstone", BAND = "chiseled_sandstone", ROUGH = "sandstone", TIP = "sandstone_wall", ROOF = "deepslate_tiles", GOLD = "gold_block", LAMP = "sea_lantern", PANE = "gray_stained_glass", BARS = "iron_bars", FLAG = "polished_andesite", TILE = ["polished_diorite", "polished_andesite"];
const STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", OAK = "dark_oak_planks", LOG = (a) => `stripped_dark_oak_log|pillar_axis=${a}`, CHAIN = "iron_chain|pillar_axis=y", RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (id, d) => `${id}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`; // d: which way it climbs
const mod = (a, n) => ((a % n) + n) % n;

/* ---- The clock tower. r counts square rings from its middle ---- */
const TURN = 44, IN = 6; // the stair winds along the inner wall, half a block up for every block, one turn in 44
// How high the stair is at a cell of the two rings by the wall, for the turn that passes h
export function stairAt(u, w, h) {
  const r = Math.max(Math.abs(u), Math.abs(w)); if (r < 5 || r > IN) return undefined; const k = 5.5 / r, a = u * k, b = w * k; // 0 is the south-west corner, then east along the south side
  const s = b >= 5.5 ? a + 5.5 : a >= 5.5 ? 11 + 5.5 - b : b <= -5.5 ? 22 + 5.5 - a : 33 + b + 5.5;
  for (let n = 0; n < 5; n++) { const y = Math.round(((s / TURN + n) * 22 - 1) * 2) / 2; if (y > BELFRY) return undefined; if (y > 0 && h >= Math.floor(y) && h <= y + 4) return y; } return undefined;
}
function tower(put) {
  const P = (u, h, w, b) => put(TOWER.x + u, h, TOWER.z + w, b);
  for (let h = -3; h <= 90; h++) for (let w = -10; w <= 10; w++) for (let u = -10; u <= 10; u++) {
    const r = Math.max(Math.abs(u), Math.abs(w)), a = r === Math.abs(w) ? u : w, d = Math.abs(a), corner = d >= r - 1; let b; // d: how far along the face from its middle
    if (h <= 0) b = r <= 9 ? (h === 0 && r <= 6 ? TILE[mod(u + w, 2)] : ROUGH) : undefined;
    else if (h <= 58) { // the shaft: corners, and tall panels with slits of windows between bands
      const band = h % 11 === 0 || h === 58, plinth = h <= 3;
      if (r === 9) b = plinth && h < 3 ? ROUGH : h === 3 && corner ? BAND : undefined; else if (r === 8) b = d >= 6 ? STONE : band ? BAND : h % 11 === 10 || h % 11 === 1 || d % 2 === 0 ? STONE : undefined;
      else if (r === 7) b = d % 2 && d < 6 && h % 11 > 3 && h % 11 < 9 && h > 11 ? PANE : PANEL;
    } else if (h <= 78) { // the stage with the dials stands out
      const v = h - DIAL.h; if (r === 10) b = h === 59 || h === 78 ? BAND : d >= 9 ? STONE : undefined;
      else if (r === 9) { const q = Math.hypot(a, v); b = d >= 8 ? STONE : h <= 60 || h >= 77 ? (d % 2 ? GOLD : STONE) : q <= DIAL.r - 0.7 ? FACE : q <= DIAL.r + 0.45 ? "white_concrete" : q <= DIAL.r + 1.4 ? "black_concrete" : (d + h) % 2 ? GOLD : BAND; }
      else if (r === 8) b = Math.hypot(a, v) <= DIAL.r ? LAMP : PANEL; // the lamps that light the dials
      else if (r === 7) b = PANEL;
    } else if (h <= BELFRY + 11) { // the belfry: open arches
      const f = h - BELFRY; if (f === 0) b = r <= 10 ? (r <= IN ? TILE[mod(u + w, 2)] : STONE) : undefined; else if (f >= 10) b = r <= (f === 10 ? 9 : 10) ? (r <= 6 ? OAK : f === 11 ? BAND : STONE) : undefined;
      else if (r === 8 || r === 7) { const bay = mod(d, 4), pier = d >= 6 || bay === 2; b = pier || (f >= 8) || (f === 7 && bay !== 0) ? (r === 8 ? STONE : PANEL) : f === 1 ? BARS : undefined; if (f === 9 && r === 8) b = d % 2 ? GOLD : STONE; }
    }
    if (r <= IN && h > 0 && h < BELFRY) b = "air";
    if (b === undefined && r <= 10 && h > 0) b = "air"; if (b) P(u, h, w, b);
  }
  // Behind the dials is a room; the stair goes through it, and up the middle hang the weights
  for (let h = 1; h < BELFRY; h++) for (let w = -4; w <= 4; w++) for (let u = -4; u <= 4; u++) { const r = Math.max(Math.abs(u), Math.abs(w)); if (r === 4) P(u, h, w, Math.min(Math.abs(u), Math.abs(w)) === 0 && h % 5 !== 0 && h > 5 ? BARS : h % 11 === 0 ? BAND : PANEL); }
  for (let h = 12; h < BELFRY; h++) P(0, h, 0, CHAIN); for (let h = 10; h <= 12; h++) for (let w = -1; w <= 1; w++) for (let u = -1; u <= 1; u++) if (h !== 12 || (!u && !w)) P(u, h, w, "iron_block"); for (let h = 8; h < BELFRY - 1; h += 9) for (const [i, j] of [[3, 3], [-3, -3], [3, -3], [-3, 3]]) P(i, h, j, LAMP);
  for (let w = -IN; w <= IN; w++) for (let u = -IN; u <= IN; u++) { if (Math.max(Math.abs(u), Math.abs(w)) < 5) continue;
    for (let h = 1; h <= BELFRY + 3; h++) { const s = stairAt(u, w, h); if (s === undefined) continue; if (h <= Math.floor(s)) { if (h !== BELFRY || s === BELFRY) P(u, h, w, h < BELFRY ? "smooth_stone" : TILE[mod(u + w, 2)]); } else if (h === Math.floor(s) + 1 && s % 1) P(u, h, w, "smooth_stone_slab|minecraft:vertical_half=bottom"); else P(u, h, w, "air"); } }
  for (let h = 5; h < BELFRY - 3; h += 5) for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) P(i, h, j, LAMP);
  // The doors: from the street in the west, and from the palace in the south
  for (let h = 1; h <= 4; h++) for (let k = -1; k <= 1; k++) { if (h === 4 && k) continue; for (let r = 7; r <= 10; r++) { P(-r, h, k, "air"); P(k, h, r, "air"); } } for (let k = -1; k <= 1; k++) for (let h = 1; h <= 3; h++) { P(-4, h, k, "air"); P(k, h, 4, "air"); }
  // The hands stand at ten past ten until the script moves them
  const on = hands(clock(4200)); for (let s = 0; s < SIDES.length; s++) { for (const [u, v] of CELLS) { const q = cellAt(s, u, v); put(q.x, q.y - G, q.z, !u && !v ? HUB : on.has(`${u},${v}`) ? HAND : FACE); } for (let k = 0; k < 12; k++) { const t = (k / 12) * 2 * Math.PI, q = cellAt(s, Math.round(Math.sin(t) * 6), Math.round(Math.cos(t) * 6)); put(q.x, q.y - G, q.z, HAND); } }
  // The great bell and the four that chime the quarters
  { const B = BELFRY; for (let k = 0; k <= 5; k++) { const q = [2.6, 2.2, 2.2, 1.9, 1.6, 0.8][k]; for (let w = -3; w <= 3; w++) for (let u = -3; u <= 3; u++) if (Math.hypot(u, w) <= q) P(u, B + 3 + k, w, k < 3 && Math.hypot(u, w) < q - 1 ? "air" : k === 0 ? "waxed_cut_copper" : "waxed_copper"); } P(0, B + 3, 0, "iron_block"); P(0, B + 4, 0, "iron_block"); P(0, B + 5, 0, "iron_block"); P(0, B + 9, 0, LOG("y")); for (const [i, j] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) { P(i, B + 9, j, "bell|attachment=hanging,direction=0,toggle_bit=false"); P(i, B, j, LAMP); } }
  // The roof: iron with gold, the lantern, and the spire
  const cap = (h, r, f) => { for (let w = -r; w <= r; w++) for (let u = -r; u <= r; u++) { const b = f(u, w, Math.max(Math.abs(u), Math.abs(w)), Math.min(Math.abs(u), Math.abs(w))); if (b) P(u, h, w, b); } };
  for (let k = 0; k <= 13; k++) { const r = Math.round(9 - 5.2 * (k / 13) ** 0.8); cap(91 + k, r, (u, w, q, e) => (q < r - 1 ? ROOF : k === 0 ? (e % 2 ? GOLD : BAND) : e === q ? GOLD : (k === 3 || k === 4) && e === (k === 3 ? 4 : 4) && r > 5 ? GOLD : (k === 6 || k === 7) && e === 2 ? GOLD : ROOF)); }
  for (let k = 0; k <= 5; k++) cap(105 + k, k === 0 || k === 5 ? 5 : 4, (u, w, q, e) => (k === 0 || k === 5 ? (q === 5 ? (e % 2 ? GOLD : BAND) : STONE) : q === 4 ? (e === 4 || e === 0 || e === 2 ? GOLD : "air") : q <= 2 ? LAMP : "air")); // the lamp up here is lit while Parliament sits
  for (let k = 0; k <= 13; k++) { const r = Math.round(4 * (1 - k / 13) ** 1.25); cap(111 + k, r, (u, w, q, e) => (r > 1 && e === q ? GOLD : r === 0 ? GOLD : ROOF)); }
  for (let h = 125; h <= 128; h++) P(0, h, 0, h === 126 ? GOLD : BARS);
  for (const [i, j] of [[9, 9], [9, -9], [-9, 9], [-9, -9]]) for (let k = 0; k <= 9; k++) { if (k < 5) { for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) P(i + (i > 0 ? a : -a), 91 + k, j + (j > 0 ? b : -b), k === 4 ? BAND : STONE); } else P(i + (i > 0 ? 0 : 0), 91 + k, j, k < 8 ? STONE : k === 8 ? GOLD : TIP); }
}

/* ---- The palace: long blocks with bays of tall windows, buttresses, pinnacles and steep roofs ---- */
// [x1, z1, x2, z2] of the walls. top: where they end; ceil: the ceiling of the rooms, solid above it
function range(put, [x1, z1, x2, z2], { top, ceil, floor = (x, z) => TILE[mod(x + z, 2)], roof = true, steep = 1 }) {
  const long = z2 - z1 > x2 - x1, mid = long ? (x1 + x2) / 2 : (z1 + z2) / 2, half = (long ? x2 - x1 : z2 - z1) / 2;
  for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) {
    const ex = x === x1 || x === x2, ez = z === z1 || z === z2, wall = ex || ez, bay = mod(ex ? z - z1 : x - x1, 4), rib = bay === 0 || (ex && ez); put(x, 0, z, wall ? ROUGH : floor(x, z));
    for (let h = 1; h <= top; h++) { const low = h >= 4 && h <= 7, high = h >= 11 && h <= top - 3; put(x, h, z, !wall ? (h < ceil ? "air" : h === ceil ? OAK : ROUGH) : h === top || h === 9 ? BAND : rib ? STONE : low || high ? (bay === 2 && h !== 7 && h !== top - 3 ? "light_gray_stained_glass" : bay === 2 ? STONE : PANE) : PANEL); }
    if (wall) { put(x, top + 1, z, STONE); if (rib) { put(x, top + 2, z, STONE); put(x, top + 3, z, STONE); put(x, top + 4, z, TIP); } else if (bay === 2) put(x, top + 2, z, TIP); }
    else if (roof) { const d = Math.abs((long ? x : z) - mid), e = Math.min(long ? z - z1 : x - x1, long ? z2 - z : x2 - x), up = Math.min(Math.floor((half - d) * steep), e + 2 + Math.floor(half)); for (let k = 1; k <= up; k++) put(x, top + k, z, ROOF); if (d < 0.6 && mod(long ? z : x, 3) === 0 && up > 1) put(x, top + up + 1, z, BARS); } // iron cresting along the ridge
  }
}
// A turret of eight sides with a pointed cap
function turret(put, X, Z, r, from, top, cap) {
  for (let w = -r; w <= r; w++) for (let u = -r; u <= r; u++) { const q = Math.max(Math.abs(u), Math.abs(w), (Math.abs(u) + Math.abs(w)) * 0.72); if (q > r + 0.2) continue; for (let h = from; h <= top; h++) put(X + u, h, Z + w, h === top || h % 9 === 0 ? BAND : (u + w) % 2 && q > r - 0.8 && h % 9 > 3 && h % 9 < 8 ? PANEL : STONE); for (let k = 1; k <= cap; k++) if (q <= r * (1 - k / cap) + 0.2) put(X + u, top + k, Z + w, k > cap - 2 ? GOLD : ROOF); }
  put(X, top + cap + 1, Z, TIP);
}

function westminsterHall(put) {
  const [x1, z1, x2, z2] = HALL, X = (x1 + x2) / 2, T = 12, W = (x2 - x1) / 2; // built for a king's banquets in 1097; its oak roof has no pillars under it
  for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const d = Math.abs(x - X), ends = z === z1 || z === z2, side = d === W, ridge = T + Math.floor((W + 1 - d) * 1.35), bay = mod(z - z1, 6), rib = bay === 0; put(x, 0, z, side || ends ? ROUGH : FLAG);
    for (let h = 1; h <= ridge; h++) { let b = "air"; if (side) b = rib ? STONE : h >= 5 && h <= 9 && (bay === 2 || bay === 3 || bay === 4) ? (bay === 3 && h < 9 ? PANE : PANEL) : h === T ? BAND : STONE; else if (h >= ridge - 1) b = h === ridge || !ends ? ROOF : STONE; else if (ends) b = h >= 6 && h <= 17 && d <= 5 && h <= 18 - d ? (d % 3 === 2 || h % 5 === 0 ? STONE : z === z1 ? "light_gray_stained_glass" : "yellow_stained_glass") : h === T ? BAND : STONE;
      else if (rib && h > 7) { const y = h - T; if (d >= 5 && y === 0) b = LOG("x"); else if (d === 5 && y > 0) b = LOG("y"); else if (h >= ridge - 2) b = OAK; else if (y === 8 && d <= 4) b = LOG("x"); else if (y > 0 && y < 8 && Math.abs(Math.hypot(d, y - 1) - 6) < 0.5) b = OAK; else if (y < 0 && d >= W - 1 + (y < -2 ? 1 : 0)) b = OAK; }
      put(x, h, z, b); } }
  for (let z = z1; z <= z2; z += 6) for (const s of [-1, 1]) { if (z === z1 || z === z2) continue; const x = X + s * (W + 1); if (s > 0) continue; for (let h = 1; h <= 9; h++) put(x, h, z, h === 9 ? TIP : STONE); put(x - 1, 0, z, ROUGH); for (let h = 1; h <= 5; h++) put(x - 1, h, z, h === 5 ? TIP : STONE); } // buttresses to the street
  for (const x of [x1, x2]) turret(put, x, z1, 2, 1, 22, 7);
  for (let h = 1; h <= 5; h++) for (let k = -2; k <= 2; k++) if (h + Math.abs(k) <= 6) put(X + k, h, z1, "air"); // the great north door
  for (let z = z1 + 3; z < z2; z += 6) { for (const x of [x1 + 2, x2 - 2]) put(x, 0, z, LAMP); put(X, 0, z, LAMP); }
  for (let z = z1 + 6; z < z2 - 2; z += 6) for (const s of [-1, 1]) { put(X + s * 5, T - 1, z, HANG); put(X + s * 8, 1, z, STAND); }
  for (let x = x1 + 1; x < x2; x++) for (let z = z2 - 7; z < z2; z++) { put(x, 1, z, z === z2 - 7 ? stair("stone_brick", "s") : FLAG); } for (let z = z2 - 6; z < z2; z += 3) put(X, 1, z, LAMP); // steps at the south end
}
const BENCH = "waxed_weathered_cut_copper", RED = "mangrove";
function rooms(put) {
  range(put, [-293, 676, -281, 688], { top: 14, ceil: 11 }); range(put, [-293, 688, -281, 717], { top: 16, ceil: 9 }); range(put, SPINE, { top: 18, ceil: 14, steep: 1.2 }); range(put, RIVER, { top: 18, ceil: 9, steep: 1.2 }); range(put, [-268, 633, -256, 636], { top: 9, ceil: 6, roof: false });
  const clear = (x1, h1, z1, x2, h2, z2) => { for (let h = h1; h <= h2; h++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, h, z, "air"); };
  const [sx1, , sx2] = SPINE, X = (sx1 + sx2) / 2; for (const z of [645, 674, 690]) for (let h = 1; h < 14; h++) for (let x = sx1 + 1; x < sx2; x++) put(x, h, z, h === 9 ? BAND : h < 6 ? OAK : PANEL);
  for (const z of [636, 645, 674, 690]) clear(X - 1, 1, z, X + 1, 3, z); // from room to room down the middle
  // A debating chamber from z1 to z2: benches face each other across the floor, the higher row behind
  const chamber = (z1, z2, wood, cloth, carpet) => { for (let z = z1; z <= z2; z++) for (let x = sx1 + 1; x < sx2; x++) { const d = Math.abs(x - X), s = Math.sign(x - X); if (d <= 2) put(x, 0, z, carpet); if (d === 6) for (let h = 1; h <= 4; h++) put(x, h, z, h === 4 ? LOG("z") : OAK);
      if (z >= z1 + 5 && z <= z2 - 3 && d >= 3 && d <= 5) { put(x, 1, z, d === 3 ? stair(wood, s > 0 ? "e" : "w") : d === 4 ? cloth : OAK); if (d === 5) put(x, 2, z, stair(wood, s > 0 ? "e" : "w")); } }
    for (let z = z1 + 3; z <= z2; z += 6) for (const s of [-3, 3]) { put(X + s, 13, z, CHAIN); put(X + s, 12, z, HANG); } for (let z = z1 + 2; z <= z2; z += 5) put(X, 0, z, LAMP); };
  chamber(646, 673, BENCH, "green_wool", "green_wool"); chamber(691, 716, RED, "red_wool", "red_wool");
  { const z = 649; for (let k = -1; k <= 1; k++) { put(X + k, 1, z, OAK); for (let h = 2; h <= 5; h++) put(X + k, h, z - 1, h === 5 ? LOG("x") : k ? OAK : "green_wool"); put(X + k, 1, z - 1, OAK); put(X + k, 5, z, OAK); } put(X, 2, z, stair(BENCH, "n")); for (const k of [-1, 1]) put(X + k, 2, z, TIP.replace("sandstone_wall", "dark_oak_fence")); // the Speaker's chair
    for (let w = 653; w <= 656; w++) for (let k = -1; k <= 1; k++) put(X + k, 1, w, OAK); put(X, 2, 656, GOLD); put(X - 1, 2, 653, "bookshelf"); put(X + 1, 2, 653, STAND); } // the table of the House, with the mace
  { for (let k = -3; k <= 3; k++) for (let h = 1; h <= 8; h++) { put(X + k, h, 716, h === 8 ? (Math.abs(k) % 2 ? GOLD : STONE) : Math.abs(k) === 3 || h === 7 ? GOLD : "red_wool"); } for (let k = -2; k <= 2; k++) for (const w of [714, 715]) put(X + k, 1, w, "red_wool"); for (let k = -2; k <= 2; k++) put(X + k, 1, 713, stair(RED, "s")); put(X, 2, 715, stair(RED, "s")); for (const k of [-1, 1]) put(X + k, 2, 715, GOLD); for (const k of [-2, 2]) put(X + k, 2, 714, STAND); // the throne
    for (let k = -1; k <= 1; k++) for (const w of [706, 707]) put(X + k, 1, w, "red_wool"); } // the woolsack
  // The Central Lobby, halfway between the two
  for (let z = 675; z <= 689; z++) for (let x = sx1 + 1; x < sx2; x++) { const r = Math.hypot(x - X, z - LOBBY.z); put(x, 0, z, r < 1.2 ? GOLD : r < 2.6 ? "blue_terracotta" : r < 3.6 ? "polished_diorite" : r < 4.6 ? "brown_terracotta" : r < 5.6 ? "polished_diorite" : (x + z) % 2 ? "yellow_terracotta" : "polished_andesite"); }
  for (const [i, j] of [[-6, -7], [6, -7], [-6, 7], [6, 7]]) for (let h = 1; h < 14; h++) put(X + i, h, LOBBY.z + j, h % 5 === 0 ? BAND : STONE); for (const [i, j] of [[-6, 0], [6, 0]]) for (let k = 4; k <= 6; k++) for (const s of [-1, 1]) put(X + i, 0, LOBBY.z + s * k, LAMP);
  for (let h = 9; h < 14; h++) put(X, h, LOBBY.z, CHAIN); for (let w = -1; w <= 1; w++) for (let u = -1; u <= 1; u++) put(X + u, 8, LOBBY.z + w, GOLD); for (const [i, j] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) put(X + i, 7, LOBBY.z + j, HANG);
  turret(put, X, LOBBY.z, 6, 19, 36, 24); for (const [i, j] of [[6, 6], [6, -6], [-6, 6], [-6, -6]]) turret(put, X + i, LOBBY.z + j, 1, 19, 30, 5);
  // The doors between the parts, and out to the terrace, the yard and the garden
  clear(-280, 1, 681, -281 + 1, 4, 683); clear(-281, 1, 681, -281, 4, 683); clear(-266, 1, 681, -265, 3, 683); clear(-253, 1, 681, -253, 3, 683); clear(-263, 1, 633, -261, 3, 636); clear(-280, 1, 639, -280, 3, 641); clear(-266, 1, 640, -265, 3, 642); clear(-288, 1, 688, -286, 3, 688); clear(-288, 1, 676, -286, 3, 676);
  clear(-294, 2, 681, -293, 5, 683); for (let z = 681; z <= 683; z++) { put(-294, 1, z, FLAG); put(-293, 1, z, FLAG); put(-292, 1, z, stair("stone_brick", "w")); }
  // St Stephen's Hall, the Royal Gallery, and the library by the river with the dining room behind it
  for (let x = -290; x <= -283; x += 4) { put(x, 0, 682, LAMP); put(x, 10, 682, HANG); } for (const z of [677, 687]) for (const x of [-291, -283]) { put(x, 1, z, STONE); put(x, 2, z, "chiseled_quartz_block|pillar_axis=y"); put(x, 3, z, "quartz_bricks"); }
  for (let z = 690; z <= 715; z++) { put(-287, 1, z, "red_carpet"); if (z % 5 === 0) { put(-290, 0, z, LAMP); put(-284, 0, z, LAMP); for (const x of [-292, -282]) for (let h = 2; h <= 6; h++) put(x, h, z + 1, h === 2 || h === 6 ? GOLD : "blue_terracotta"); } }
  for (let z = 638; z <= 726; z++) { const lib = z > 646 && z < 678, dine = z > 688 && z < 726; if (z % 5 === 0) { put(-259, 0, z, LAMP); put(-259, 8, z, HANG); }
    if (lib) { for (const x of [-264, -254]) if (z % 5 !== 2) { for (let h = 1; h <= 6; h++) put(x, h, z, h === 6 ? LOG("z") : "bookshelf"); } for (let x = -263; x <= -255; x++) put(x, 0, z, z % 5 === 0 && x === -259 ? LAMP : OAK); if (z % 5 === 3) { put(-261, 1, z, OAK); put(-257, 1, z, OAK); put(-257, 2, z, STAND); } else if (z % 5 === 4) for (const x of [-261, -257]) put(x, 1, z, stair("spruce", "s")); }
    if (dine) { for (let x = -264; x <= -254; x++) if (x !== -259 || z % 5) put(x, 0, z, "red_terracotta"); if (z % 6 === 2) for (const x of [-262, -256]) { put(x, 1, z, "smooth_quartz"); put(x, 2, z, "white_candle|candles=2,lit=true"); put(x - 1, 1, z, stair("spruce", "w")); put(x + 1, 1, z, stair("spruce", "e")); } } }
  for (const z of [646, 678, 688]) { for (let x = -264; x <= -254; x++) for (let h = 1; h <= 8; h++) if (Math.abs(x + 259) > 1 || h > 3) put(x, h, z, h < 5 ? OAK : PANEL); }
  put(-273, 0, 641, LAMP); put(-262, 0, 635, LAMP); for (const z of [728, 636]) for (const x of [-265, -253]) if (z === 728 || x === -253) turret(put, x, z, 2, 1, 26, 9);
}
// The Victoria Tower: the king's own door below, his papers above, and the flag
function victoria(put) {
  const { x: X, z: Z } = VICTORIA, P = (u, h, w, b) => put(X + u, h, Z + w, b), T = 70;
  for (let w = -9; w <= 9; w++) for (let u = -9; u <= 9; u++) { const r = Math.max(Math.abs(u), Math.abs(w)), a = r === Math.abs(w) ? u : w, d = Math.abs(a); P(u, 0, w, r > 7 ? ROUGH : TILE[mod(X + u + Z + w, 2)]);
    for (let h = 1; h <= T; h++) { const v = mod(h, 18), win = h > 18 && v >= 4 && v <= 14 && (d === 1 || d === 2 || d === 4 || d === 5); P(u, h, w, r <= 7 && h <= 13 ? "air" : r < 8 ? ROUGH : r === 9 ? (win ? "air" : v === 0 || v === 17 ? BAND : d % 3 === 0 ? STONE : PANEL) : win ? (v === 9 ? STONE : PANE) : PANEL); }
    if (r === 9) { P(u, T + 1, w, STONE); if (d % 2 === 0) P(u, T + 2, w, TIP); } }
  for (let h = 1; h <= 11; h++) for (let k = -4; k <= 4; k++) if (h + Math.max(0, Math.abs(k) - 1) * 1.4 <= 11) { P(-9, h, k, "air"); P(-8, h, k, "air"); } // the arch to the street
  for (let h = 1; h <= 3; h++) for (let k = -4; k <= -2; k++) { P(k, h, -9, "air"); P(k, h, -8, "air"); }
  for (const [i, j] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) turret(put, X + i, Z + j, 2, 1, T + 7, 9); for (const [i, j] of [[-4, -4], [4, -4], [-4, 1], [4, 4]]) P(i, 0, j, LAMP); P(0, 13, 0, CHAIN); P(0, 12, 0, CHAIN); P(0, 11, 0, HANG);
  for (let h = T + 1; h <= T + 22; h++) P(0, h, 0, BARS); for (let i = 1; i <= 11; i++) for (let j = 0; j < 7; j++) { const c = Math.abs(i - 6), e = Math.abs(j - 3), slope = Math.abs(c / 5 - e / 3); P(i, T + 21 - j, 0, c === 0 || e === 0 ? "red_wool" : c === 1 || e === 1 ? "white_wool" : slope < 0.14 ? "red_wool" : slope < 0.36 ? "white_wool" : "blue_wool"); }
}

/* ---- Outside: the street with a bus, the bridge, the river, the yard ---- */
function outside(put) {
  const [B1, B2] = BANK, box = (x1, h1, z1, x2, h2, z2, b) => { for (let h = h1; h <= h2; h++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, h, z, b); };
  box(B1 - 1, -7, 606, B2 + 1, -1, 740, "stone_bricks"); box(B1, -6, 607, B2, -6, 739, "gravel"); box(B1, -5, 607, B2, WATER, 739, "water"); box(B1, WATER + 1, 607, B2, 0, 739, "air");
  // The terrace by the river, and the path on the far bank
  for (let z = 616; z <= 740; z++) { for (let x = -252; x <= B1 - 1; x++) put(x, 0, z, x === B1 - 1 ? ROUGH : FLAG); put(B1 - 1, 1, z, mod(z, 6) === 0 ? STONE : TIP); if (mod(z, 6) === 0) put(B1 - 1, 2, z, STAND); for (let x = B2 + 1; x <= -222; x++) put(x, 0, z, FLAG); put(B2 + 1, 1, z, TIP); if (mod(z, 12) === 0) put(B2 + 1, 2, z, STAND); }
  for (let z = 640; z <= 725; z += 7) if (Math.abs(z - 682) > 3) { put(-250, 1, z, "spruce_fence"); put(-250, 2, z, "green_carpet"); put(-251, 1, z, stair("spruce", "w")); put(-249, 1, z, stair("spruce", "e")); }
  // Westminster Bridge and its street: green, like the benches of the Commons
  for (let x = -322; x <= -222; x++) for (let z = 607; z <= 615; z++) { const kerb = z === 607 || z === 608 || z === 614 || z === 615, over = x >= B1 && x <= B2; put(x, 0, z, kerb ? FLAG : z === 611 && mod(x, 4) < 2 ? "white_concrete" : "gray_concrete");
    if (over) { const a = mod(x - B1, 9), arch = [-3, -2, -1, -1, -1, -1, -1, -2, -3][a]; for (let h = a === 0 || x === B2 ? -5 : arch; h <= -1; h++) put(x, h, z, a === 0 || x === B2 ? "stone_bricks" : "green_terracotta"); }
    if (x >= B1 - 1 && x <= B2 + 1 && (z === 607 || z === 615)) { put(x, 1, z, mod(x - B1, 6) === 0 ? "green_concrete" : "dark_oak_fence"); if (mod(x - B1, 6) === 0) put(x, 2, z, STAND); } }
  for (let x = -318; x < B1 - 6; x += 9) { put(x, 1, 607, "cobblestone_wall"); put(x, 2, 607, "cobblestone_wall"); put(x, 3, 607, STAND); }
  { const x1 = -300, x2 = -289; for (let x = x1; x <= x2; x++) for (let z = 612; z <= 614; z++) for (let h = 1; h <= 7; h++) { const side = z !== 613, end = x === x1 || x === x2, glass = (h === 3 || h === 6) && (end ? true : side && mod(x - x1, 4) !== 0); put(x, h, z, h === 1 ? (side && (x === x1 + 2 || x === x2 - 2) ? "black_concrete" : "gray_concrete") : h === 7 ? "red_concrete" : glass ? "black_stained_glass" : side || end ? (h === 4 && end ? "black_concrete" : "red_concrete") : "red_wool"); } } // a bus for the bridge
  for (const x of [-278, -275]) { for (let h = 1; h <= 4; h++) put(x, h, 616, h === 4 ? "red_concrete" : h === 1 ? "red_concrete" : "red_stained_glass"); } // telephone boxes
  // New Palace Yard, the garden in the court, and the walk along the hall
  for (let z = 616; z <= 641; z++) for (let x = -314; x <= -272; x++) put(x, 0, z, Math.abs(x + 303) <= 2 || Math.abs(z - 624) <= 2 || x > -276 ? FLAG : mod(x, 9) === 0 || mod(z, 9) === 0 ? "smooth_stone" : "grass_block"); for (const [x, z] of [[-308, 619], [-298, 619], [-308, 630], [-298, 630], [-284, 630], [-284, 619], [-277, 634]]) { put(x, 1, z, TIP); put(x, 2, z, STAND); }
  for (let z = 636; z <= 641; z++) for (let x = -282; x <= -281; x++) put(x, 0, z, FLAG); for (let z = 638; z <= 740; z++) for (let x = -321; x <= -318; x++) put(x, 0, z, FLAG); for (let x = -321; x <= -300; x++) for (let z = 638; z <= 640; z++) put(x, 0, z, FLAG); for (let x = -318; x <= -294; x++) for (let z = 723; z <= 729; z++) put(x, 0, z, FLAG); for (let z = 644; z <= 738; z += 10) { put(-317, 1, z, TIP); put(-317, 2, z, STAND); }
  const tree = (x, z, n) => { for (let h = 1; h <= n; h++) put(x, h, z, "oak_log|pillar_axis=y"); for (let h = n - 2; h <= n + 2; h++) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if ((i || j || h > n) && Math.hypot(i, j, (h - n) * 1.3) <= 3.1) put(x + i, h, z + j, "oak_leaves|persistent_bit=true"); };
  for (const [x, z, n] of [[-287, 652, 6], [-287, 662, 7], [-287, 670, 6], [-308, 692, 7], [-303, 704, 8], [-310, 714, 7], [-300, 738, 6], [-290, 624 + 12, 6]]) tree(x, z, n); for (const [x, z] of [[-284, 656], [-290, 667]]) { put(x, 1, z, TIP); put(x, 2, z, STAND); }
}

let made;
export function bigben() {
  if (made) return made;
  const { put, get, done } = site([SITE.x1, LOW, SITE.z1], [SITE.x2, HIGH, SITE.z2], [0, G, 0]), { ground } = survey("bigben", [0, G, 0]);
  // Level ground that runs out into the hills over ten blocks. It also fills an old cave mouth in the west
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) {
    const far = Math.max(LEVEL[0] - x, x - LEVEL[2], LEVEL[1] - z, z - LEVEL[3], 0) / 10; if (far >= 1) continue; const deep = ground(x, z), g = deep < LOW ? -3 : deep, h = Math.round(g * far * far * (3 - 2 * far)); if (far && h === deep) continue;
    for (let q = Math.max(LOW, Math.min(deep, h - 1)); q < h; q++) put(x, q, z, "dirt"); put(x, h, z, "grass_block"); for (let q = h + 1; q <= Math.max(g + 18, h + 1); q++) if (q <= HIGH) put(x, q, z, "air");
  }
  outside(put); rooms(put); westminsterHall(put); victoria(put); tower(put);
  for (const z of [720, 726, 732]) put(-272, 0, z, LAMP); // the narrow court beside the Victoria Tower
  // The fills would let the river run over its banks for a moment and wash through the bridge's piers. So it goes in last, and only where it stays
  const d = done(), wet = (x, h, z) => get(x, h, z) === "water"; d.boxes = d.boxes.filter((q) => q[6] !== "water"); d.boxes.push([BANK[0], G - 5, 616, BANK[1], G + WATER, 739, "water"]);
  for (let x = BANK[0]; x <= BANK[1]; x++) { let h = -6; while (wet(x, h + 1, 611)) h++; if (h > -6) d.boxes.push([x, G - 5, 607, x, G + h, 615, "water"]); }
  return (made = { name: "Big Ben", view: [-225.5, G + 1, 645.5], look: [TOWER.x, G + 66, TOWER.z], ...d });
}
