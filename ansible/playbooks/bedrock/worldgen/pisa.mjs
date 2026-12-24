// The Leaning Tower of Pisa at one and a half times its real size, on the Piazza dei Miracoli with the cathedral and the baptistery.
// h counts from the lawn (h 0 is the ground people walk on). The tower leans south (+z), as the real one does: each layer is a
// little further south than the one below, so its floors stay level to walk on.
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const GROUND = 69, SITE = { x1: -1108, z1: -74, x2: -952, z2: 22 }, LAWN = [-1096, -62, -964, 10], LOW = -14, HIGH = 96;
export const TOWER = { x: -982, z: -30 }, LEAN = 0.096, FLOORS = [17, 25, 33, 41, 49, 57, 65]; // five and a half degrees, as at its worst in 1990
export const DUOMO = { x: -1052, z: -26 }, BAPTISTERY = { x: -1078, z: -26 }, HUT = [-1034, -57, -1026, -49];
const G = GROUND, W = SITE.x2 - SITE.x1 + 1, D = SITE.z2 - SITE.z1 + 1, H = HIGH - LOW + 1;
const MARBLE = "smooth_quartz", GREY = "light_gray_concrete", PILLAR = "quartz_pillar|pillar_axis=y", TRIM = "polished_diorite", PATH = "polished_andesite", LAMP = "sea_lantern", STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", BARS = "iron_bars", ROOF = "stone";
const STEPS = [0, 17, 33, 49, 65, 78]; export const off = (h) => Math.round((STEPS.findLast((s) => h >= s) ?? 0) * LEAN); // whole storeys move, where the stair is on the west side: there it runs south, with the lean
const PER = 16; // the stair climbs two storeys a turn
const turnOf = (u, w) => ((Math.atan2(w, -u) / (2 * Math.PI)) % 1 + 1) % 1; // 0 at the west side, where the door is, then by the south
// How high the stair is at this place in the wall, for the turn that passes h: undefined where there is none
export const stairAt = (u, w, h) => { const t = turnOf(u, w); for (let n = 0; n < 5; n++) { const s = Math.round((t + n) * PER * 2) / 2; if (s > 65) return undefined; if (h >= Math.floor(s) && h <= s + 4) return s; } return undefined; };

