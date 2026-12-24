// The secret subway: tunnels and stations, in sections small enough to place. Positions: pack/scripts/subway.js.
import { FLOOR, LINES, STATIONS, STOPS, SIGNS, HALL, track } from "../pack/scripts/subway.js";
import { Cells } from "./landmarks.mjs";
import { open } from "./underground.mjs";
const F = FLOOR + 1, WALL = "polished_deepslate", TILE = "deepslate_tiles", LAMP = "sea_lantern";
const RISE = { e: 0, w: 1, s: 2, n: 3 }, bench = (d) => `spruce_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`;
// Walls, ribs and floor of each station, after the landmark above
const THEMES = {
  bunker: ["polished_blackstone_bricks", "gilded_blackstone", "polished_blackstone"], claw: ["white_concrete", "orange_concrete", "smooth_quartz"], fuji: ["white_terracotta", "red_concrete", "spruce_planks"],
  colosseum: ["smooth_sandstone", "quartz_pillar|pillar_axis=y", "cut_sandstone"], cntower: ["white_concrete", "red_concrete", "smooth_stone"], ranch: ["spruce_planks", "hay_block|pillar_axis=y", "oak_planks"],
  chateau: ["brick_block", "waxed_copper", "polished_andesite"], palace: ["smooth_quartz", "gold_block", "polished_diorite"],
};
// Rock left round everything that is open: every neighbour of an open cell that is not open itself
export function shell(c, open, material) { for (const [x, y, z] of open.values()) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const k = `${x + i},${y + j},${z + l}`; if (!open.has(k)) c.set(k, material(x + i, y + j, z + l)); } for (const k of open.keys()) c.set(k, "air"); }
export function hollow(open, x1, y1, z1, x2, y2, z2) { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) for (let y = y1; y <= y2; y++) for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++) open.set(`${x},${y},${z}`, [x, y, z]); }

