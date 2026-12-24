// The concert ground of VOXELLE, a group made up for this world: a stage with a runway, big screens and a truss of lamps, two banks
// of seats, a shop for light sticks, rooms behind the stage, and a path to the castle road. World coordinates. The lake lies east of it.
import { hash, site, survey } from "./grid.mjs";
import { CX, G, STAGE, CENTRE, START, MERCH, WALL, SCENES, COLOURS, EDGE, OWN, isStage, letter, wallCells, sideCells, graph, edge } from "../pack/scripts/concert.js";
export { CX, G };
export const SITE = { x1: -52, z1: -40, x2: 14, z2: 44 }, LOW = 54, HIGH = G + 26, HALF = 27, FRONT = -14, BACK = 37, PATH = [-31, -27], GAP = -17; // PATH: its columns; GAP: the row of the castle's outer wall, which the path goes through
const F = G + 1, T = STAGE.top, STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", BAR = "iron_bars", STEEL = "light_gray_concrete", DARK = "gray_concrete", BLACK = "black_concrete", stair = (d, id) => `${id}_stairs|weirdo_direction=${{ e: 0, w: 1, s: 2, n: 3 }[d]},upside_down_bit=false`;
export const colour = (k) => (/froglight/.test(COLOURS[k]) ? `${COLOURS[k]}|pillar_axis=y` : COLOURS[k]);
// The level ground: the arena with the seats, and the part behind the stage
export const level = (x, z) => { const u = Math.abs(x - CX); return z >= FRONT && ((u <= HALF && z <= BACK) || (u <= STAGE.half && z <= SITE.z2 - 1)); };
let made;
export function concert() {
  if (made) return made; const { put, get, box, done } = site([SITE.x1, LOW, SITE.z1], [SITE.x2, HIGH, SITE.z2]), { ground, wet } = survey("concert"), P = (u, y, z, b) => put(CX + u, y, z, b), B = (u1, y1, z1, u2, y2, z2, b) => box(CX + Math.min(u1, u2), y1, z1, CX + Math.max(u1, u2), y2, z2, b);
  // The last row stays as it is: a spring runs down behind the rooms. Ground: level inside; where the hill is higher it is cut back in steps, where the lake is, a wall holds the edge
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) {
    const n = ground(x, z), u = Math.abs(x - CX);
    if (level(x, z)) { const rim = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !level(x + a, z + b)); for (let y = Math.max(LOW, Math.min(n, G)); y < G; y++) put(x, y, z, rim ? "stone_bricks" : "dirt"); put(x, G, z, "smooth_stone"); for (let y = F; y <= HIGH; y++) put(x, y, z, "air"); }
    else if (z >= FRONT && z < SITE.z2) { const d = Math.max(u - (z > BACK ? STAGE.half : HALF), 0), h = G + Math.floor(d * 1.5); if (n > h) { for (let y = h + 1; y <= Math.min(HIGH, n + 12); y++) put(x, y, z, "air"); put(x, h, z, "grass_block"); } }
  }
  // The path from the castle's road, which is a block lower, and the steps up
  for (let z = SITE.z1 + 1; z < FRONT; z++) for (let x = PATH[0]; x <= (z > GAP ? CX + 4 : PATH[1]); x++) { const rim = x === PATH[0] || (z <= GAP && x === PATH[1]) || (z === GAP + 1 && x > PATH[1]); for (let y = Math.max(LOW, Math.min(ground(x, z), 67)); y < 67; y++) put(x, y, z, "dirt"); put(x, 67, z, rim ? "pink_concrete" : hash(x, z) < 0.3 ? "polished_andesite" : "smooth_stone"); for (let y = 68; y <= 73; y++) put(x, y, z, "air"); }
  for (let x = PATH[0]; x <= CX + 4; x++) put(x, 68, FRONT - 1, stair("s", "stone")); for (let z = SITE.z1 + 4; z < GAP - 1; z += 6) for (const x of [PATH[0], PATH[1]]) { put(x, 68, z, BLACK); put(x, 69, z, BLACK); put(x, 70, z, colour("p")); }
  // Floor of the standing room: dark, with a pink ring round the small stage
  for (let z = -7; z < STAGE.z1; z++) for (let u = -15; u <= 15; u++) { const d = Math.hypot(u, z - CENTRE.z); P(u, G, z, Math.abs(d - 8) < 0.5 ? "pink_concrete" : (u + z) % 6 === 0 ? DARK : "polished_deepslate"); }
  // The stage, its runway and the small stage in the crowd
  for (let z = -2; z <= SITE.z2 - 1; z++) for (let u = -STAGE.half; u <= STAGE.half; u++) if (isStage(u, z) || z > STAGE.z2) { P(u, F, z, z === STAGE.z1 && Math.abs(u) % 4 === 0 ? DARK : BLACK); P(u, T, z, z > STAGE.z2 ? "polished_blackstone" : Math.abs(u) <= 2 && z < STAGE.z1 ? (z % 4 === 0 ? "pink_concrete" : "white_concrete") : (Math.floor((u + 20) / 4) + Math.floor(z / 4)) % 2 ? "smooth_quartz" : "white_concrete"); }
  for (const q of edge) put(q.x, q.y, q.z, colour(EDGE)); for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) P(u, T, CENTRE.z + w, u && w ? "pink_concrete" : u || w ? "magenta_concrete" : "gold_block");
  for (const s of [-1, 1]) for (const u of [15, 16, 17]) { P(s * u, F, STAGE.z1 - 2, stair("s", "polished_blackstone")); P(s * u, F, STAGE.z1 - 1, BLACK); P(s * u, T, STAGE.z1 - 1, stair("s", "polished_blackstone")); }
  // Loudspeakers: a row in front of the stage, and two stacks that hang from the truss
  for (const s of [-1, 1]) { for (const u of [5, 6, 8, 9, 11, 12]) { P(s * u, F, STAGE.z1 - 1, u % 3 === 2 ? "noteblock" : BLACK); } B(s * 18, G + 11, 25, s * 19, G + 19, 25, BLACK); for (let y = G + 12; y <= G + 18; y += 2) B(s * 18, y, 25, s * 19, y, 25, DARK); B(s * 18, G + 20, 25, s * 19, G + 20, 25, "iron_chain|pillar_axis=y"); B(s * 18, G + 21, 25, s * 19, G + 21, 25, STEEL); }
  // The screens and what holds them
  B(-18, F, WALL.z, 18, G + 18, WALL.z, DARK); for (const q of wallCells) put(q.x, q.y, q.z, colour(SCENES.logo(q.c, q.r))); for (const s of [-1, 1]) { B(s * 20, G + 5, 35, s * 28 - s, G + 15, 35, DARK); }
  for (const q of sideCells) put(q.x, q.y, q.z, colour(graph(q.side, q.c, q.r, 0)));
  // Four towers and the truss between them
  for (const s of [-1, 1]) { for (const z of [26, 36]) { for (const [a, b] of [[22, 0], [23, 0], [22, 1], [23, 1]]) B(s * a, F, z + b, s * a, G + 22, z + b, (a + b) % 2 ? STEEL : "iron_block"); } B(s * 22, G + 21, 26, s * 23, G + 22, 37, STEEL); for (let z = 28; z < 36; z += 2) B(s * 22, G + 21, z, s * 23, G + 21, z, "iron_block"); P(s * 24, G + 5, 34, DARK); B(s * 24, F, 35, s * 24, G + 5, 35, STEEL); }
  for (const z of [26, 36]) { B(-23, G + 22, z, 23, G + 22, z + 1, STEEL); B(-23, G + 21, z, 23, G + 21, z, STEEL); for (let u = -21; u <= 21; u += 3) P(u, G + 21, z, "iron_block"); } B(-18, G + 19, WALL.z, 18, G + 20, WALL.z, STEEL);
  for (let u = -16; u <= 16; u += 8) { P(u, G + 20, 26, colour("w")); P(u, G + 20, 25, DARK); P(u, G + 21, 25, STEEL); P(u, G + 23, 31, STEEL); B(u, G + 22, 28, u, G + 22, 35, STEEL); }
  for (let u = -12; u <= 12; u += 8) { P(u, G + 21, 31, colour("p")); B(u, G + 22, 28, u, G + 22, 35, STEEL); } for (let u = -16; u <= 16; u += 8) P(u, G + 23, 31, "air");
  // Seats: five rows on each side, look at the stage. A row to walk in, then one to sit on, which is half a step up to the next
  for (const s of [-1, 1]) { for (let r = 0; r < 5; r++) { const u = 17 + 2 * r; B(s * u, F, 0, s * (u + 1), G + r, 20, DARK); if (!r) B(s * u, G, 0, s * (u + 1), G, 20, DARK); for (let z = 0; z <= 20; z++) { const way = z % 10 === 0; P(s * u, G + r, z, way ? "pink_concrete" : DARK); P(s * (u + 1), G + r + 1, z, stair(s > 0 ? "e" : "w", way ? "stone" : r % 2 ? "warped" : "crimson")); } }
    B(s * 27, F, 0, s * 27, G + 6, 20, DARK); for (let z = 0; z <= 20; z++) P(s * 27, G + 7, z, z % 5 === 0 ? colour("p") : BAR); for (const z of [-1, 21]) for (let r = 0; r < 5; r++) B(s * (17 + 2 * r), F, z, s * (18 + 2 * r), G + r + 2, z, DARK); for (const z of [-1, 21]) B(s * 27, F, z, s * 27, G + 7, z, DARK); }
  // A rail wherever the edge drops to the lake or the meadow
  for (let z = FRONT; z <= BACK; z++) for (const u of [-HALF, HALF]) if (get(CX + u, F, z) === "air" && ground(CX + u + Math.sign(u), z) < G) P(u, F, z, BAR); for (let u = -HALF; u <= HALF; u++) for (const z of [FRONT, BACK]) { const x = CX + u; if (z === FRONT && x >= PATH[0] && x <= CX + 4) continue; if (get(x, F, z) === "air" && ground(x, z + (z === FRONT ? -1 : 1)) < G) P(u, F, z, BAR); }
  // The gate with the group's name in lights
  for (const s of [-1, 1]) { B(s * 19, F, -12, s * 20, G + 15, -11, BLACK); for (let y = F + 1; y < G + 8; y += 3) for (const u of [19, 20]) P(s * u, y, -12, colour(y % 2 ? "p" : "w")); }
  B(-18, G + 8, -10, 18, G + 15, -10, BLACK); for (let u = -18; u <= 18; u++) P(u, G + 11 + Math.round(2 * Math.sin(u / 2.2)), -10, colour(OWN[mod(Math.floor((u + 18) / 4), 5)])); // from the stage: a wave in the members' colours, not the name backwards
  B(-18, G + 8, -11, 18, G + 15, -11, BLACK); B(-18, G + 8, -12, 18, G + 8, -12, "magenta_concrete"); B(-18, G + 15, -12, 18, G + 15, -12, "light_blue_concrete"); for (let r = 0; r < 5; r++) for (let c = 0; c < 34; c++) if (letter(c, r)) P(17 - c, G + 14 - r, -11, colour(Math.floor(c / 5) % 2 ? "p" : "w")); for (let u = -16; u <= 16; u += 8) P(u, G + 7, -11, colour("y"));
  // The button that starts the show, on a glowing block
  put(START.x, F, START.z, colour("w")); put(START.x, F + 1, START.z, "polished_blackstone_button|facing_direction=1"); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(START.x + a, G, START.z + b, "gold_block");
  // The shop for light sticks, and one for snacks across from it
  for (const [s, wool] of [[1, "pink"], [-1, "light_blue"]]) { const X = 15 * s; for (const u of [X - 3, X + 3]) for (const z of [-9, -6]) B(u, F, z, u, G + 3, z, "stripped_birch_log|pillar_axis=y"); for (let u = X - 3; u <= X + 3; u++) { B(u, F, -9, u, F, -9, "quartz_block"); B(u, F, -6, u, G + 3, -6, `${wool}_concrete`); for (let z = -10; z <= -5; z++) P(u, G + 4, z, mod(u, 2) ? "white_wool" : `${wool}_wool`); } P(X - 3, F, -8, "quartz_block"); P(X, G + 3, -8, HANG); }
  put(MERCH.x, MERCH.y, MERCH.z, "polished_blackstone_button|facing_direction=1"); put(MERCH.x, F, MERCH.z, colour("p")); for (const d of [-2, 2]) put(MERCH.x + d, F + 1, MERCH.z, "end_rod|facing_direction=1"); put(CX - 15, F + 1, -9, "cake"); put(CX - 13, F + 1, -9, "cake"); put(CX - 17, F + 1, -9, STAND); for (const u of [-14, -16]) P(u, F, -7, "barrel|facing_direction=1,open_bit=false");
  // Behind the stage: a corridor round the big screen into the group's rooms
  const S = STAGE.half, Z = SITE.z2 - 1; B(-S, T + 1, WALL.z + 1, S, T + 7, Z, DARK); B(-S + 1, T + 1, WALL.z + 1, S - 1, T + 5, Z - 1, "air"); for (const s of [-1, 1]) { B(s * 19, T + 1, WALL.z, s * 19, T + 3, WALL.z, "air"); B(s * 20, F, WALL.z, s * 20, T + 7, WALL.z, DARK); B(s * 19, T + 4, WALL.z, s * 19, T + 7, WALL.z, DARK); B(s * 10, T + 1, WALL.z + 1, s * 10, T + 5, Z - 1, "white_concrete"); B(s * 10, T + 1, 39, s * 10, T + 2, 40, "air"); B(s * 11, T, WALL.z + 1, s * 19, T, Z - 1, "stripped_oak_log|pillar_axis=x"); }
  B(-9, T, WALL.z + 1, 9, T, Z - 1, "white_wool"); for (let u = -16; u <= 16; u += 4) P(u, T + 6, 40, colour("w"));
  OWN.forEach((k, i) => { const u = 8 - 4 * i, c = colour(k); B(u - 1, T + 2, Z, u + 1, T + 4, Z, "light_blue_stained_glass"); for (const a of [-1, 1]) { P(u + a, T + 4, Z, colour("w")); } P(u, T + 1, Z - 1, "quartz_block"); P(u, T + 1, Z - 3, stair("n", "crimson")); P(u + 1, T + 1, Z - 1, c); if (i % 2 === 0) P(u + 1, T + 2, Z - 1, STAND); }); // five mirrors, each with a table in the member's colour
  // Left a wardrobe, right a place to rest and practise
  for (let q = 0; q < 6; q++) { const c = ["pink", "yellow", "light_blue", "lime", "purple", "white"][q]; B(12 + q, T + 1, Z - 1, 12 + q, T + 2, Z - 1, `${c}_wool`); } B(12, T + 3, Z - 1, 17, T + 3, Z - 1, "smooth_quartz"); for (const u of [12, 14, 16]) P(u, T + 1, WALL.z + 1, "barrel|facing_direction=1,open_bit=false");
  for (let u = -17; u <= -13; u++) P(u, T + 1, Z - 1, stair("s", "crimson")); P(-12, T + 1, Z - 1, "jukebox"); P(-18, T + 1, Z - 1, "bookshelf"); P(-15, T + 1, Z - 3, "quartz_block"); P(-15, T + 2, Z - 3, "cake"); for (const u of [-12, -13]) P(u, T + 1, WALL.z + 1, "noteblock");
  return (made = { name: "Concert", view: [CX + 0.5, F, -8.5], look: [CX, G + 10, 36], ground, wet, ...done() });
}
const mod = (a, n) => ((a % n) + n) % n;