function tower(put) {
  const spoke = (r, t, n, half) => { const d = (((t * n) % 1) + 1) % 1; return Math.min(d, 1 - d) * ((2 * Math.PI * r) / n) <= half; }; // on one of n marks round a circle
  for (let h = 0; h <= 79; h++) for (let w = -14; w <= 14; w++) for (let u = -14; u <= 14; u++) {
    const r = Math.hypot(u, w), t = turnOf(u, w); let b; const set = (q) => { b = q; }, storey = FLOORS.findLastIndex((f) => h >= f), up = storey < 0 ? h : h - FLOORS[storey];
    if (r > 12.9) continue;
    if (h <= 65) {
      if (FLOORS.includes(h)) set(r > 12 ? TRIM : MARBLE); // each floor stands out as a cornice
      else if (h === 0) set(PATH);
      else if (storey < 0) { if (r <= 10.9) set(h % 5 === 0 ? GREY : MARBLE); else if (r <= 12.1 && (h >= 14 || spoke(11.5, t, 15, 0.7))) set(h >= 14 ? MARBLE : PILLAR); else if (r <= 12.1) set(h >= 12 && spoke(11.5, t, 15, 1.6) ? MARBLE : "air"); }
      else { if (r <= 9.3) set(MARBLE); else if (r > 11.1 && r <= 12.3) set(up >= 6 ? MARBLE : spoke(11.7, t, 24, 0.62) ? PILLAR : up === 1 ? BARS : up === 5 && spoke(11.7, t, 24, 1.1) ? MARBLE : "air"); else set("air"); }
      if (r < 4.6 && h > 0 && h < 65) set("air"); if (h === 65 && r < 4.6) set("glass"); // hollow in the middle
      if (r >= 5.6 && r < 8.3) { const s = stairAt(u, w, h); if (s !== undefined && h > 0) set(h <= Math.floor(s) ? "smooth_stone" : h === Math.floor(s) + 1 && s % 1 ? "smooth_stone_slab|minecraft:vertical_half=bottom" : h > s ? "air" : MARBLE); if (s !== undefined && h === Math.floor(s) + 4 && h < 64 && spoke(7, t, 6, 0.5) && r > 6.4 && r < 7.6) set(LAMP); }
      for (const [k, f] of FLOORS.slice(0, 6).entries()) { const at = (f / PER) % 1, d = Math.abs(((t - at + 1.5) % 1) - 0.5) * 2 * Math.PI * r; if (r >= 8 && r < 9.8 && d <= 1.2 && h > f && h <= f + 3) set("air"); if (r >= 10 && h === f + 5 && Math.abs(r - 10) < 0.6 && spoke(10, t, 8, 0.5) && k >= 0) set("air"); }
      if (h >= 1 && h <= 4 && u < 0 && w <= 0 && w >= -2) set(h === 4 && w !== -1 ? MARBLE : "air"); // the door, from the west into the middle
      if (h >= 1 && h <= 3 && r < 8.3 && u < -4 && w >= -2 && w <= 1) set("air"); // and from there to the foot of the stair
    } else {
      const v = h - 65; if (r <= 12.3 && r > 11.1) set(v === 1 ? BARS : "air"); else set("air");
      if (r <= 9.2 && r > 8 && v <= 12) { const arch = spoke(8.6, t, 8, v >= 7 ? 0.6 : 1.7); set(v <= 7 && arch ? "air" : v % 4 === 0 ? GREY : MARBLE); }
      if (v === 13 && r <= 9.9) set(TRIM); if (v === 14) set(r <= 9.9 && r > 9 ? "sandstone_wall" : "air"); if (v === 13 && r < 1) set(LAMP);
    }
    if (b) put(TOWER.x + u, h, TOWER.z + w + off(h), b);
  }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI, u = Math.round(-Math.cos(a) * 8.6), w = Math.round(Math.sin(a) * 8.6); put(TOWER.x + u, 72, TOWER.z + w + off(72), "bell|attachment=hanging,direction=0,toggle_bit=false"); put(TOWER.x + u, 73, TOWER.z + w + off(73), MARBLE); }
  { const z = TOWER.z + off(79); for (let h = 79; h <= 89; h++) put(TOWER.x, h, z, BARS); for (let i = 1; i <= 7; i++) for (let j = 0; j < 5; j++) put(TOWER.x + i, 89 - j, z, (i === 4 && j > 0 && j < 4) || (j === 2 && i > 1 && i < 7) ? "white_wool" : "red_wool"); } // Pisa's flag
  for (const f of FLOORS) for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * 2 * Math.PI, u = Math.round(-Math.cos(a) * 10), w = Math.round(Math.sin(a) * 10); put(TOWER.x + u, f + 1, TOWER.z + w + off(f + 1), STAND); }
  for (const h of [0]) for (const [u, w] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) put(TOWER.x + u, h, TOWER.z + w, LAMP);
}

/* ---- The cathedral. a runs from the front (west) to the apse, c is the distance from its axis ---- */
const roofs = (a, c) => { const d = Math.abs(c); let h = -1; const top = (v) => { h = Math.max(h, v); };
  if (a >= 0 && a <= 40) { if (d <= 5) top(19 + Math.floor((5 - d) * 0.8)); else if (d <= 10) top(12 + Math.floor((10 - d) * 0.5)); } // nave and aisles
  if (a >= 26 && a <= 38 && d <= 20) top(16 + Math.floor((6 - Math.abs(a - 32)) * 0.7)); // transept
  { const r = Math.hypot(a - 32, c); if (r <= 6.6) top(22 + Math.floor(9 * Math.sqrt(1 - (r / 6.7) ** 2))); } // dome
  { const r = Math.hypot(a - 40, c); if (a >= 40 && r <= 7.4) top(10 + Math.floor(6 * Math.sqrt(1 - (r / 7.5) ** 2))); } // apse
  return h; };
