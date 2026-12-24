// The Great Wall of China on the ridge between the Colosseum and the Taj Mahal: 360 blocks of it, winding up from the meadow in the
// west, with a watchtower at every bend. World coordinates throughout; the enemy is expected from the north (-z).
import { readFileSync } from "node:fs";
import { gridBoxes } from "./colosseum.mjs";
export const SITE = { x1: -799, z1: -114, x2: -397, z2: -30 }, LOW = 52, HIGH = 156;
const FIRST = -770, STEP = 72, COUNT = 6, SWING = 26, MID = -72, R = 6; // towers are 2 R + 1 wide and stand where the wall runs due east
const W = SITE.x2 - SITE.x1 + 1, D = SITE.z2 - SITE.z1 + 1, H = HIGH - LOW + 1, LAST = FIRST + STEP * (COUNT - 1);
const line = (x) => MID - SWING * Math.cos(((Math.min(LAST, Math.max(FIRST, x)) - FIRST) * Math.PI) / STEP);
const BRICK = "stone_bricks", MOSS = "mossy_stone_bricks", OLD = "cracked_stone_bricks", EDGE = "polished_andesite", FLOOR = "polished_andesite", HALF = "stone_brick_slab|minecraft:vertical_half=bottom", LAMP = "lantern|hanging=false", HANG = "lantern|hanging=true", RAIL = "stone_brick_wall", TILE = "deepslate_tiles";
const hash = (x, z, n = 0) => { let h = 2166136261; for (const q of [x, z, n]) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
const noise = (x, z, size, n = 0) => { const a = x / size, b = z / size, i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j), m = (p, q, t) => p + (q - p) * t; return m(m(hash(i, j, n), hash(i + 1, j, n), u), m(hash(i, j + 1, n), hash(i + 1, j + 1, n), u), v); };
const WALK = 2.6, SIDE = 3.7, RISE = 0.45, TALL = 6; // half the way on top, half the wall, how steep the way gets, how high it stands at least

