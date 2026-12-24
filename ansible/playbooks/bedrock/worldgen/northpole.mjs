// The snow village: a Christmas tree 45 blocks high in the middle of a hollow behind Buckingham Palace, six gingerbread cottages
// round it, a rink and Santa's sleigh. World coordinates. The snow fades into the natural ground at the rim.
import { hash, noise, site, survey } from "./grid.mjs";
import { CENTRE, GROUND, HOUSES } from "../pack/scripts/northpole.js";
export { CENTRE, GROUND, HOUSES };
export const FLAT = 30, RIM = 44, TOP = 45, LOW = 50, HIGH = 126, RINK = { x: CENTRE.x, z: CENTRE.z + 23, rx: 9, rz: 5 }, ARCH = CENTRE.z - 26;
const G = GROUND, F = G + 1, { x: CX, z: CZ } = CENTRE, RED = "red_concrete", WHITE = "white_concrete", GREEN = "green_concrete", SNOW = "snow", GINGER = "orange_terracotta", WOOD = "spruce_planks", FENCE = "spruce_fence";
const STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", LEAF = "spruce_leaves|persistent_bit=true", LOG = "spruce_log|pillar_axis=y", LIGHTS = ["ochre_froglight|pillar_axis=y", "pearlescent_froglight|pillar_axis=y", "verdant_froglight|pillar_axis=y", "glowstone"], candy = (n) => (n % 2 ? WHITE : RED);
const FACES = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }, RISE = { e: 0, w: 1, s: 2, n: 3 }; const stair = (d, id = "spruce") => `${id}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`;
const CARD = { n: "north", s: "south", e: "east", w: "west" }, facing = (id, d) => `${id}|minecraft:cardinal_direction=${CARD[d]}`, BACK = { n: "s", s: "n", e: "w", w: "e" }, LEFT = { n: "w", w: "s", s: "e", e: "n" };
// How far the branches reach k blocks above the ground: tiers that flare out at the bottom
const branch = (k) => (k < 4 || k > TOP ? -1 : 13.2 * (1 - (k - 4) / 42.5) * (1.2 - 0.5 * (((k - 4) % 6) / 6)) + 0.5);

