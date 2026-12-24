// The Eiffel Tower at a little over half its real size, with the end of the Champ de Mars to its east.
// h counts from the lawn (h 0 is the ground people walk on), u east and w south from the middle of the tower.
import { site, survey, hash } from "./grid.mjs";
export const GROUND = 88, SITE = { x1: 214, z1: 772, x2: 358, z2: 876 }, LAWN = [222, 784, 348, 864], LOW = -14, HIGH = 190;
export const TOWER = { x: 262, z: 824 }, DECKS = [32, 64, 152]; // the three platforms: the block people walk on
const G = GROUND, IRON = "waxed_exposed_copper", PLATE = "waxed_exposed_cut_copper", MESH = "waxed_exposed_copper_grate", FRIEZE = "waxed_exposed_chiseled_copper", GLOW = "ochre_froglight", BARS = "iron_bars", GLASS = "glass", STONE = "smooth_sandstone", CUT = "cut_sandstone";
const STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", TURN = { e: 0, w: 1, s: 2, n: 3 }, stairs = (id, [du, dw]) => `${id}_stairs|weirdo_direction=${TURN[du > 0 ? "e" : du < 0 ? "w" : dw > 0 ? "s" : "n"]},upside_down_bit=false`;
// The outline: how far the outer and the inner edge of a leg are from the axis at a height. In between it curves, as the real one does
const curve = (list) => (h) => { let i = list.findIndex(([y]) => h <= y); i = i < 0 ? list.length - 1 : Math.max(1, i); const [a, p] = list[i - 1], [b, q] = list[i]; return p * (q / p) ** ((Math.min(h, b) - a) / (b - a)); };
export const outer = curve([[0, 35], [32, 20.5], [64, 11.5], [88, 8.3], [112, 6.6], [152, 5.4]]); const inwards = curve([[0, 22], [32, 11.6], [64, 4], [76, 1]]), MERGE = 76, inner = (h) => (h > MERGE ? 0 : inwards(h));
const BELTS = [5, 14, 23, 32, 41, 49, 57, 64, 76, 90, 103, 115, 126, 136, 145, 152]; // the lattice starts anew at each of these

// A square stair, two blocks wide, turning left inside box(h) = [lo, hi], from feet on `from` to feet on `to`. Treads and the headroom over them
function spiral(box, from, to, k = 0, look = 8) {
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], N = [[0, 1], [-1, 0], [0, -1], [1, 0]], treads = []; let h = from; const [lo] = box(h + look), [, hi0] = box(h); let p = [[lo, lo], [hi0, lo], [hi0, hi0], [lo, hi0]][k];
  const lay = (q, n, y, d) => { for (const c of [q, [q[0] + n[0], q[1] + n[1]]]) treads.push({ at: c, h: y, d }); };
  for (let i = 4; i > 0; i--) lay([p[0] - i * D[k][0], p[1] - i * D[k][1]], N[k], h); // the way in, through the lattice
  lay(p, N[k], h); p = [p[0] + D[k][0], p[1] + D[k][1]]; lay(p, N[k], h);
  for (let guard = 0; guard < 60; guard++) {
    const d = D[k], n = N[k], axis = d[0] ? 0 : 1, plus = d[axis] > 0; let steps = 0;
    const room = () => { const e = p[axis] + 3 * d[axis]; return plus ? e <= box(h + 1)[1] : e >= box(h + 1 + look)[0]; };
    while (h < to && (steps < 2 || room())) { p = [p[0] + d[0], p[1] + d[1]]; h++; steps++; lay(p, n, h, d); }
    for (let i = 0; i < 2; i++) { p = [p[0] + d[0], p[1] + d[1]]; lay(p, n, h); }
    if (h >= to) return { treads, end: p };
    k = (k + 1) % 4; p = [p[0] + D[k][0], p[1] + D[k][1]]; // the landing is two by two: the next flight starts behind it
  }
  throw new Error("the stair does not arrive");
}
const legBox = (h) => [-Math.round(outer(h)) + 2, -Math.round(inner(h)) - 2];
// Which stair goes where: [side of the axis east or west, south or north]
export const LEGS = { up: [1, 1], on: [-1, -1], hut: [1, -1] };

