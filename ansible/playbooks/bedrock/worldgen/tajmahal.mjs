// The Taj Mahal at full size: the mausoleum on its marble plinth beside the river, which runs north of it as the Yamuna does, the
// mosque and its twin, the water garden to the south and the great gate. x and z count from the middle of the dome, h from the
// garden's lawn (h 0 is the ground people walk on). Nearly everything is the same on all four sides, so it is built that way.
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const GROUND = 64, ORIGIN = { x: -930, z: -198 }, PLINTH = 6, ROOF = 31, GATE = 126; // GATE: how far south the middle of the great gate is
const RX = 70, NORTH = 53, SOUTH = 137, LOW = -20, HIGH = 78, W = 2 * RX + 1, D = NORTH + SOUTH + 1, H = HIGH - LOW + 1, O = ORIGIN, G = GROUND, P = PLINTH;
const WHITE = "smooth_quartz", BRICK = "quartz_bricks", INLAY = "chiseled_quartz_block|pillar_axis=y", GREY = "polished_diorite", BLACK = "polished_blackstone", RED = "smooth_red_sandstone", CUT = "cut_red_sandstone", ROUGH = "red_sandstone", GOLD = "gold_block", LAMP = "sea_lantern", STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", LADDER = "ladder|facing_direction=3", LEAVES = "spruce_leaves|persistent_bit=true";
const mix = (table, y) => { if (y < table[0][0] || y > table.at(-1)[0]) return -1; const i = Math.max(1, table.findIndex(([a]) => a >= y)), [a, p] = table[i - 1], [b, q] = table[i]; return p + ((q - p) * (y - a)) / (b - a || 1); };
const ONION = [[0, 0.83], [0.1, 0.94], [0.25, 1], [0.4, 0.97], [0.55, 0.84], [0.68, 0.62], [0.8, 0.38], [0.9, 0.2], [1, 0.06]]; // an onion dome: height and radius, both from 0 to 1
const arch = (a, h, half, top) => Math.abs(a) <= half && h <= top - Math.round((Math.abs(a) / half) ** 2 * half * 0.75); // pointed at the top
export const MINARET = 45, HALF = 28; // the minarets' distance from the middle, and half the mausoleum's width
const body = (x, z, s = 0) => { const a = Math.abs(x) + s, b = Math.abs(z) + s; return a <= HALF && b <= HALF && a + b <= 2 * HALF - 8; }; // a square without its corners