function cathedral(put) {
  const X = DUOMO.x, Z = DUOMO.z, near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let c = -21; c <= 21; c++) for (let a = 0; a <= 48; a++) { const t = roofs(a, c); if (t < 0) continue; const low = Math.min(...near.map(([i, j]) => roofs(a + i, c + j))), wall = low < 0;
    put(X + a, 0, Z + c, (Math.floor(a / 2) + Math.floor(c / 2)) % 2 ? TRIM : PATH);
    for (let h = 1; h <= t; h++) { const shell = wall || h >= t || h > low - 1, dome = Math.hypot(a - 32, c) <= 6.6 && h > 21; put(X + a, h, Z + c, !shell ? "air" : dome ? GREY : h === t ? ROOF : h % 4 === 0 ? GREY : MARBLE); }
    if (wall && a > 1 && ((a + (Math.abs(c) > 10 ? c : 0)) % 4 + 4) % 4 === 2 && t > 8) for (let h = 5; h <= 7; h++) put(X + a, h, Z + c, "glass_pane"); }
  // Arcades between nave and aisles, and the nave's upper walls with their windows
  for (const s of [-5, 5]) for (let a = 1; a <= 25; a++) { for (let h = 1; h <= 18; h++) { const col = a % 4 === 0; put(X + a, h, Z + s, h <= 7 ? (col ? PILLAR : "air") : h === 8 && !col && a % 4 !== 2 ? MARBLE : h === 8 && !col ? "air" : h >= 15 && h <= 16 && a % 4 === 2 ? "glass_pane" : h % 4 === 0 ? GREY : MARBLE); } }
  // The front: rows of little columns over three doors
  for (let c = -10; c <= 10; c++) { const t = roofs(0, c); for (let h = 1; h <= t; h++) { const row = h > 9 && h < t && (h - 10) % 4 !== 3; put(X - 1, h, Z + c, row ? (c % 2 ? "air" : PILLAR) : h > 9 ? TRIM : Math.abs(c) % 4 === 2 ? PILLAR : "air"); } }
  const door = (a1, c1, a2, c2, h) => { for (let a = a1; a <= a2; a++) for (let c = c1; c <= c2; c++) for (let q = 1; q <= h; q++) put(X + a, q, Z + c, "air"); }; door(-1, -1, 0, 1, 5); door(-1, -7, 0, -7, 3); door(-1, 7, 0, 7, 3); door(31, -20, 33, -20, 4); door(31, 20, 33, 20, 4);
  for (let a = 1; a <= 38; a++) put(X + a, 1, Z, "red_carpet"); for (let a = 5; a <= 23; a += 2) for (const s of [-1, 1]) for (let c = 2; c <= 3; c++) put(X + a, 1, Z + s * c, "spruce_stairs|weirdo_direction=1,upside_down_bit=false");
  for (let c = -2; c <= 2; c++) { put(X + 41, 1, Z + c, TRIM); put(X + 42, 1, Z + c, TRIM); } put(X + 42, 2, Z, "gold_block"); for (const c of [-2, 2]) put(X + 42, 2, Z + c, STAND);
  for (let h = 11; h <= 29; h++) put(X + 32, h, Z, "iron_chain|pillar_axis=y"); put(X + 32, 10, Z, HANG); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(X + 32 + i, 11, Z + j, "gold_block"); put(X + 32 + i, 10, Z + j, HANG); } // the lamp whose swing set Galileo thinking
  for (let a = 4; a <= 24; a += 4) for (const c of [-8, 8]) put(X + a - 1, 0, Z + c, LAMP); for (const c of [-15, 15]) put(X + 32, 0, Z + c, LAMP); for (const a of [10, 20]) put(X + a, 0, Z, LAMP); put(X + 44, 0, Z, LAMP);
}

/* ---- The baptistery: round, with a dome of tiles on the side to the sea and of lead on the other ---- */
function baptistery(put) {
  const X = BAPTISTERY.x, Z = BAPTISTERY.z, top = (r) => (r > 14.6 ? -1 : r > 12.6 ? 19 : 20 + Math.floor(15 * Math.sqrt(Math.max(0, 1 - (r / 12.7) ** 2))));
  for (let w = -15; w <= 15; w++) for (let u = -15; u <= 15; u++) { const r = Math.hypot(u, w), t = top(r); if (t < 0) continue; const low = Math.min(top(r + 1), top(r + 1.4)), a = Math.atan2(w, u), rib = Math.abs(Math.sin(a * 10)) < 0.35; put(X + u, 0, Z + w, r > 13.4 ? MARBLE : Math.floor(r / 2) % 2 ? TRIM : PATH);
    for (let h = 1; h <= t; h++) { const shell = r > 12.6 || h >= t || h > low - 1; put(X + u, h, Z + w, !shell ? "air" : r > 12.6 ? (r > 13.6 && h < 19 ? (h >= 11 && h <= 15 ? (rib ? PILLAR : "air") : h < 9 && !rib ? "air" : h % 5 === 0 ? GREY : MARBLE) : h % 5 === 0 ? GREY : MARBLE) : u < 0 ? "brick_block" : GREY); } }
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * 2 * Math.PI, u = Math.round(Math.cos(a) * 9), w = Math.round(Math.sin(a) * 9); for (let h = 1; h <= 9; h++) put(X + u, h, Z + w, PILLAR); put(X + u, 10, Z + w, STAND); }
  for (let w = -3; w <= 3; w++) for (let u = -3; u <= 3; u++) { const r = Math.hypot(u, w); if (r > 3.3) continue; put(X + u, 1, Z + w, r > 2.3 ? TRIM : "water"); } put(X, 1, Z, PILLAR); put(X, 2, Z, PILLAR); put(X, 3, Z, STAND); // the font
  for (const s of [-1, 1]) for (let i = 12; i <= 15; i++) for (let w = -1; w <= 1; w++) for (let h = 1; h <= 5; h++) if (Math.hypot(i, w) <= 14.6) put(X + s * i, h, Z + w, "air"); for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * Math.PI; put(X + Math.round(Math.cos(a) * 6), 0, Z + Math.round(Math.sin(a) * 6), LAMP); }
  for (let h = 35; h <= 37; h++) put(X, h, Z, h === 35 ? GREY : h === 36 ? "gold_block" : STAND);
}