function tower(put, get) {
  const keep = new Set(), T = (u, h, w, b) => { if (!keep.has(`${u},${h},${w}`)) put(TOWER.x + u, h, TOWER.z + w, b); }, flights = [];
  const flight = ([su, sw], { treads }) => { for (const { at: [a, b], h, d } of treads) { const u = -su * a, w = -sw * b; flights.push([u, h, w, d ? stairs(PLATE, [-su * d[0], -sw * d[1]]) : PLATE]); for (let q = 0; q <= 3; q++) keep.add(`${u},${h + q},${w}`); } };
  flight(LEGS.up, spiral(legBox, 0, DECKS[0])); flight(LEGS.on, spiral((h) => { const [a, b] = legBox(h); return [a, b + 1]; }, DECKS[0], DECKS[1], 0, 6)); flight([-1, -1], spiral(() => [-4, 4], DECKS[1], DECKS[2], 0, 0));

  // Feet of masonry. The one with the stair and the one with the hidden way are rooms
  for (const su of [-1, 1]) for (const sw of [-1, 1]) { const hollow = Object.values(LEGS).some(([a, b]) => a === su && b === sw && !(su < 0 && sw < 0));
    for (let a = 20; a <= 37; a++) for (let b = 20; b <= 37; b++) { const edge = a === 20 || a === 37 || b === 20 || b === 37, rim = a < 22 || a > 35 || b < 22 || b > 35;
      T(su * a, 0, sw * b, hollow && !edge ? "polished_andesite" : STONE); for (let h = 1; h <= 5; h++) T(su * a, h, sw * b, h === 5 ? (edge ? CUT : STONE) : hollow && !rim ? "air" : edge && (a + b) % 5 === 0 ? CUT : STONE); if (edge) T(su * a, 6, sw * b, "sandstone_wall"); }
    if (hollow) { const door = (h, b) => { for (let a = 20; a <= 21; a++) T(su * a, h, sw * b, "air"); for (let q = 36; q <= 37; q++) T(su * q, h, sw * b, "air"); }; for (const b of [27, 28, 29]) for (let h = 1; h <= 3; h++) door(h, b); for (const [a, b] of [[24, 34], [34, 24], [34, 34], [24, 24]]) T(su * a, 0, sw * b, "sea_lantern"); } }

  // Legs, and above them the one shaft they grow into: posts at the corners, crosses between them
  for (let h = 6; h < DECKS[2]; h++) {
    const n = BELTS.findLastIndex((y) => h >= y), y0 = BELTS[n], y1 = BELTS[n + 1], f = (h - y0) / (y1 - y0), one = h > MERGE, hi = Math.round(outer(h)), lo = one ? -hi : Math.round(inner(h)), wide = hi - lo;
    for (let a = lo; a <= hi; a++) for (let b = lo; b <= hi; b++) {
      const ea = a === lo || a === hi, eb = b === lo || b === hi; if (!ea && !eb) continue; const t = ea ? b - lo : a - lo, post = Math.min(t, wide - t) < (h < 60 ? 1.5 : 1) && (h < 90 || (ea && eb) || Math.min(t, wide - t) < 1);
      const cross = Math.min(Math.abs(t - f * wide), Math.abs(t - (1 - f) * wide)) < 0.8, node = h === Math.round((y0 + y1) / 2) && Math.abs(t - wide / 2) < 0.6, b2 = h === y0 ? PLATE : post ? IRON : node ? GLOW : cross ? IRON : h - y0 === 1 && h < 64 ? MESH : undefined; if (!b2) continue;
      for (const su of one ? [1] : [-1, 1]) for (const sw of one ? [1] : [-1, 1]) T(su * a, h, sw * b, b2);
    }
  }
  // The great arches between the legs, with their struts up to the first floor
  for (let h = 1; h <= 28; h++) for (let u = -24; u <= 24; u++) { const e = Math.hypot(u / 23, h / 26.5), gap = Math.round(inner(h)); if (Math.abs(u) >= gap || e < 1) continue; const r = Math.round(outer(h)), b = e < 1.09 ? IRON : e < 1.13 ? PLATE : (Math.abs(u) % 4 === 0 ? IRON : h % 4 === 1 || (Math.abs(u) + h) % 4 === 0 ? MESH : undefined); if (b) for (const s of [-1, 1]) { T(u, h, s * r, b); T(s * r, h, u, b); if (e < 1.09) { T(u, h, s * (r - 1), b); T(s * (r - 1), h, u, b); } } }

  // Platforms. The first two have a frieze below their edge, and all have a rail
  const deck = (H, half, hole, deep) => { for (let u = -half; u <= half; u++) for (let w = -half; w <= half; w++) { const m = Math.max(Math.abs(u), Math.abs(w)); if (m > hole) T(u, H, w, m === half ? FRIEZE : (u + w) % 2 || m < half - 2 ? PLATE : IRON); if (m === half) { T(u, H + 1, w, BARS); const k = Math.abs(Math.abs(u) === half ? w : u); for (let h = H - deep; h < H; h++) T(u, h, w, h === H - deep || h === H - 1 ? IRON : k % 3 === 0 ? FRIEZE : MESH); if (deep && k % 6 === 3) T(u, H - 2, w, GLOW); }
    if (deep > 1 && m > hole && m < half && (Math.abs(u) % 6 === 0 || Math.abs(w) % 6 === 0)) T(u, H - 1, w, IRON); if (hole && m === hole) { T(u, H, w, GLASS); T(u, H + 1, w, BARS); } } };
  deck(DECKS[0], 24, 7, 4); deck(DECKS[1], 15, 0, 3); T(0, DECKS[1], 0, PLATE); deck(DECKS[2], 8, 0, 2); T(0, DECKS[2], 0, PLATE);
  for (const s of [-1, 1]) for (const v of [-20, -10, 10, 20]) for (const [u, w] of [[v, 23 * s], [23 * s, v]]) T(u, DECKS[0] + 1, w, STAND); for (const s of [-1, 1]) for (const v of [-13, 13]) for (const [u, w] of [[v, 7 * s], [7 * s, v]]) T(u, DECKS[1] + 1, w, STAND);
  for (const s of [-1, 1]) for (const v of [-6, -5, 5, 6]) T(v, DECKS[0] + 1, s * 21, stairs("spruce", [0, -s])); // benches: people look out

  restaurant(T); shop(T);
  // The lift from the second floor to the top: a glass tube of bubbles beside the last stair
  { const f = DECKS[1] + 1, top = DECKS[2]; for (let h = f - 2; h <= top; h++) for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) T(u, h, w, h < f ? IRON : u || w ? (u && w ? IRON : GLASS) : "water"); T(0, f - 1, 0, "soul_sand");
    for (const h of [f, f + 1]) T(0, h, 1, "wall_sign|facing_direction=5"); T(0, top, 0, "water"); } // the signs hang on the post beside the door
  // The top: a room of glass, a gallery round it, the dome, the light and the mast
  { const H = DECKS[2]; for (let h = H + 1; h <= H + 5; h++) for (let u = -6; u <= 6; u++) for (let w = -6; w <= 6; w++) { const m = Math.max(Math.abs(u), Math.abs(w)), k = Math.min(Math.abs(u), Math.abs(w)); T(u, h, w, h === H + 5 ? (m === 6 ? FRIEZE : k === 3 && m === 3 ? GLOW : PLATE) : m < 6 ? "air" : k <= 1 && h <= H + 3 ? "air" : k % 5 === 0 && k ? IRON : h === H + 1 ? PLATE : GLASS); }
    for (let h = H + 6; h <= H + 13; h++) { const r = [4.4, 4.2, 4, 3.6, 3, 2.3, 1.5, 0.8][h - H - 6]; for (let u = -5; u <= 5; u++) for (let w = -5; w <= 5; w++) { const d = Math.hypot(u, w); if (d <= r && (d > r - 1.5 || h > H + 11)) T(u, h, w, h < H + 9 ? (Math.abs(u) === Math.abs(w) ? IRON : GLOW) : PLATE); } }
    for (let h = H + 14; h <= H + 35; h++) { T(0, h, 0, h < H + 24 ? IRON : h === H + 35 ? "redstone_block" : BARS); if (h < H + 22) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (h % 3 !== 2) T(i, h, j, h === H + 21 ? BARS : MESH); } }
  for (const [u, h, w, b] of flights) put(TOWER.x + u, h, TOWER.z + w, b); const solid = new Set(flights.map(([u, h, w]) => `${u},${h},${w}`)); for (const k of keep) if (!solid.has(k)) { const [u, h, w] = k.split(",").map(Number); put(TOWER.x + u, h, TOWER.z + w, "air"); }
  // A rail along every flight, where the lattice leaves it open
  for (const [u, h, w] of flights) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${u + i},${h + 1},${w + j}`; if (keep.has(k) || solid.has(k) || !/^(|air)$/.test(get(TOWER.x + u + i, h + 1, TOWER.z + w + j)) || ([0, ...DECKS].includes(h) && !/^(|air|iron_bars)$/.test(get(TOWER.x + u + i, h, TOWER.z + w + j)))) continue; put(TOWER.x + u + i, h + 1, TOWER.z + w + j, BARS); }
}
// The restaurant between the two eastern legs, with the best tables at the window, and a shop with the souvenirs on the other side
const HALL = { u1: 11, u2: 20, w: 9 };
function shellOf(T, s, wall, roof) { const H = DECKS[0], { u1, u2, w: W } = HALL; for (let h = H + 1; h <= H + 6; h++) for (let a = u1; a <= u2; a++) for (let w = -W; w <= W; w++) { const ea = a === u1 || a === u2, ew = Math.abs(w) === W; T(s * a, h, w, h === H + 6 ? roof : h === H + 5 && (ea || ew) ? wall : ea || ew ? ((ea && ew) || (ea && w % 3 === 0) ? wall : h === H + 1 ? wall : GLASS) : "air"); }
  for (let h = H + 1; h <= H + 3; h++) for (const w of [-1, 0, 1]) T(s * u1, h, w, "air"); for (let a = u1; a <= u2; a++) for (let w = -W; w <= W; w++) T(s * a, H, w, a === u1 || a === u2 ? PLATE : (a + w) % 2 ? "dark_oak_planks" : "spruce_planks"); for (const w of [-6, 0, 6]) T(s * 15, H + 5, w, HANG); }
function restaurant(T) {
  const H = DECKS[0]; shellOf(T, 1, "smooth_quartz", PLATE);
  for (const w of [-6, -3, 3, 6]) { T(18, H + 1, w, "dark_oak_fence"); T(18, H + 2, w, "white_carpet"); T(17, H + 1, w, stairs("dark_oak", [-1, 0])); T(19, H + 1, w, stairs("dark_oak", [1, 0])); }
  for (let w = 4; w <= 8; w++) T(13, H + 1, w, w === 6 ? "smoker|minecraft:cardinal_direction=west" : "polished_blackstone"); T(12, H + 1, 8, "barrel|facing_direction=1"); T(13, H + 2, 5, "cake"); T(13, H + 2, 8, STAND);
  for (let w = -8; w <= -5; w++) T(12, H + 1, w, "bookshelf"); T(12, H + 2, -6, STAND); for (const w of [-8, 8]) { T(19, H + 1, w, "moss_block"); T(19, H + 2, w, "azalea"); }
}
function shop(T) {
  const H = DECKS[0]; shellOf(T, -1, "smooth_quartz", PLATE);
  for (const w of [-7, -4, 4, 7]) for (let a = 14; a <= 18; a++) { T(-a, H + 1, w, "spruce_planks"); if (a === 14 || a === 18) T(-a, H + 2, w, STAND); }
  for (const w of [-7, -4, 4, 7]) { T(-16, H + 2, w, IRON); T(-16, H + 3, w, "lightning_rod|facing_direction=1"); } // little towers to take home
}

/* ---- Champ de Mars: lawns, clipped trees, and a long pool that leads up to the tower ---- */
function gardens(put, get) {
  const X1 = 304, X2 = 346, Z = TOWER.z, A = (x, h, z, b) => put(x, h, z, b);
  for (let z = LAWN[1] + 2; z <= LAWN[3] - 2; z++) for (let x = X1 - 2; x <= X2; x++) { const d = Math.abs(z - Z); if (d <= 4 && x >= 308 && x <= 334) { const rim = d === 4 || x === 308 || x === 334; A(x, 0, z, rim ? "smooth_quartz" : "water"); A(x, -1, z, rim ? STONE : (x + z) % 7 === 0 ? "sea_lantern" : STONE); }
    else if (d <= 8 || (d >= 21 && d <= 23) || x <= X1 || x >= 340 || (x >= 321 && x <= 323)) A(x, 0, z, hash(x, z) < 0.12 ? "sandstone" : "smooth_sandstone");
    else if (d >= 10 && d <= 19 && (d === 10 || d === 19 || x === X1 + 2 || x === 319 || x === 325 || x === 338)) { A(x, 1, z, "oak_leaves|persistent_bit=true"); }
    else if (d >= 13 && d <= 16 && (x % 3 === 0)) A(x, 1, z, ["poppy", "red_tulip", "oxeye_daisy", "allium"][(x / 3 + d) % 4]); }
  for (const x of [312, 321, 330]) { A(x, 0, Z, "smooth_sandstone"); A(x, 1, Z, "sea_lantern"); A(x, 2, Z, "smooth_sandstone"); A(x, 3, Z, "quartz_pillar|pillar_axis=y"); A(x, 4, Z, GLOW); }
  for (const s of [-1, 1]) for (const x of [307, 314, 329, 336]) for (const d of [27, 33]) { const z = Z + s * d; for (let h = 1; h <= 7; h++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (h >= 4 && Math.max(Math.abs(i), Math.abs(j)) <= (h === 7 ? 1 : 2) && Math.abs(i) + Math.abs(j) < 4) A(x + i, h, z + j, "oak_leaves|persistent_bit=true"); for (let h = 1; h <= 5; h++) A(x, h, z, "oak_log|pillar_axis=y"); }
  for (let x = 306; x <= 344; x += 6) for (const s of [-1, 1]) for (const d of [7, 22]) { A(x, 1, Z + s * d, "dark_oak_fence"); A(x, 2, Z + s * d, "dark_oak_fence"); A(x, 3, Z + s * d, STAND); }
  for (const s of [-1, 1]) for (const x of [310, 317, 326, 333]) for (const i of [0, 1]) A(x + i, 1, Z + s * 9, stairs("spruce", [0, s])); // benches that face the pool
}

let made;
export function eiffel() {
  if (made) return made;
  const { put, get, done } = site([SITE.x1, LOW, SITE.z1], [SITE.x2, HIGH, SITE.z2], [0, G, 0]), { ground } = survey("eiffel", [0, G, 0]);
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) { // level, running out into the meadow over ten blocks
    const far = Math.max(LAWN[0] - x, x - LAWN[2], LAWN[1] - z, z - LAWN[3], 0) / 10; if (far >= 1) continue; const g = ground(x, z), h = Math.round(g * far * far * (3 - 2 * far)); if (far && h === g) continue;
    for (let q = Math.max(LOW, Math.min(g, h - 1)); q < h; q++) put(x, q, z, "dirt"); put(x, h, z, "grass_block"); for (let q = h + 1; q <= Math.max(g + 20, h + 1); q++) put(x, q, z, "air");
    if (far) continue; const u = Math.abs(x - TOWER.x), w = Math.abs(z - TOWER.z), m = Math.max(u, w); if (m <= 40 && x <= 302 && (u <= 3 || w <= 3 || m >= 38 || Math.hypot(u, w) < 13)) put(x, 0, z, Math.hypot(u, w) < 13 && Math.hypot(u, w) > 11.6 ? CUT : "smooth_sandstone"); else if (m <= 36 && (x + z) % 9 === 0 && (x - z) % 9 === 0 && m > 6) put(x, 0, z, "sea_lantern");
  }
  gardens(put, get); tower(put, get);
  for (const s of [-1, 1]) for (const d of [8, 16]) for (const [u, w] of [[s * d, 4], [s * d, -4], [4, s * d], [-4, s * d]]) { put(TOWER.x + u, 1, TOWER.z + w, "sandstone_wall"); put(TOWER.x + u, 2, TOWER.z + w, STAND); }
  // The signs in the lift's door must stand before its water comes: they are rarer than water, so its fill would run through them
  const out = done(), X = TOWER.x, Z = TOWER.z, H = G + DECKS[1] + 1; out.boxes = [...out.boxes.filter((q) => !(q[6] === "water" && q[0] === X && q[2] === Z && q[1] >= H)), [X, H, Z, X, G + DECKS[2], Z, "water"]];
  return (made = { name: "Eiffel Tower", view: [343.5, G + 1, 824.5], look: [TOWER.x, G + 82, TOWER.z], ...out });
}