let made;
export function greatwall() {
  if (made) return made;
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL("greatwall.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i},${z}`, parseInt(v.replace("~", ""))));
  const ground = (x, z) => land.get(`${x},${z}`);
  /* ---- The line, a point every quarter block, and how high the way on top is there ---- */
  const pts = []; { let s = 0, m = 0; for (let x = SITE.x1; x <= LAST; x += 0.25) { const z = line(x), q = pts.at(-1); if (q) { const d = Math.hypot(x - q.x, z - q.z); s += d; if (Math.abs(((x - FIRST + STEP / 2 + STEP * 9) % STEP) - STEP / 2) > R + 2 || x < FIRST - R - 2) m += d; } pts.push({ x, z, s, m }); } } // m stands still at a tower, where the way is level
  for (const p of pts) { p.g = 0; const a = pts[Math.max(0, pts.indexOf(p) - 2)], t = Math.atan2(line(p.x + 0.5) - line(p.x - 0.5), 1); for (let d = -4; d <= 4; d++) p.g = Math.max(p.g, ground(Math.round(p.x - Math.sin(t) * d), Math.round(p.z + Math.cos(t) * d)) ?? 0); p.near = a; }
  const on = pts.filter((p) => p.x >= FIRST - R - 2); for (const p of on) { p.h = 0; for (const q of on) p.h = Math.max(p.h, q.g + TALL - RISE * Math.abs(p.m - q.m)); }
  for (const p of pts) if (p.h === undefined) p.h = on[0].h - 0.475 * (on[0].s - p.s); // the ramp up from the meadow
  for (const p of pts) p.h = Math.round(p.h * 2) / 2;
  const towers = Array.from({ length: COUNT }, (_, i) => { const x = FIRST + i * STEP; return { x, z: Math.round(line(x)), y: Math.floor(pts.find((p) => p.x === x).h) }; });
  for (const p of pts) for (const t of towers) if (Math.abs(p.x - t.x) <= R + 2) p.h = t.y;

  const grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]), at = (x, y, z) => ((y - LOW) * D + z - SITE.z1) * W + x - SITE.x1, inside = (x, y, z) => x >= SITE.x1 && x <= SITE.x2 && z >= SITE.z1 && z <= SITE.z2 && y >= LOW && y <= HIGH;
  const id = (b) => { if (!ids.has(b)) { ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, y, z, b) => { if (!inside(x, y, z)) throw new Error(`outside the site: ${x} ${y} ${z}`); grid[at(x, y, z)] = id(b); }, get = (x, y, z) => (inside(x, y, z) ? names[grid[at(x, y, z)]] : "");
  const box = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, y, z, b); };
  const face = (x, y, z) => { const n = noise(x + z * 0.6, y * 1.5 + z * 0.3, 5, 2); return n > 0.7 ? MOSS : n < 0.24 ? OLD : BRICK; };
  const wild = (x) => x > LAST - STEP + R + 2; // the last stretch was never repaired

  /* ---- The wall ---- */
  const spot = (x, z) => { let best, far = 1e9; const from = Math.max(0, (x - SITE.x1 - 14) * 4), to = Math.min(pts.length - 1, (x - SITE.x1 + 14) * 4); for (let i = from; i <= to; i++) { const p = pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < far) { far = d; best = p; } } return [best, Math.sqrt(far)]; };
  const foot = (x, z) => Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => ground(x + i, z + j) ?? ground(x, z)));
  const lamps = [];
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= LAST; x++) {
    const [p, d] = spot(x, z), g = ground(x, z), h = p.h, f = Math.floor(h); if (d > 8.5) continue;
    for (let y = g + 1; y <= Math.min(HIGH, Math.max(g + 22, f + 5)); y++) put(x, y, z, "air"); // trees go
    const top = d <= SIDE ? f : d <= SIDE + 1 ? f - 5 : d <= SIDE + 2 ? f - 11 : -1; if (top < g || (p.x < FIRST - R - 2 && h <= g)) { if (d <= WALK && f <= g) { put(x, g, z, "gravel"); put(x, g - 1, z, "stone"); } continue; } // each eleven blocks down the wall is wider
    const outer = d > WALK - 0.5; for (let y = Math.min(g, foot(x, z)); y <= top; y++) put(x, y, z, outer ? face(x, y, z) : "stone");
    if (d <= WALK) { put(x, f, z, wild(x) && noise(x, z, 4, 3) > 0.6 ? "cobblestone" : BRICK); if (h % 1) put(x, f + 1, z, HALF); }
    else if (d <= SIDE) { put(x, f, z, EDGE); const north = z < p.z, tooth = ((p.s % 4) + 4) % 4 < 2, gone = wild(x) && noise(x, z, 7, 6) > 0.52; if (gone) continue; put(x, f + 1, z, face(x, f + 1, z)); if (north && tooth) put(x, f + 2, z, face(x, f + 2, z)); if (!north && d > SIDE - 0.7 && Math.floor(p.s) % 14 === 7) lamps.push([x, f + 2, z]); }
  }
  { let was = -99; for (const [x, y, z] of lamps.sort((a, b) => a[0] - b[0])) if (x - was > 5 && !towers.some((t) => Math.abs(t.x - x) < R + 4)) { put(x, y, z, LAMP); was = x; } }

  /* ---- The watchtowers: a guardroom with a door to the wall on either side, a stair along the south wall, and a roof to look out from ---- */
  towers.forEach(({ x: X, z: Z, y }, n) => {
    for (let z = -R - 2; z <= R + 2; z++) for (let x = -R - 2; x <= R + 2; x++) { const r = Math.max(Math.abs(x), Math.abs(z)), g = ground(X + x, Z + z), top = r <= R ? y : r === R + 1 ? y - 5 : y - 11, way = Math.abs(z) <= SIDE && r > R; if (way && x < R + 3 && !(n === COUNT - 1 && x > 0)) continue;
      if (r > R) for (let q = g + 1; q <= Math.min(HIGH, Math.max(g + 22, y + 13)); q++) put(X + x, q, Z + z, "air");
      for (let q = Math.min(g, foot(X + x, Z + z)); q <= top; q++) put(X + x, q, Z + z, r >= R ? face(X + x, q, Z + z) : "stone"); }
    box(X - R, y + 1, Z - R, X + R, Math.min(HIGH, y + 20), Z + R, "air"); box(X - R + 1, y, Z - R + 1, X + R - 1, y, Z + R - 1, FLOOR);
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { const r = Math.max(Math.abs(x), Math.abs(z)), k = Math.abs(x) === R ? z : x; if (r === R) { for (let q = 1; q <= 5; q++) put(X + x, y + q, Z + z, face(X + x, y + q, Z + z)); put(X + x, y + 6, Z + z, EDGE); put(X + x, y + 7, Z + z, face(X + x, y + 7, Z + z)); if (Math.abs(k) % 3 !== 1 || Math.abs(x) === Math.abs(z)) put(X + x, y + 8, Z + z, BRICK); } else put(X + x, y + 6, Z + z, BRICK); }
    for (const s of [-1, 1]) { if (n === COUNT - 1 && s > 0) { for (const z of [-3, 0, 3]) box(X + R, y + 2, Z + z, X + R, y + 3, Z + z, "air"); continue; } box(X + s * R, y + 1, Z - 1, X + s * R, y + 3, Z + 1, "air"); put(X + s * R, y + 4, Z, "air"); } // doors
    for (const x of [-3, 0, 3]) box(X + x, y + 2, Z - R, X + x, y + 3, Z - R, "air"); box(X + 4, y + 2, Z + R, X + 4, y + 3, Z + R, "air"); // arrow windows
    for (let i = 0; i < 6; i++) { box(X - 4 + i, y + 1, Z + R - 1, X - 4 + i, y + 1 + i, Z + R - 1, BRICK); put(X - 4 + i, y + 1 + i, Z + R - 1, "stone_brick_stairs|weirdo_direction=0,upside_down_bit=false"); if (i > 0 && i < 5) put(X - 4 + i, y + 6, Z + R - 1, "air"); }
    for (let x = -4; x <= 1; x++) put(X + x, y + 7, Z + R - 2, RAIL); put(X - 4, y + 7, Z + R - 1, RAIL);
    for (const [x, z] of [[-4, -4], [4, -4], [0, 1]]) put(X + x, y + 5, Z + z, HANG); put(X + 5, y + 1, Z - 5, "barrel|facing_direction=1"); put(X + 5, y + 2, Z - 5, "barrel|facing_direction=1"); put(X + 4, y + 1, Z - 5, "hay_block|pillar_axis=y"); put(X + 5, y + 1, Z + 5, "crafting_table");
    if (n % 2) { // a guardhouse on the roof, with a hipped roof of dark tiles
      for (let z = -4; z <= 2; z++) for (let x = -4; x <= 4; x++) { const edge = Math.abs(x) === 4 || z === -4 || z === 2, post = Math.abs(x) === 4 && (z === -4 || z === 2); if (edge) for (let q = 7; q <= 9; q++) put(X + x, y + q, Z + z, post ? "mangrove_wood|pillar_axis=y" : q === 8 && (Math.abs(x) === 2 || z === -1) ? "air" : BRICK); }
      box(X, y + 7, Z + 2, X, y + 8, Z + 2, "air"); for (let k = 0; k <= 4; k++) for (let z = -5 + k; z <= 3 - k; z++) for (let x = -5 + k; x <= 5 - k; x++) put(X + x, y + 10 + k, Z + z, TILE); for (const s of [-1, 1]) put(X + s, y + 15, Z - 1, TILE); put(X, y + 9, Z - 1, HANG);
    } else { put(X, y + 7, Z - 1, BRICK); put(X, y + 8, Z - 1, "campfire"); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(X + i, y + 7, Z - 1 + j, RAIL); // the signal fire
      box(X + 5, y + 7, Z - 5, X + 5, y + 13, Z - 5, "oak_fence"); for (let i = 1; i <= 4; i++) for (let j = 0; j < 3; j++) put(X + 5 - i, y + 13 - j, Z - 5, j === 1 && i > 1 && i < 4 ? "yellow_wool" : "red_wool"); }
  });
  const from = [SITE.x1, LOW, SITE.z1], placed = gridBoxes(grid, names, [W, H, D], from), cells = { get: (k) => get(...k.split(",").map(Number)) || undefined };
  const eye = pts.findLast((p) => p.x < towers[3].x - R - 3), v = { x: Math.floor(eye.x), z: Math.floor(eye.z) }; // on the wall by the fourth tower, looking back down it
  return (made = { name: "Great Wall of China", view: [v.x + 0.5, eye.h + 1, v.z + 0.5], look: [towers[2].x, towers[2].y + 6, towers[2].z], towers, pts, ground, cells, get, grid, names, size: [W, H, D], from, ...placed });
}