function line(id) {
  const c = new Cells(), open = new Map(), { color, corners, stations } = LINES[id];
  for (let i = 1; i < corners.length; i++) { const [[a, b], [p, q]] = [corners[i - 1], corners[i]]; hollow(open, Math.min(a, p) - 2, F, Math.min(b, q) - 2, Math.max(a, p) + 2, F + 3, Math.max(b, q) + 2); }
  const halls = stations.map((s) => { const p = STATIONS[s].platforms[id], u = p.axis === "x" ? HALL.long : HALL.wide, v = p.axis === "x" ? HALL.wide : HALL.long; hollow(open, p.x - u, F, p.z - v, p.x + u, F + HALL.high - 1, p.z + v); return { s, p, u, v, theme: THEMES[s] }; });
  if (id === "yellow") hollow(open, 183, F, -73, 185, F + 3, -73); // to the blue platform
  const hall = (x, z, o = 1) => halls.find(({ p, u, v }) => Math.abs(x - p.x) <= u + o && Math.abs(z - p.z) <= v + o), near = new Set();
  shell(c, open, (x, y, z) => {
    const h = hall(x, z);
    if (!h) return y === FLOOR ? TILE : y === F + 2 ? color : WALL;
    const along = h.p.axis === "x" ? x - h.p.x : z - h.p.z, off = Math.abs(h.p.axis === "x" ? z - h.p.z : x - h.p.x), [wall, rib, floor] = h.theme;
    if (y === FLOOR) return off === 1 ? color : off > 1 || Math.abs(along) > HALL.long ? floor : "polished_andesite";
    return along % 6 === 3 || along % 6 === -3 ? rib : y === F + 3 || y === F + HALL.high ? (y === F + 3 ? color : wall) : wall;
  });
  // Lamps set in the floor
  corners.slice(1).forEach(([p, q], i) => { const [a, b] = corners[i], n = Math.abs(p - a) + Math.abs(q - b); for (let k = 0; k <= n; k += 6) near.add([a + ((p - a) * k) / n, b + ((q - b) * k) / n].map(Math.round).join()); near.add([p, q].join()); });
  for (const k of near) c.set(k.replace(",", `,${FLOOR},`), LAMP);
  for (const { p, theme } of halls) for (let a = -12; a <= 12; a += 6) for (const o of [-4, 0, 4]) p.axis === "x" ? c.put(p.x + a, FLOOR, p.z + o, LAMP) : c.put(p.x + o, FLOOR, p.z + a, LAMP);
  // Arches over the hall, and benches along the walls
  for (const { p, theme } of halls) for (const a of [-9, -3, 3, 9]) for (const s of [-1, 1]) {
    const put = (along, off, y, b) => (p.axis === "x" ? c.put(p.x + along, y, p.z + off, b) : c.put(p.x + off, y, p.z + along, b)); put(a, 5 * s, F + 6, theme[1]); put(a, 4 * s, F + 6, theme[1]); put(a, 5 * s, F + 5, theme[1]);
    if (Math.abs(a) === 9) for (const q of [-1, 0, 1]) put(a + q, 5 * s, F, bench(p.axis === "x" ? (s < 0 ? "n" : "s") : s < 0 ? "w" : "e"));
  }
  for (const dir of [1, -1]) {
    const cells = track(id, dir), stops = STOPS.filter((s) => s.line === id && s.dir === dir).map((s) => cells.findIndex(([x, z]) => x === s.rail.x && z === s.rail.z));
    const away = (i) => Math.min(...stops.map((s) => Math.abs(s - i))), bend = (i) => i > 0 && i < cells.length - 1 && cells[i - 1][0] !== cells[i + 1][0] && cells[i - 1][1] !== cells[i + 1][1];
    cells.forEach(([x, z], i) => {
      const p = cells[i - 1] ?? cells[i], q = cells[i + 1] ?? cells[i], has = (dx, dz) => [p, q].some(([a, b]) => a - x === dx && b - z === dz);
      if (bend(i)) return c.put(x, F, z, `rail|rail_direction=${has(0, 1) ? (has(1, 0) ? 6 : 7) : has(-1, 0) ? 8 : 9}`);
      const d = p[0] !== q[0] ? 1 : 0, stop = away(i) <= 1, power = !stop && away(i) !== 2 && (away(i) === 3 || i % 8 === 0 || bend(i - 1) || bend(i + 1));
      if (power || stop) c.put(x, FLOOR, z, power ? "redstone_block" : "polished_andesite"); // subwaylife.js swaps the stop's
      c.put(x, F, z, stop || power ? `golden_rail|rail_data_bit=${power},rail_direction=${d}` : `rail|rail_direction=${d}`);
    });
    for (const [a, b] of [[cells[0], cells[1]], [cells.at(-1), cells.at(-2)]]) c.put(2 * a[0] - b[0], F, 2 * a[1] - b[1], "polished_blackstone");
  }
  for (const { line: l, button: b } of STOPS) if (l === id && b) { c.box(b.x, F, b.z, b.x, b.y - 1, b.z, color); c.put(b.x, b.y, b.z, "stone_button|facing_direction=1"); }
  for (const g of SIGNS) if (g.line === id) c.put(g.at.x, g.at.y, g.at.z, `wall_sign|facing_direction=${g.facing}`);
  return c;
}
let whole;
export function network() { return (whole ??= new Cells(Object.keys(LINES).flatMap((id) => [...line(id)]))); }
// Each section covers rectangles of land: [x1, z1, x2, z2]
export const SUBWAY = {
  "red-north": [[-109, -644, -95, -78]], "red-west": [[-314, -92, -110, -78]],
  "blue-west": [[-60, -86, 217, -74]], "blue-east": [[218, -86, 514, -74]], yellow: [[178, -73, 192, 197], [46, 183, 177, 197]],
};
const within = (id, x, z) => SUBWAY[id].some(([a, e, p, q]) => x >= a && x <= p && z >= e && z <= q);
export function section(id) {
  const all = network(), later = Object.keys(SUBWAY).slice(Object.keys(SUBWAY).indexOf(id) + 1), c = new Cells(), plugs = new Set();
  for (const [k, b] of all) {
    const [x, y, z] = k.split(",").map(Number); if (!within(id, x, z)) continue; c.set(k, b); if (!open(b)) continue;
    for (const [i, l] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = `${x + i},${y},${z + l}`; if (!within(id, x + i, z + l) && all.has(n) && later.some((q) => within(q, x + i, z + l))) plugs.add(n); }
  }
  return { cells: c, legs: SUBWAY[id], plugs };
}