let made;
export function tajmahal() {
  if (made) return made;
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), i3 = (x, h, z) => ((h - LOW) * D + z + NORTH) * W + x + RX, inside = (x, h, z) => Math.abs(x) <= RX && z >= -NORTH && z <= SOUTH && h >= LOW && h <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, h, z, b) => { if (!inside(x, h, z)) throw new Error(`outside the site: ${x} ${h} ${z}`); grid[i3(x, h, z)] = id(b); }, get = (x, h, z) => (inside(x, h, z) ? names[grid[i3(x, h, z)]] : "");
  const box = (x1, h1, z1, x2, h2, z2, b) => { for (let h = h1; h <= h2; h++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, h, z, b); };
  const four = (x, h, z, b) => { put(x, h, z, b); put(-z, h, x, b); put(-x, h, -z, b); put(z, h, -x, b); };
  const dome = (X, h0, Z, r, tall, b, tip = GOLD) => { for (let h = 0; h <= tall; h++) { const q = r * mix(ONION, h / tall), k = Math.ceil(q); for (let z = -k; z <= k; z++) for (let x = -k; x <= k; x++) if (Math.hypot(x, z) <= q) put(X + x, h0 + h, Z + z, b); } for (let h = 1; h <= Math.max(2, Math.round(r / 2.2)); h++) put(X, h0 + tall + h, Z, tip); };
  const kiosk = (X, h0, Z, r, tall, b, cap) => { const k = Math.ceil(r) + 1; for (let z = -k; z <= k; z++) for (let x = -k; x <= k; x++) { const q = Math.hypot(x, z); if (q > r + 0.8) continue; put(X + x, h0, Z + z, b); put(X + x, h0 + tall, Z + z, b); if (q <= r && q > r - 1) for (let h = 1; h < tall; h++) if (Math.abs(Math.sin(4 * Math.atan2(z, x))) < 0.5) put(X + x, h0 + h, Z + z, b); } dome(X, h0 + tall + 1, Z, r * 0.95, Math.round(r * 1.7), cap ?? b); }; // a small open pavilion: a chhatri

  /* ---- Ground: a red terrace on the river, the garden in front of it, a wall around ---- */
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("tajmahal.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i - O.x},${z - O.z}`, [parseInt(v.replace("~", "")) - G, v[0] === "~"]));
  for (let z = -NORTH; z <= SOUTH; z++) for (let x = -RX; x <= RX; x++) {
    const [g, wet] = land.get(`${x},${z}`), terrace = z <= 50, edge = Math.abs(x) >= RX - 1 || z <= -NORTH + 1 || z >= SOUTH - 1, low = Math.max(LOW, wet ? g - 9 : g);
    if (low < 0) box(x, low, z, x, -1, z, terrace || edge ? ROUGH : "dirt"); put(x, 0, z, terrace ? (x % 8 && z % 8 ? RED : CUT) : "grass_block"); box(x, 1, z, x, Math.max(6, Math.min(HIGH, g + 20)), z, "air");
    if (edge) box(x, 0, z, x, terrace && z < 0 ? 1 : 4, z, (x + z) % 6 === 0 ? CUT : RED); if (edge && !(terrace && z < 0) && (x + z) % 2) put(x, 5, z, "red_sandstone_wall");
  }
  /* ---- Garden: canals that cross in a raised tank, paths, cypresses ---- */
  const flat = (x1, z1, x2, z2, b) => box(x1, 0, z1, x2, 0, z2, b), Z1 = 53, Z2 = GATE - 10, MID = (Z1 + Z2) >> 1;
  flat(-8, 51, 8, Z2 + 4, RED); flat(-66, MID - 6, 66, MID + 6, RED);
  flat(-3, Z1, 3, Z2, WHITE); flat(-64, MID - 2, 64, MID + 2, WHITE); box(-2, -1, Z1 + 1, 2, -1, Z2 - 1, "prismarine"); box(-63, -1, MID - 1, 63, -1, MID + 1, "prismarine"); flat(-2, Z1 + 1, 2, Z2 - 1, "water"); flat(-63, MID - 1, 63, MID + 1, "water");
  box(-10, 0, MID - 10, 10, 1, MID + 10, WHITE); box(-8, 1, MID - 8, 8, 1, MID + 8, "water"); box(-8, 0, MID - 8, 8, 0, MID + 8, "prismarine"); for (const s of [-1, 1]) for (let a = -9; a <= 9; a++) { put(a, 1, MID + s * 10, "smooth_quartz_stairs|weirdo_direction=" + (s > 0 ? 3 : 2) + ",upside_down_bit=false"); put(s * 10, 1, MID + a, "smooth_quartz_stairs|weirdo_direction=" + (s > 0 ? 1 : 0) + ",upside_down_bit=false"); }
  for (const s of [-1, 1]) flat(s * 9 - (s < 0 ? 3 : 0), Z1, s * 9 + (s > 0 ? 3 : 0), Z2, "grass_block");
  const tree = (x, z, tall, r) => { put(x, 1, z, "spruce_log|pillar_axis=y"); for (let h = 2; h <= tall; h++) { const q = h === tall ? 0.4 : r * (1 - Math.max(0, h - 3) / tall); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) <= q) put(x + i, h, z + j, LEAVES); } };
  for (let z = Z1 + 3; z <= Z2 - 2; z += 6) if (Math.abs(z - MID) > 12) for (const s of [-1, 1]) tree(s * 11, z, 7, 1.5);
  for (const s of [-1, 1]) for (let x = 20; x <= 60; x += 10) for (const t of [-1, 1]) tree(s * x, MID + t * 9, 6, 1.5);
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { const x = s * (24 + i * 6), z = MID + t * (15 + j * 2); if (z > Z2 || z < Z1 || get(x, 0, z) !== "grass_block") continue; put(x, 1, z, ["poppy", "oxeye_daisy", "cornflower"][(i + j) % 3]); }
  for (let z = Z1; z <= Z2; z += 10) for (const s of [-1, 1]) for (const x of [7, 40]) if (get(s * x, 1, z) === "air" && Math.abs(z - MID) > 3) { put(s * x, 1, z, "red_sandstone_wall"); put(s * x, 2, z, STAND); }

  /* ---- The plinth, with the way up on the garden side ---- */
  box(-49, 1, -49, 49, P, 49, WHITE); for (const s of [-1, 1]) for (let a = -49; a <= 49; a++) for (let h = 1; h <= P; h++) { const b = h === P || h === 1 ? BRICK : (a % 8 === 0 ? WHITE : h === 5 || h === 2 ? GREY : BRICK); put(a, h, s * 49, b); put(s * 49, h, a, b); }
  for (let z = -48; z <= 48; z++) for (let x = -48; x <= 48; x++) if (!body(x, z, -1)) put(x, P, z, (Math.floor(x / 2) + Math.floor(z / 2)) % 2 ? WHITE : GREY);
  for (let a = -49; a <= 49; a++) for (const s of [-1, 1]) { put(a, P + 1, s * 49, a % 7 ? "diorite_wall" : WHITE); put(s * 49, P + 1, a, a % 7 ? "diorite_wall" : WHITE); }
  box(-3, P + 1, 49, 3, P + 1, 49, "air"); for (let k = 0; k < P; k++) { const z = 49 - k; box(-3, P - k, z + 0, 3, P - k, z, WHITE); } // cut into the plinth, so that it stays off the garden
  for (let k = 0; k < P; k++) { const z = 49 - (P - 1 - k) + 0, h = P - (z - (49 - P + 1)); box(-3, h, z, 3, h, z, "smooth_quartz_stairs|weirdo_direction=3,upside_down_bit=false"); box(-3, h + 1, z, 3, P + 3, z, "air"); }

  /* ---- The mausoleum ---- */
  for (let z = -HALF; z <= HALF; z++) for (let x = -HALF; x <= HALF; x++) if (body(x, z)) { for (let h = P + 1; h <= ROOF; h++) put(x, h, z, h === ROOF || h === P + 1 ? GREY : WHITE); if (!body(x, z, 1)) put(x, ROOF + 1, z, WHITE); }
  const face = (a, h, d, b) => { four(a, h, d, b); }; // a along the south front, d how far south; the same on the other three
  for (let a = -10; a <= 10; a++) for (let d = 24; d <= HALF + 1; d++) for (let h = P + 1; h <= ROOF + 5; h++) { // the great portals, a little in front of and above the walls
    const frame = Math.abs(a) >= 8 || h >= ROOF + 3, hole = arch(a, h - P, 6, 22) && d > 24; face(a, h, d, hole ? "air" : d === 24 && arch(a, h - P, 6, 22) ? GREY : d === HALF + 1 && Math.abs(a) === 7 && h < ROOF + 3 ? INLAY : d === HALF + 1 && h === ROOF + 3 && Math.abs(a) < 8 ? INLAY : frame && (Math.abs(a) === 10 || h === ROOF + 5) ? BRICK : WHITE); }
  for (const s of [-1, 1]) { for (let h = ROOF + 6; h <= ROOF + 8; h++) face(s * 10, h, HALF + 1, WHITE); face(s * 10, ROOF + 9, HALF + 1, GOLD); }
  for (const s of [-1, 1]) for (const [f, top] of [[P + 1, 10], [P + 14, 10]]) for (let a = -4; a <= 4; a++) for (let h = 0; h <= 11; h++) for (let d = HALF - 2; d <= HALF; d++) { const hole = arch(a, h, 2, top - 1); if (hole) face(s * 15 + a, f + h, d, d > HALF - 2 ? "air" : "light_gray_concrete"); else if (d === HALF && (Math.abs(a) === 4 || h === 11) && f + h < ROOF) face(s * 15 + a, f + h, d, GREY); } // two rows of niches
  for (const f of [P + 1, P + 14]) for (let k = -2; k <= 2; k++) for (let h = 0; h <= 9; h++) if (arch(k, h, 2, 9)) for (let e = 0; e <= 1; e++) { const x = 24 + k - e, z = 24 - k - e; if (body(x, z)) four(x, f + h, z, "air"); if (body(x + 1, z)) four(x + 1, f + h, z, "air"); } // and on the cut corners
  // Doors in the portals, and passages to the tomb chamber
  for (let a = -2; a <= 2; a++) for (let h = 1; h <= 6; h++) if (arch(a, h, 2, 6)) for (let d = 8; d <= 24; d++) four(a, P + h, d, "air");
  for (let d = 8; d <= 25; d++) for (let a = -2; a <= 2; a++) four(a, P, d, (a + d) % 2 ? WHITE : BLACK); for (const d of [13, 20]) four(0, P, d, LAMP);
  // The chamber: eight sides, two rows of arches, an inner dome; the cenotaphs behind a marble screen
  for (let z = -11; z <= 11; z++) for (let x = -11; x <= 11; x++) { const a = Math.abs(x), b = Math.abs(z), r = Math.max(a, b, (a + b) / 1.42); if (r > 9.5) continue; const t = 24 + Math.floor(8 * Math.sqrt(Math.max(0, 1 - (Math.hypot(x, z) / 10.6) ** 2))); box(x, P + 1, z, x, t, z, "air"); put(x, P, z, (Math.floor((x + 40) / 2) + Math.floor((z + 40) / 2)) % 2 ? WHITE : BLACK);
    if (r > 8.6 && a > 2 && b > 2) for (const h of [8, 9, 16, 17]) put(x, P + h, z, INLAY);
    if (r <= 5.4 && r > 4.5 && !(a <= 1 && z > 0)) { box(x, P + 1, z, x, P + 2, z, "diorite_wall"); } }
  box(-1, P + 1, -1, 0, P + 1, 1, WHITE); put(-1, P + 2, 0, INLAY); put(0, P + 2, 0, INLAY); box(-3, P + 1, -1, -3, P + 1, 1, WHITE); box(-3, P + 2, -1, -3, P + 2, 0, INLAY); // Mumtaz Mahal in the very middle, Shah Jahan beside her
  { const t = 24 + Math.floor(8 * Math.sqrt(1 - (Math.hypot(2, 2) / 10.6) ** 2)); for (const [x, z] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) put(x, t, z, HANG); } for (const [x, z] of [[6, 6], [-6, 6], [6, -6], [-6, -6]]) { put(x, P, z, LAMP); } for (const [x, z] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) put(x, P + 1, z, STAND);
  // Four corner rooms and the way round between them
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (Math.abs(x) + Math.abs(z) <= 6) { box(s * 16 + x, P + 1, t * 16 + z, s * 16 + x, P + 8, t * 16 + z, "air"); put(s * 16 + x, P, t * 16 + z, (x + z) % 2 ? WHITE : GREY); if (!x && !z) { put(s * 16, P, t * 16, LAMP); put(s * 16, P + 8, t * 16, HANG); } }
  for (let a = -13; a <= 13; a++) for (let d = 15; d <= 17; d++) for (let h = 1; h <= (d === 16 ? 5 : 4); h++) four(a, P + h, d, "air"); for (let a = -13; a <= 13; a++) for (let d = 15; d <= 17; d++) if (Math.abs(a) > 2) four(a, P, d, WHITE); for (const a of [-7, 7]) four(a, P, 16, LAMP);
  // Drum, dome, four pavilions
  for (let z = -13; z <= 13; z++) for (let x = -13; x <= 13; x++) { const r = Math.hypot(x, z); if (r <= 10.6) box(x, ROOF + 1, z, x, ROOF + 8, z, r > 9 ? WHITE : "stone"); if (r <= 11.4 && r > 9) { put(x, ROOF + 7, z, INLAY); put(x, ROOF + 8, z, WHITE); } }
  for (let z = -10; z <= 10; z++) for (let x = -10; x <= 10; x++) { const r = Math.hypot(x, z); if (r < 9.5) { const t = 24 + Math.floor(8 * Math.sqrt(Math.max(0, 1 - (r / 10.6) ** 2))); if (t > ROOF) box(x, ROOF, z, x, Math.max(ROOF, t), z, get(x, t, z) === "air" ? "air" : WHITE); } }
  dome(0, ROOF + 9, 0, 12.6, 26, WHITE); for (let z = -13; z <= 13; z++) for (let x = -13; x <= 13; x++) { const r = Math.hypot(x, z); if (r < 1.5) put(x, ROOF + 9 + 25, z, GOLD); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) { kiosk(s * 18, ROOF + 1, t * 18, 4, 6, WHITE); }
  // Lanterns on the plinth and round the roof
  for (const s of [-1, 1]) for (const a of [-36, -12, 12, 36]) { for (const [x, z] of [[a, s * 38], [s * 38, a]]) { put(x, P + 1, z, STAND); } }

  /* ---- Minarets: a ladder inside each, three balconies, a pavilion on top ---- */
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const X = s * MINARET, Z = t * MINARET;
    for (let h = P + 1; h <= 46; h++) { const r = h < 20 ? 3.3 : h < 33 ? 3 : 2.9, ring = [19, 32, 45].includes(h); for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) { const q = Math.hypot(x, z); if (q <= (ring ? 4.3 : r)) put(X + x, h, Z + z, h > 45 ? "air" : Math.abs(x) <= 1 && Math.abs(z) <= 1 && !ring ? "air" : ring && q > 3.3 ? GREY : h % 6 === 0 ? BRICK : WHITE); } }
    for (let h = P + 1; h <= 45; h++) { put(X, h, Z - 1, LADDER); if ([19, 32, 45].includes(h)) for (const [x, z] of [[-1, 0], [1, 0], [0, 1], [0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) put(X + x, h, Z + z, WHITE); if (h % 9 === 0) put(X + 1, h, Z, LAMP); if (h < 45) put(X, h, Z - 2, WHITE); }
    for (let h = P + 1; h <= P + 2; h++) for (const x of [2, 3]) put(X - s * x, h, Z, "air"); // the door, towards the dome
    for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) { const q = Math.hypot(x, z); if (q > 4.3) continue; put(X + x, 46, Z + z, q > 3.4 ? "diorite_wall" : "air"); for (let h = 47; h <= 50; h++) put(X + x, h, Z + z, q > 2.6 && q <= 3.4 && Math.abs(x) === Math.abs(z) ? WHITE : "air"); if (q > 2.6 && q <= 3.4 && Math.abs(x) === Math.abs(z)) put(X + x, 46, Z + z, WHITE); if (q <= 4) put(X + x, 51, Z + z, WHITE); }
    dome(X, 52, Z, 3.2, 6, WHITE); put(X + 2, 46, Z, STAND); }

  /* ---- The mosque in the west and its twin in the east, in red sandstone ---- */
  for (const s of [-1, 1]) { const X = s * 60, flatTop = 14; for (let z = -22; z <= 22; z++) for (let x = -6; x <= 6; x++) for (let h = 1; h <= flatTop; h++) { const edge = Math.abs(x) === 6 || Math.abs(z) === 22 || h === flatTop; put(X + x, h, z, edge ? (h === flatTop || h === 1 ? CUT : h % 5 === 0 && Math.abs(x) === 6 ? WHITE : RED) : "air"); if (h === 1) put(X + x, 0, z, (x + z) % 2 ? RED : GREY); }
    const F = X - s * 6; for (let a = -7; a <= 7; a++) for (let h = 1; h <= 18; h++) for (const e of [0, 1]) put(F - s * e, h, a, arch(a, h, 4, 13) ? "air" : Math.abs(a) === 5 || h === 16 ? WHITE : RED); for (const c of [-15, 15]) for (let a = -3; a <= 3; a++) for (let h = 1; h <= 10; h++) if (arch(a, h, 3, 9)) put(F, h, c + a, "air");
    for (const [z, r] of [[0, 5], [-14, 4], [14, 4]]) { for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j) <= r * 0.85) box(X + i, flatTop + 1, z + j, X + i, flatTop + 2, z + j, RED); dome(X, flatTop + 3, z, r, Math.round(r * 1.9), WHITE); } for (const z of [-21, 21]) for (const x of [-5, 5]) kiosk(X + x, flatTop, z, 1.3, 4, RED, WHITE); for (const z of [-15, 0, 15]) { put(X, 0, z, LAMP); put(X, flatTop - 1, z, HANG); } for (const z of [-8, 8]) put(X, 0, z, LAMP); }

  /* ---- The great gate: red, framed in white, with a row of eleven small domes on each side; the way to the station is inside ---- */
  { const Z = GATE, half = 17, top = 20; for (let z = -7; z <= 7; z++) for (let x = -half; x <= half; x++) { if (Math.abs(x) + Math.abs(z) > half + 5) continue; for (let h = 1; h <= top; h++) { const hall = Math.abs(x) <= 8 && Math.abs(z) <= 5 && h <= 12; put(x, h, Z + z, hall ? "air" : h === top ? CUT : RED); } put(x, 0, Z + z, Math.abs(x) <= 8 ? RED : CUT); }
    for (const s of [-1, 1]) for (let x = -9; x <= 9; x++) for (let h = 1; h <= top + 4; h++) for (const e of [6, 7, 8]) { const hole = arch(x, h, 5, 16); put(x, h, Z + s * e, hole && (e > 6 || arch(x, h, 2, 5)) ? "air" : Math.abs(x) === 7 || (h === top + 2 && Math.abs(x) < 7) ? WHITE : Math.abs(x) === 8 && h % 2 ? INLAY : RED); }
    for (const s of [-1, 1]) { for (let x = -8; x <= 8; x += 2) { put(x, top + 5, Z + s * 7, RED); put(x, top + 6, Z + s * 7, WHITE); } for (const t of [-1, 1]) kiosk(s * 13, top, Z + t * 4, 2.6, 5, RED, WHITE); }
    flat(-3, Z - 12, 3, Z - 6, RED); flat(-3, Z + 6, 3, SOUTH, RED); box(-3, 1, SOUTH - 1, 3, 5, SOUTH, "air"); for (const x of [-6, 6]) { put(x, 0, Z, LAMP); put(x, 12, Z, HANG); } for (const s of [-1, 1]) put(s * 7, 1, Z + 4, STAND); }

  const from = [O.x - RX, G + LOW, O.z - NORTH];
  const placed = gridBoxes(grid, names, [W, H, D], from); placed.boxes.sort((a, b) => (a[6] === "water") - (b[6] === "water"));
  const cells = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x - O.x, y - G, z - O.z) || undefined; } };
  return (made = { name: "Taj Mahal", view: [O.x + 5.5, G + 1, O.z + Z2 + 2.5], look: [O.x, G + 34, O.z], cells, get, grid, names, size: [W, H, D], from, ...placed });
}