let made;
export function pisa() {
  if (made) return made;
  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), at = (x, h, z) => ((h - LOW) * D + z - SITE.z1) * W + x - SITE.x1, inside = (x, h, z) => x >= SITE.x1 && x <= SITE.x2 && z >= SITE.z1 && z <= SITE.z2 && h >= LOW && h <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, h, z, b) => { if (!inside(x, h, z)) throw new Error(`outside the site: ${x} ${h} ${z}`); grid[at(x, h, z)] = id(b); }, get = (x, h, z) => (inside(x, h, z) ? names[grid[at(x, h, z)]] : "");
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("pisa.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i},${z}`, parseInt(v.replace("~", "")) - G));
  // The lawn, level, running out into the meadow over twelve blocks
  const paths = [[-1064, -28, -1053, -24], [-1003, -28, -996, -24], [-1096, -28, -1093, -24], [-1022, -50, -1018, -46], [-1098, 8, -964, 10]];
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) {
    const far = Math.max(LAWN[0] - x, x - LAWN[2], LAWN[1] - z, z - LAWN[3], 0) / 12; if (far >= 1) continue; const g = land.get(`${x},${z}`), h = Math.round(g * far * far * (3 - 2 * far)); if (far && h === g) continue;
    for (let q = Math.max(LOW, Math.min(g, h - 1) ); q < h; q++) put(x, q, z, "dirt"); put(x, h, z, "grass_block"); for (let q = h + 1; q <= Math.max(g + 18, h + 1); q++) if (q <= HIGH) put(x, q, z, "air");
    if (!far && paths.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d)) put(x, 0, z, PATH);
    if (!far && get(x, 0, z) === "grass_block") { const near = Math.hypot(x - TOWER.x, z - TOWER.z); if (near < 15.5) put(x, 0, z, "smooth_stone"); else if ((x + 1100) % 14 === 3 && (z + 70) % 14 === 6) { put(x, 1, z, "sandstone_wall"); put(x, 2, z, STAND); } }
  }
  const clear = (x1, z1, x2, z2, top) => { for (let h = 1; h <= top; h++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, h, z, "air"); };
  clear(DUOMO.x - 3, DUOMO.z - 21, DUOMO.x + 48, DUOMO.z + 21, 3); clear(BAPTISTERY.x - 15, BAPTISTERY.z - 15, BAPTISTERY.x + 15, BAPTISTERY.z + 15, 3); clear(TOWER.x - 14, TOWER.z - 14, TOWER.x + 14, TOWER.z + 16, 3);
  cathedral(put); baptistery(put); tower(put);
  // The ticket office, with the hidden way to the station under its floor
  { const [x1, z1, x2, z2] = HUT; for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const edge = x === x1 || x === x2 || z === z1 || z === z2, far = Math.min(z - z1, z2 - z); put(x, 0, z, edge ? MARBLE : TRIM); for (let h = 1; h <= 9; h++) put(x, h, z, h <= 4 && edge ? (h === 4 ? GREY : MARBLE) : h === 4 + far + 1 && h < 10 ? "brick_block" : (x === x1 || x === x2) && h > 4 && h <= 4 + far ? MARBLE : "air"); }
    const m = (x1 + x2) >> 1; for (let h = 1; h <= 3; h++) for (let x = m; x <= m + 1; x++) put(x, h, z2, "air"); for (const x of [x1, x2]) for (const z of [z1 + 3, z2 - 3]) put(x, 2, z, "glass_pane"); put(x1 + 1, 1, z1 + 1, STAND); put(x2 - 1, 1, z1 + 1, STAND); put(x2 - 1, 1, z2 - 1, "bookshelf"); }
  const from = [SITE.x1, G + LOW, SITE.z1], placed = gridBoxes(grid, names, [W, H, D], from); placed.boxes.sort((a, b) => (a[6] === "water") - (b[6] === "water"));
  const cells = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x, y - G, z) || undefined; } };
  return (made = { name: "Leaning Tower of Pisa", view: [-1005.5, G + 1, 9.5], look: [TOWER.x, G + 40, TOWER.z], cells, get, grid, names, size: [W, H, D], from, ...placed });
}