function tree({ put, box }) {
  box(CX - 1, G - 2, CZ - 1, CX + 1, F + 38, CZ + 1, LOG); box(CX, F + 39, CZ, CX, G + TOP, CZ, LOG);
  for (let k = 4; k <= TOP; k++) { const r = branch(k), tip = (k - 4) % 6 === 0; for (let j = -15; j <= 15; j++) for (let i = -15; i <= 15; i++) {
    const d = Math.hypot(i, j); if (d > r || (Math.abs(i) <= 1 && Math.abs(j) <= 1 && k < 40) || (!i && !j)) continue; const out = d > r - 1, a = (Math.atan2(j, i) / (2 * Math.PI) + 1) % 1, turn = (((a - k / 13) % 1) + 1) % 1, n = Math.floor(hash(i + 50, j + 50, k) * LIGHTS.length);
    put(CX + i, G + k, CZ + j, out && Math.min(turn, 1 - turn) * 2 * Math.PI * r < Math.max(1.6, r * 0.3) ? "gold_block" : out && (tip ? hash(i, j, k) < 0.3 : hash(i, j, k) < 0.1) ? (hash(j, i, k) < 0.25 ? "redstone_block" : LIGHTS[n]) : LEAF);
  } }
  box(CX, G + TOP + 1, CZ, CX, G + TOP + 6, CZ, "gold_block");
  // The star, seen from the gate and from the rink
  const Y = G + TOP + 6; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const a = Math.atan2(x, y), r = Math.hypot(x, y), s = ((((a / (2 * Math.PI)) * 5) % 1) + 1) % 1, edge = 6 - 7 * Math.min(s, 1 - s); if (r <= edge + 0.2) put(CX + x, Y + y, CZ, r < edge - 1.4 || r < 1.6 ? "glowstone" : "gold_block"); }
}
function present({ box }, x, z, s, paper, ribbon) { box(x, F, z, x + s, F + s, z + s, paper); const m = s >> 1; box(x + m, F, z, x + m + (s % 2), F + s, z + s, ribbon); box(x, F, z + m, x + s, F + s, z + m + (s % 2), ribbon); box(x + m, F + s + 1, z + m, x + m + (s % 2), F + s + 1, z + m + (s % 2), ribbon); }
function cane({ put, box }, x, z, way = 1) { for (let k = 0; k < 5; k++) put(x, F + k, z, candy(k)); put(x, F + 5, z, WHITE); put(x + way, F + 5, z, RED); put(x + 2 * way, F + 5, z, WHITE); put(x + 2 * way, F + 4, z, RED); }
function snowman({ put }, x, z, d) { const [i, j] = FACES[d], [a, b] = FACES[LEFT[d]]; for (let k = 0; k < 3; k++) put(x, F + k, z, SNOW); put(x + a, F + 1, z + b, FENCE); put(x - a, F + 1, z - b, FENCE); put(x, F + 3, z, "black_wool"); put(x + i, F + 2, z + j, `crimson_button|facing_direction=${{ n: 2, s: 3, w: 4, e: 5 }[d]}`); }
function deer({ put, box }, x, z, first) { // looks west
  for (const u of [0, 2]) put(x + u, F, z, FENCE); box(x, F + 1, z, x + 2, F + 1, z, "brown_concrete"); put(x - 1, F + 2, z, "brown_concrete"); put(x, F + 2, z, "brown_concrete"); put(x, F + 3, z, FENCE); if (first) put(x - 2, F + 2, z, "crimson_button|facing_direction=4");
}
function sleigh(s) {
  const { put, box } = s, x = CX - 8, z1 = CZ - 24, z2 = z1 + 3; for (const z of [z1, z2]) { box(x, F, z, x + 6, F, z, "gold_block"); put(x - 1, F + 1, z, "gold_block"); deer(s, x - 5, z); deer(s, x - 10, z, z === z1); box(x - 2, F + 1, z, x - 2, F + 1, z, "iron_chain|pillar_axis=x"); }
  box(x, F + 1, z1, x + 6, F + 1, z2, RED); box(x, F + 2, z1, x, F + 2, z2, RED); for (const z of [z1, z2]) box(x + 2, F + 2, z, x + 6, F + 2, z, RED); box(x + 6, F + 2, z1, x + 6, F + 4, z2, RED); for (const z of [z1, z2]) put(x + 6, F + 5, z, STAND);
  box(x + 2, F + 2, z1 + 1, x + 2, F + 2, z2 - 1, stair("e", "crimson")); box(x + 4, F + 2, z1 + 1, x + 5, F + 3, z2 - 1, "brown_wool"); put(x + 4, F + 4, z1 + 1, "lime_wool"); put(x + 5, F + 4, z2 - 1, "light_blue_wool"); put(x + 5, F + 4, z1 + 1, "yellow_wool");
}
// u runs to the left of somebody who looks out of the door, v from the front wall to the back
function cottage(s, { x: X, z: Z, door, kind }) {
  const [i, j] = FACES[door], [a, b] = FACES[LEFT[door]], at = (u, v) => [X + a * u + i * (3 - v), Z + b * u + j * (3 - v)], put = (u, h, v, m) => { const [x, z] = at(u, v); s.put(x, G + h, z, m); }, box = (u1, h1, v1, u2, h2, v2, m) => { for (let h = h1; h <= h2; h++) for (let v = v1; v <= v2; v++) for (let u = u1; u <= u2; u++) put(u, h, v, m); };
  const W = 4, D = 7, H = 4, IN = BACK[door], L = LEFT[door], R = BACK[L];
  box(-W, 0, 0, W, 0, D, WOOD); for (let h = 1; h <= H; h++) for (let v = 0; v <= D; v++) for (let u = -W; u <= W; u++) { const e = Math.abs(u) === W, f = v === 0 || v === D; put(u, h, v, e && f ? candy(h) : e || f ? (h === H ? WHITE : GINGER) : "air"); }
  for (let u = -W - 1; u <= W + 1; u++) { const top = H + W + 1 - Math.abs(u); for (let v = -1; v <= D + 1; v++) { put(u, top, v, v < 0 || v > D ? [RED, WHITE, GREEN][Math.abs(u) % 3] : SNOW); if (v >= 0 && v <= D) for (let h = H + 1; h < top; h++) put(u, h, v, v === 0 || v === D ? GINGER : "air"); } }
  for (const v of [0, D]) { put(0, 6, v, "yellow_stained_glass"); for (const u of [-2, 2]) put(u, 5, v, "pink_concrete"); }
  box(0, 1, 0, 0, 2, 0, "air"); for (const u of [-1, 1]) for (let h = 1; h <= 3; h++) put(u, h, 0, candy(h + 1)); put(0, 3, 0, GREEN); // the door, with a wreath over it
  for (const u of [-3, 3]) box(u, 2, 0, u, 3, 0, "yellow_stained_glass"); for (const u of [-W, W]) for (const v of [2, 5]) box(u, 2, v, u, 3, v, "yellow_stained_glass");
  // Fireplace and chimney at the back, a lantern on a beam
  box(-1, 1, D - 1, 1, 3, D - 1, "brick_block"); put(0, 1, D - 1, "campfire"); put(0, 2, D - 1, "air"); box(-W + 2, 4, 3, W - 2, 4, 3, "stripped_spruce_log|pillar_axis=" + (a ? "x" : "z")); box(-W + 1, 4, 3, -W + 1, 4, 3, "stripped_spruce_log|pillar_axis=" + (a ? "x" : "z")); put(W - 1, 4, 3, "stripped_spruce_log|pillar_axis=" + (a ? "x" : "z")); for (const u of [-2, 2]) put(u, 3, 3, HANG);
  box(-3, 5, D - 1, -3, 9, D - 1, "brick_block"); put(-3, 10, D - 1, "campfire");
  const barrel = "barrel|facing_direction=1", rug = (c) => box(-1, 1, 3, 1, 1, 4, `${c}_carpet`);
  if (kind === "santa") { rug("red"); box(3, 1, 4, 3, 1, 5, "red_wool"); put(3, 1, 6, "white_wool"); put(3, 1, 3, barrel); put(3, 2, 3, STAND); box(-3, 1, 5, -3, 2, 6, "bookshelf"); put(-2, 1, 5, stair(IN)); put(-3, 1, 1, barrel); put(-3, 2, 1, "cake"); put(2, 1, 1, stair(R)); }
  if (kind === "workshop") { rug("green"); put(3, 1, 1, "crafting_table"); put(3, 1, 2, facing("anvil", door)); put(3, 1, 3, "smithing_table"); put(3, 1, 4, "cartography_table"); put(3, 1, 5, barrel); put(3, 2, 5, "red_wool"); put(3, 1, 6, barrel); put(3, 2, 6, "target"); for (const v of [1, 2, 4, 5, 6]) put(-3, 1, v, barrel); ["yellow_wool", "light_blue_wool", "lime_wool", "noteblock", "magenta_wool"].forEach((m, k) => put(-3, 2, [1, 2, 4, 5, 6][k], m)); }
  if (kind === "bakery") { rug("orange"); for (const v of [1, 2, 4]) put(3, 1, v, WOOD); put(3, 2, 1, "cake"); put(3, 2, 4, "cake"); put(3, 2, 2, STAND); for (const v of [5, 6]) put(3, 1, v, facing("smoker", R)); put(-3, 1, 5, facing("furnace", L)); put(-3, 1, 6, "cauldron"); put(-3, 1, 2, FENCE); put(-3, 2, 2, "brown_carpet"); put(-3, 1, 1, stair(door)); put(-3, 1, 3, stair(IN)); }
  if (kind === "stable") { for (const u of [-3, 3]) { box(u, 1, 1, u, 1, 2, "hay_block|pillar_axis=y"); put(u, 2, 1, "hay_block|pillar_axis=y"); box(u, 0, 4, u, 0, 6, "hay_block|pillar_axis=y"); put(Math.sign(u) * 2, 1, 4, FENCE); put(Math.sign(u) * 2, 1, 5, FENCE); put(u, 1, 6, "cauldron"); } }
  if (kind === "post") { rug("blue"); box(3, 1, 1, 3, 2, 6, barrel); put(-3, 1, 2, facing("lectern", R)); box(-3, 1, 4, -3, 2, 6, "bookshelf"); put(-3, 1, 1, RED); put(-3, 2, 1, RED); }
  if (kind === "toys") { rug("yellow"); ["pink_wool", "lime_wool", "orange_wool", "light_blue_wool", "purple_wool", "yellow_wool"].forEach((m, k) => { put(3, 1, k + 1, WOOD); put(3, 2, k + 1, m); }); put(-3, 1, 1, "jukebox"); put(-3, 1, 2, "noteblock"); put(-3, 1, 4, "red_wool"); put(-3, 2, 4, "white_wool"); put(-3, 1, 5, "blue_wool"); put(-3, 2, 5, "gold_block"); put(-3, 1, 6, "target"); }
}

