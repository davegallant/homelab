// What the large designs share: a site as a grid of block names, the ground surveyed there before, and the fills that build it.
import { readFileSync } from "node:fs";

// Repeatable randomness from 0 to 1 for a column, and smooth noise with patches about size blocks wide, so that neighbours agree and the fills stay few
export const hash = (x, z, n = 0) => { let h = 2166136261; for (const q of [x, z, n]) { h = Math.imul(h ^ (q + 5000), 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
export const noise = (x, z, size, n = 0) => { const a = x / size, b = z / size, i = Math.floor(a), j = Math.floor(b), s = (t) => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j), m = (p, q, t) => p + (q - p) * t; return m(m(hash(i, j, n), hash(i + 1, j, n), u), m(hash(i, j + 1, n), hash(i + 1, j + 1, n), u), v); };

// The ground from before, from <name>.json as lab/acts/survey.mjs prints it. Counts from origin, like the design
export function survey(name, [X, Y, Z] = [0, 0, 0]) {
  const land = new Map(); for (const [x1, z, row] of JSON.parse(readFileSync(new URL(`${name}.json`, import.meta.url), "utf8"))) row.split(";").forEach((v, i) => land.set(`${x1 + i - X},${z - Z}`, [parseInt(v.replace("~", "")) - Y, v[0] === "~"]));
  return { ground: (x, z) => land.get(`${x},${z}`)?.[0], wet: (x, z) => land.get(`${x},${z}`)?.[1] };
}

// An empty site between two corners. A design may count from its own origin; done() gives world coordinates.
// Block 0, "", is untouched ground; 1 is air that the design clears
export function site([x1, y1, z1], [x2, y2, z2], [X, Y, Z] = [0, 0, 0]) {
  const size = [x2 - x1 + 1, y2 - y1 + 1, z2 - z1 + 1], [W, H, D] = size, from = [X + x1, Y + y1, Z + z1], grid = new Uint8Array(W * D * H), names = ["", "air"], ids = new Map([["air", 1]]);
  const at = (x, y, z) => ((y - y1) * D + z - z1) * W + x - x1, inside = (x, y, z) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= y1 && y <= y2;
  const id = (b) => { if (!ids.has(b)) { if (names.length > 255) throw new Error("too many kinds of blocks"); ids.set(b, names.length); names.push(b); } return ids.get(b); };
  const put = (x, y, z, b) => { if (!inside(x, y, z)) throw new Error(`outside the site: ${x} ${y} ${z}`); grid[at(x, y, z)] = id(b); }, get = (x, y, z) => (inside(x, y, z) ? names[grid[at(x, y, z)]] : "");
  const box = (a, b, c, d, e, f, m) => { for (let y = b; y <= e; y++) for (let z = c; z <= f; z++) for (let x = a; x <= d; x++) put(x, y, z, m); };
  const done = () => { const placed = gridBoxes(grid, names, size, from); placed.boxes.sort((a, b) => wetness(a[6]) - wetness(b[6])); return { cells: { get: (k) => { const [x, y, z] = k.split(",").map(Number); return get(x - X, y - Y, z - Z) || undefined; } }, get, grid, names, size, from, ...placed }; }; // water when its basin is there, and what grows beside it after that
  return { put, get, box, inside, done };
}

// Boxes that rebuild a grid when placed in order. The commonest blocks go first and may run through later ones; plants need their ground first, water comes last, it and beds run through nothing, a bed breaks when a box runs through either half and the game makes the half that comes first its head, so beds come late and heads first, and reeds need the water.
const wetness = (b) => (b === "reeds" ? 2 : b === "water" ? 1 : 0);
export function gridBoxes(grid, names, [W, H, D], [X, Y, Z]) {
  const count = new Array(names.length).fill(0); for (const q of grid) count[q]++;
  const loose = (b) => (/^bed\|/.test(names[b]) ? (/head_piece_bit=true/.test(names[b]) ? 2 : 3) : +/^(lantern|.*_carpet|.*candle|poppy|.*tulip|allium|cornflower|oxeye_daisy|.*azalea$|flower_pot|.*dry_grass)/.test(names[b])), order = names.map((_, i) => i).slice(2).sort((a, b) => wetness(names[a]) - wetness(names[b]) || loose(a) - loose(b) || count[b] - count[a]); order.unshift(1);
  const rank = new Array(names.length).fill(-1); order.forEach((b, i) => { rank[b] = i; }); const done = new Uint8Array(grid.length), boxes = []; let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  const at = (x, y, z) => (y * D + z) * W + x;
  for (const b of order) for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (grid[at(x, y, z)] !== b || done[at(x, y, z)]) continue;
    const fits = (x1, y1, z1, x2, y2, z2) => { for (let q = y1; q <= y2; q++) for (let w = z1; w <= z2; w++) for (let u = x1; u <= x2; u++) if (rank[grid[at(u, q, w)]] < rank[b] || (/^(water$|bed\|)/.test(names[b]) && grid[at(u, q, w)] !== b)) return false; return true; };
    let x2 = x, y2 = y, z2 = z; while (x2 + 1 < W && fits(x2 + 1, y, z, x2 + 1, y, z)) x2++;
    while (z2 + 1 < D && fits(x, y, z2 + 1, x2, y, z2 + 1)) z2++;
    while (y2 + 1 < H && (x2 - x + 1) * (z2 - z + 1) * (y2 - y + 2) <= 32768 && fits(x, y2 + 1, z, x2, y2 + 1, z2)) y2++;
    for (let q = y; q <= y2; q++) for (let w = z; w <= z2; w++) for (let u = x; u <= x2; u++) if (grid[at(u, q, w)] === b) done[at(u, q, w)] = 1;
    boxes.push([X + x, Y + y, Z + z, X + x2, Y + y2, Z + z2, names[b]]);
    min = [Math.min(min[0], X + x), Math.min(min[1], Y + y), Math.min(min[2], Z + z)]; max = [Math.max(max[0], X + x2), Math.max(max[1], Y + y2), Math.max(max[2], Z + z2)];
  }
  return { boxes, bounds: { min, max } };
}