let made;
export function northpole() {
  if (made) return made; const s = site([CX - RIM, LOW, CZ - RIM], [CX + RIM, HIGH, CZ + RIM]), { put, get, box, done } = s, { ground, wet } = survey("northpole");
  const level = HOUSES.map(({ x, z }) => [x - 7, z - 7, x + 7, z + 7]);
  for (let z = CZ - RIM; z <= CZ + RIM; z++) for (let x = CX - RIM; x <= CX + RIM; x++) {
    const d = Math.hypot(x - CX, z - CZ); if (d > RIM) continue; const n = ground(x, z), home = level.some(([a, b, c, e]) => x >= a && x <= c && z >= b && z <= e), t = home ? 0 : Math.max(0, Math.min(1, (d - FLAT) / (RIM - 2 - FLAT))), k = t * t * (3 - 2 * t), h = Math.round(G + (n - G) * k);
    if (wet(x, z) && h <= 62) continue; if (d > RIM - 6 && h === n && noise(x, z, 5, 3) < (d - RIM + 6) / 6) continue;
    for (let y = Math.max(LOW, Math.min(n, h - 2)); y < h; y++) put(x, y, z, y < h - 2 ? "dirt" : SNOW); put(x, h, z, SNOW); for (let y = h + 1; y <= Math.max(h, n) + (d < FLAT + 8 ? 26 : 12); y++) if (y <= HIGH) put(x, y, z, "air");
  }
  // Paths: a ring round the tree, one to every door, to the gate and to the rink
  const path = (x, z) => { if (get(x, G, z) === SNOW) put(x, G, z, hash(x, z) < 0.25 ? "cobblestone" : "stone_bricks"); }, lane = (x1, z1, x2, z2) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1), 1); for (let q = 0; q <= n; q++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) path(Math.round(x1 + ((x2 - x1) * q) / n) + i, Math.round(z1 + ((z2 - z1) * q) / n) + j); };
  for (let i = -19; i <= 19; i++) for (let j = -19; j <= 19; j++) { const d = Math.hypot(i, j); if (d >= 15.5 && d < 18.5) path(CX + i, CZ + j); }
  for (const { x, z, door } of HOUSES) { const [i, j] = FACES[door], a = Math.atan2(z + 5 * j - CZ, x + 5 * i - CX); lane(x + 5 * i, z + 5 * j, CX + Math.round(Math.cos(a) * 17), CZ + Math.round(Math.sin(a) * 17)); }
  lane(CX, CZ - 32, CX, CZ - 17); lane(CX, CZ + 17, CX, CZ + 18);
  tree(s); for (const h of HOUSES) cottage(s, h); sleigh(s);
  // The gate: two giant canes that meet
  for (const w of [-1, 1]) { for (let k = 0; k < 7; k++) box(CX + 4 * w, F + k, ARCH, CX + 4 * w, F + k, ARCH, candy(k)); put(CX + 5 * w, F, ARCH, SNOW); } for (let q = -4; q <= 4; q++) { const h = 7 + Math.round(1.6 * Math.cos((q / 4) * 1.4)); put(CX + q, F + h, ARCH, candy(q + 4)); if (Math.abs(q) === 4 || Math.abs(q) === 3) put(CX + q, F + 7, ARCH, candy(q + 5)); } box(CX - 1, F + 7, ARCH, CX + 1, F + 7, ARCH, GREEN); put(CX, F + 7, ARCH, "gold_block"); for (const q of [-2, 2]) put(CX + q, F + 7, ARCH, HANG);
  // The rink, with a fence that is open to the path
  for (let j = -7; j <= 7; j++) for (let i = -11; i <= 11; i++) { const d = Math.hypot(i / RINK.rx, j / RINK.rz), rim = Math.hypot(i / (RINK.rx + 1), j / (RINK.rz + 1)); if (d <= 1) put(RINK.x + i, G, RINK.z + j, Math.abs(d - 0.55) < 0.1 ? "blue_ice" : "packed_ice"); else if (rim <= 1.06) { put(RINK.x + i, G, RINK.z + j, "stone_bricks"); if (Math.abs(i) > 1 || j > 0) { put(RINK.x + i, F, RINK.z + j, FENCE); if ((i + j + 40) % 5 === 0) put(RINK.x + i, F + 1, RINK.z + j, STAND); } } }
  // Presents under the lowest branches, canes and lantern posts along the ring, snowmen
  [["blue_concrete", "yellow_concrete", 3], ["red_concrete", "white_concrete", 2], ["lime_concrete", "red_concrete", 3], ["purple_concrete", "gold_block", 2], ["white_concrete", "red_concrete", 3], ["light_blue_concrete", "white_concrete", 2], ["yellow_concrete", "blue_concrete", 3], ["pink_concrete", "lime_concrete", 2]].forEach(([p, r, n], k) => { const a = ((k + 0.5) / 8) * 2 * Math.PI; present(s, CX + Math.round(Math.cos(a) * 11.5 - n / 2), CZ + Math.round(Math.sin(a) * 11.5 - n / 2), n, p, r); });
  for (let k = 0; k < 16; k++) { const a = ((k + 0.5) / 16) * 2 * Math.PI, x = CX + Math.round(Math.cos(a) * 20), z = CZ + Math.round(Math.sin(a) * 20); if (get(x, G, z) !== SNOW || get(x, F, z) !== "air") continue; if (k % 2) cane(s, x, z, x < CX ? 1 : -1); else { for (let q = 0; q < 3; q++) put(x, F + q, z, FENCE); put(x, F + 3, z, STAND); } }
  for (const w of [-1, 1]) for (const z of [CZ - 33, CZ - 29]) { for (let q = 0; q < 2; q++) put(CX + 3 * w, F + q, z, FENCE); put(CX + 3 * w, F + 2, z, STAND); }
  snowman(s, CX + 10, CZ - 23, "n"); snowman(s, CX + 13, CZ - 21, "w"); snowman(s, CX - 13, CZ + 24, "e"); snowman(s, CX + 13, CZ + 25, "w");
  return (made = { name: "Snow village", view: [CX + 0.5, F, CZ - 29.5], look: [CX, G + 28, CZ], ground, ...done() });
}
