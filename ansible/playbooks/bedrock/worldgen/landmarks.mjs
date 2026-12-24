// Landmarks around Mount Fuji and the castle, in world coordinates. Placed with console commands by place-landmark.mjs.
// Each has cells ("x,y,z" -> block), and a spot to stand (view) facing the landmark (look).
import { PEAK, TRAIL, TREES, treeCells, trailMap, key, cone } from "../pack/scripts/fuji.js";
import { ranch } from "./ranch.mjs";
import { TOWER, SHAFT, STOPS, SHAFT_TOP } from "../pack/scripts/tower.js";

const SEA = 62, SEABED = 48;
export class Cells extends Map {
  put(x, y, z, b) { this.set(`${Math.round(x)},${Math.round(y)},${Math.round(z)}`, b); }
  box(x1, y1, z1, x2, y2, z2, b) { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) this.put(x, y, z, b); }
  column(cx, y1, y2, cz, r, b) { const R = Math.ceil(r); for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) if (Math.hypot(a, c) <= r) for (let y = y1; y <= y2; y++) this.put(cx + a, y, cz + c, typeof b === "function" ? b(y) : b); }
}

// The great torii of Itsukushima, about 1.7 times life size, standing in the sea behind the crab claw. The opening faces east.
function torii() {
  const X = -166, Z = -651, RED = "red_concrete", ROOF = "deepslate_tiles", c = new Cells(), pillar = (y) => (y < SEA - 2 ? "stone_bricks" : y < SEA + 2 ? "mossy_stone_bricks" : RED);
  const sweep = (d) => Math.round(4 * (Math.abs(d) / 21) ** 2.6);
  for (const s of [-1, 1]) {
    c.column(X, SEABED, SEA + 8, Z + 10 * s, 2.3, pillar); c.column(X, SEA + 9, SEA + 24, Z + 10 * s, 1.5, RED);
    for (const e of [-1, 1]) { c.column(X + 8 * e, SEABED, SEA + 13, Z + 10 * s, 1.1, pillar); c.box(X + 8 * e - 1, SEA + 14, Z + 10 * s - 1, X + 8 * e + 1, SEA + 14, Z + 10 * s + 1, ROOF); }
    for (const y of [5, 10]) c.box(X - 10, SEA + y, Z + 10 * s, X + 10, SEA + y + 1, Z + 10 * s, RED);
  }
  c.box(X, SEA + 18, Z - 14, X, SEA + 19, Z + 14, RED);
  c.box(X - 1, SEA + 20, Z - 1, X + 1, SEA + 24, Z + 1, RED); for (const e of [-1, 1]) c.box(X + 2 * e, SEA + 21, Z - 1, X + 2 * e, SEA + 23, Z + 1, "gold_block");
  for (let d = -21; d <= 21; d++) {
    const y = SEA + 25 + sweep(d);
    if (Math.abs(d) <= 19) c.box(X - 1, y - 1, Z + d, X + 1, y, Z + d, RED);
    c.box(X - 2, y + 1, Z + d, X + 2, y + 1, Z + d, RED); c.box(X - 3, y + 2, Z + d, X + 3, y + 2, Z + d, ROOF); c.box(X - 1, y + 3, Z + d, X + 1, y + 3, Z + d, ROOF);
  }
  for (const d of [-6, 6]) c.put(X, SEA + 17, Z + d, "lantern|hanging=true");
  return { name: "Floating torii", cells: c, view: [-120.5, 65, Z + 0.5], look: [X, SEA + 16, Z] };
}

// Yayoi Kusama's Yellow Pumpkin on Naoshima, about ten times life size, at the end of a pier north of the crab claw.
function pumpkin() {
  const X = -102, Z = -701, Y = 64, R = 12, V = 9.5, LOBES = 8, c = new Cells(), YELLOW = "yellow_concrete", BLACK = "black_concrete";
  c.box(X - 3, SEABED, Z + 13, X + 3, Y - 1, -675, "light_gray_concrete"); c.column(X, SEABED, Y - 1, Z, 14.4, "light_gray_concrete");
  for (const z of [-678, -684]) for (const x of [-3, 3]) c.put(X + x, Y - 1, z, "sea_lantern");
  for (let k = 0; k < 8; k++) c.put(X + Math.cos((k * Math.PI) / 4 + 0.39) * 13.4, Y - 1, Z + Math.sin((k * Math.PI) / 4 + 0.39) * 13.4, "sea_lantern");
  const cy = Y + V - 1.5, lobe = (2 * Math.PI) / LOBES;
  // Big dots down the middle of each lobe, small ones either side: [height angle, sideways blocks, radius]
  const DOTS = [[-0.75, 0, 1], [-0.38, 0, 1.6], [0.08, 0, 2.1], [0.55, 0, 1.6], [0.92, 0, 1], [-0.15, 3, 0.7], [0.32, 3, 0.7], [-0.58, 2.6, 0.6], [0.72, 2.3, 0.6]];
  const inside = (a, h, b) => { const t = Math.atan2(b, a), f = 1 - 0.13 * Math.abs(Math.sin((t * LOBES) / 2 + Math.PI / 2)) ** 6, dip = 1.8 * Math.max(0, 1 - Math.hypot(a, b) / 5); return (a * a + b * b) / (R * f) ** 2 + (h > 0 ? (h + dip) / V : h / V) ** 2 <= 1; };
  for (let h = -8; h <= 10; h++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
    if (!inside(a, h, b)) continue;
    const skin = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([p, q, r]) => !inside(a + p, h + q, b + r));
    const flat = Math.hypot(a, b), t = Math.atan2(b, a) + Math.PI, mid = (Math.floor(t / lobe) + 0.5) * lobe, side = Math.abs(t - mid) * flat, up = Math.atan2(h / V, flat / R);
    c.put(X + a, Math.round(cy + h), Z + b, skin && DOTS.some(([e, s, r]) => Math.hypot((up - e) * 10.5, side - s) <= r) ? BLACK : YELLOW);
  }
  for (let q = 0; q < 5; q++) c.column(X + (q > 2 ? 1 : 0), Math.round(cy + 7) + q, Math.round(cy + 7) + q, Z, q === 0 ? 2.3 : 1.5, BLACK);
  c.put(X + 1, Math.round(cy + 10), Z + 1, YELLOW); c.put(X - 1, Math.round(cy + 8), Z + 1, YELLOW);
  return { name: "Yellow pumpkin", cells: c, view: [X + 0.5, Y, -675.5], look: [X, Y + 9, Z] };
}

// Fushimi Inari's thousand gates: a stair path from Mount Fuji's trail down to the crab claw.
function inari() {
  const c = new Cells(), START = 838, END = [-70, -647, 64], GRADE = 0.42, SWING = 20, pts = [], corners = [];
  const polar = (x, z) => [Math.hypot(x - PEAK.x, z - PEAK.z), Math.atan2(z - PEAK.z, x - PEAK.x)];
  let [r, a] = polar(TRAIL[START][0], TRAIL[START][1]), h = TRAIL[START][2] + 1, dir = 1; const home = polar(END[0], END[1])[1];
  // Points one block apart. Heights are where feet stand, on a steady grade; the switchbacks follow the cone, after a few steps straight off the trail.
  while (h > 70 && r < 215) {
    pts.push([PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r, h]);
    let q = r; h -= GRADE; while ((pts.length < 9 || cone(q) + 1 > h) && q < r + 0.95) q += 0.01;
    a += (dir * Math.sqrt(Math.max(0, 1 - (q - r) ** 2))) / r; r = q;
    if (Math.sign(a - home) === dir && Math.abs(a - home) * r > SWING) { dir = -dir; corners.push(pts.length); }
  }
  const [x0, z0, h0] = pts.at(-1), n = Math.round(Math.hypot(END[0] - x0, END[1] - z0)); corners.push(pts.length);
  for (let i = 1; i <= n; i++) pts.push([x0 + ((END[0] - x0) * i) / n, z0 + ((END[1] - z0) * i) / n, h0 + ((END[2] - h0) * i) / n]);
  const path = pts.map(([x, z, y]) => [x, z, Math.round(y * 2) / 2]), near = new Map();
  path.forEach(([px, pz, y], i) => { for (let x = Math.floor(px - 4); x <= px + 5; x++) for (let z = Math.floor(pz - 4); z <= pz + 5; z++) { const d = Math.hypot(x - px, z - pz), k = `${x},${z}`; if (d <= 4 && (!near.has(k) || d < near.get(k).d)) near.set(k, { x, z, d, y, i }); } });
  const trail = (x, z) => (trailMap.get(key(x, z))?.d ?? 9) <= 2.6, own = (x, z) => near.get(`${Math.round(x)},${Math.round(z)}`);
  // Whole trees go, so none is left cut in half
  for (const t of TREES) { const cells = treeCells(t); if (cells.some(([x, , z]) => (near.get(`${x},${z}`)?.d ?? 9) < 4)) for (const [x, y, z] of cells) c.put(x, y, z, "air"); }
  for (const { x, z, d, y } of near.values()) if (d <= 2.3 && !trail(x, z) && z >= END[1]) {
    const top = Math.floor(y) - 1; c.box(x, top + 1, z, x, top + 8, z, "air"); c.box(x, top - 7, z, x, top - 1, z, "stone"); c.put(x, top, z, d > 1.6 ? "mossy_stone_bricks" : "stone_bricks");
    if (y % 1) c.put(x, top + 1, z, "stone_brick_slab|minecraft:vertical_half=bottom");
  }
  const along = (i) => { const p = path[Math.max(0, i - 2)], q = path[Math.min(path.length - 1, i + 2)]; return Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]) ? "x" : "z"; };
  const gate = (i, half, tall, lamp) => {
    const [px, pz, h] = path[i], x = Math.round(px), z = Math.round(pz), y = Math.ceil(h), ax = along(i), at = (o) => (ax === "x" ? [x, z + o] : [x + o, z]);
    for (let o = -half - 1; o <= half + 1; o++) if (trail(...at(o))) return false;
    for (const o of [-half, half]) { const q = own(...at(o)); if (q && q.d < 1.9 && Math.abs(q.i - i) > 3) return false; }
    for (const o of [-half, half]) { const [u, w] = at(o); c.box(u, y - 11, w, u, y - 1, w, "stone"); c.box(u, y, w, u, y, w, "polished_blackstone"); c.box(u, y + 1, w, u, y + tall, w, "red_concrete"); }
    for (let o = -half; o <= half; o++) { const [u, w] = at(o); c.put(u, y + tall, w, "red_concrete"); if (tall > 6) c.put(u, y + tall - 2, w, "red_concrete"); }
    for (let o = -half - 1; o <= half + 1; o++) { const [u, w] = at(o); c.put(u, y + tall + 1, w, "polished_blackstone"); }
    if (tall > 6) { const [u, w] = at(0); c.put(u, y + tall - 1, w, "gold_block"); }
    if (lamp) c.put(x, y + tall - 1, z, "lantern|hanging=true");
    return true;
  };
  let gates = 0;
  for (let i = 10; i < path.length - 9; i += 3) if (corners.every((q) => Math.abs(q - i) > 3) && gate(i, 3, 5, gates % 4 === 1)) gates++;
  gate(6, 4, 8, false); gate(path.length - 6, 4, 8, false);
  // Fox messengers on plinths either side of both big gates
  const fox = (i, side, toward) => {
    const [px, pz, h] = path[i], ax = along(i), x = Math.round(px) + (ax === "x" ? 0 : 5 * side), z = Math.round(pz) + (ax === "x" ? 5 * side : 0), y = Math.ceil(h), f = (k, up, b) => c.put(x + (ax === "x" ? k * toward : 0), y + up, z + (ax === "x" ? 0 : k * toward), b);
    c.box(x - 1, y - 7, z - 1, x + 1, y - 1, z + 1, "stone"); c.box(x - 1, y, z - 1, x + 1, y + 4, z + 1, "air"); for (const k of [-1, 0, 1]) f(k, 0, "chiseled_stone_bricks");
    f(0, 1, "white_concrete"); f(-1, 1, "white_concrete"); f(-1, 2, "white_concrete"); f(0, 2, "red_wool"); f(0, 3, "white_concrete"); f(1, 3, "quartz_block"); f(0, 4, "white_concrete");
  };
  const way = (i) => Math.sign(along(i) === "x" ? path[i + 3][0] - path[i - 3][0] : path[i + 3][1] - path[i - 3][1]);
  for (const s of [-1, 1]) fox(path.length - 5, s, way(path.length - 5));
  return { name: "Fushimi Inari gates", cells: c, path, gates, onFuji: true, view: [-69.5, 64, -650.5], look: [path.at(-14)[0], 68, path.at(-14)[1]] };
}
// Toronto's CN Tower at just under half height, as tall as the world allows. pack/scripts/elevator.js runs the cab.
function cntower() {
  const c = new Cells(), { x: X, z: Z, ground: G, top } = TOWER, GREY = "light_gray_concrete", WHITE = "white_concrete", GLASS = "light_blue_stained_glass", LAMP = "sea_lantern", [, glass, deck, edge, sky] = STOPS.map((s) => s.y);
  const ring = (y, r, b, inner = -1) => { const R = Math.ceil(r); for (let a = -R; a <= R; a++) for (let q = -R; q <= R; q++) { const d = Math.hypot(a, q); if (d <= r && d > inner) c.put(X + a, y, Z + q, typeof b === "function" ? b(a, q, d) : b); } };
  // Lakeside plaza with a maple leaf at the elevator door
  for (let y = G + 1; y <= G + 14; y++) ring(y, 22, "air"); for (let y = 50; y < G; y++) ring(y, 22, "stone"); ring(G, 22, (a, q, d) => (d > 20.5 ? "polished_andesite" : (a * q) % 7 === 0 && d > 18 ? "polished_andesite" : "smooth_stone"));
  const LEAF = [".....#.....", "....###....", ".#..###..#.", ".#########.", "###########", ".#########.", "..#######..", ".#########.", ".....#.....", ".....#....."];
  for (let a = -1; a <= 10; a++) for (let q = -6; q <= 6; q++) c.put(X + 11 + a, G, Z + q, LEAF[a]?.[q + 5] === "#" ? "red_concrete" : WHITE);
  for (let k = 0; k < 12; k++) c.put(X + Math.cos((k * Math.PI) / 6 + 0.26) * 19, G, Z + Math.sin((k * Math.PI) / 6 + 0.26) * 19, LAMP);
  // Main pod: white radome, then two glazed decks and the roof
  for (const [y, r] of [[glass - 6, 9], [glass - 5, 12], [glass - 4, 14], [glass - 3, 15], [glass - 2, 15], [glass - 1, 14]]) ring(y, r, WHITE);
  const room = (y, h, r) => { ring(y, r, (a, q, d) => (d > r - 1 ? WHITE : "smooth_quartz")); for (let k = 1; k < h; k++) { ring(y + k, r, "air"); ring(y + k, r, (a, q) => (k === h - 1 ? WHITE : (Math.round((Math.atan2(q, a) * 12) / Math.PI) + 24) % 4 === 0 ? WHITE : GLASS), r - 1); } };
  room(glass, 6, 14); room(deck, 6, 14); ring(edge, 14, WHITE);
  for (const y of [deck, edge]) for (let k = 0; k < 10; k++) c.put(X + Math.cos((k * Math.PI) / 5 + 0.3) * 10, y, Z + Math.sin((k * Math.PI) / 5 + 0.3) * 10, LAMP);
  // The glass floor, with the radome cut away below it
  c.box(X - 5, glass - 6, Z + 7, X + 5, glass - 1, Z + 15, "air"); c.box(X - 4, glass, Z + 7, X + 4, glass, Z + 12, "glass");
  // EdgeWalk: a ledge with nothing at the edge, under the red harness rail
  ring(edge, 17, "smooth_stone", 14);
  for (let k = 0; k < 16; k++) { const t = ((k + 0.5) * Math.PI) / 8, u = Math.cos(t), v = Math.sin(t); for (let y = edge + 1; y <= edge + 5; y++) c.put(X + u * 12, y, Z + v * 12, "red_concrete"); for (let d = 12; d <= 15; d += 0.5) c.put(X + u * d, edge + 5, Z + v * d, "red_concrete"); }
  ring(edge + 5, 15.8, "red_concrete", 14);
  // SkyPod
  for (const [y, r] of [[sky - 4, 6], [sky - 3, 7.5], [sky - 2, 9], [sky - 1, 10]]) ring(y, r, WHITE);
  room(sky, 6, 11); ring(sky + 6, 10.5, WHITE); ring(sky + 7, 8, WHITE); ring(sky + 8, 5, GREY); for (let k = 0; k < 6; k++) c.put(X + Math.cos((k * Math.PI) / 3 + 0.5) * 9.3, sky + 6, Z + Math.sin((k * Math.PI) / 3 + 0.5) * 9.3, LAMP);
  // Shaft: a hexagonal core with three legs that sweep in as they rise
  for (let y = G + 1; y <= sky + 8; y++) {
    const t = Math.min(1, (y - G) / (glass - 6 - G)), reach = y > glass - 6 ? 0 : 5.5 + 12 * (1 - t) ** 1.7, core = y > edge ? 3.6 : 4.4;
    ring(y, core, GREY);
    for (const deg of [60, 180, 300]) { const u = Math.cos((deg * Math.PI) / 180), v = Math.sin((deg * Math.PI) / 180); for (let d = 0; d <= reach; d += 0.5) for (const w of [-1, -0.5, 0, 0.5, 1]) c.put(X + u * d - v * w, y, Z + v * d + u * w, y % 10 === 0 && d > reach - 0.5 && w === 0 ? LAMP : GREY); }
  }
  // Glass elevator shaft on the water side, tied to the core, with a door at every stop
  const { x1, x2, z1, z2, door } = SHAFT;
  c.box(X + 3, G + 1, Z - 1, x1 - 1, SHAFT_TOP, Z + 1, GREY); c.box(x1 - 1, G + 1, z1 - 1, door, SHAFT_TOP, z2 + 1, "glass");
  for (const z of [z1 - 1, z2 + 1]) for (const x of [x1 - 1, door]) c.box(x, G + 1, z, x, SHAFT_TOP, z, WHITE);
  c.box(x1 - 1, G + 1, z1, x1 - 1, SHAFT_TOP, z2, GREY); c.box(x1, G + 1, z1, x2, SHAFT_TOP - 1, z2, "air");
  c.box(x1, G, z1, x2, G, z2, "iron_block");
  for (const { y, sides } of STOPS) { if (sides) { for (const z of [z1 - 1, z2 + 1]) { c.box(x1, y + 1, z, x2, y + 3, z, "air"); c.box(x1, y, z, x2, y, z, "iron_block"); c.box(x1, y + 4, z, x2, y + 4, z, "red_concrete"); } continue; } c.box(door, y + 1, z1, door, y + 3, z2, "air"); c.box(door, y, z1, door, y, z2, "iron_block"); c.box(door, y + 4, z1, door, y + 4, z2, "red_concrete"); }
  // Antenna
  for (let y = sky + 9; y < top; y++) ring(y, y < sky + 22 ? 2.3 : y < sky + 36 ? 1.5 : y < sky + 44 ? 1 : 0, Math.floor((y - sky) / 6) % 2 ? WHITE : "red_concrete");
  c.put(X, top, Z, LAMP);
  return { name: "CN Tower", cells: c, view: [X + 20.5, G + 1, Z + 0.5], look: [X, G + 60, Z] };
}
export const LANDMARKS = { torii: torii(), pumpkin: pumpkin(), inari: inari(), cntower: cntower(), ranch: ranch(new Cells()) };

// Greedy merge into boxes a fill command accepts: [x1, y1, z1, x2, y2, z2, block]
export function boxes(cells) {
  const open = new Map(cells), out = [], keys = [...cells.keys()].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  // Air goes first, so its boxes may run through blocks that are placed later
  const fits = (k, b) => (b === "air" ? cells.has(k) : open.get(k) === b);
  const all = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) if (!fits(`${x},${y},${z}`, b)) return false; return true; };
  for (const air of [true, false]) for (const [x, y, z] of keys) {
    const b = open.get(`${x},${y},${z}`); if (!b || (b === "air") !== air) continue; let x2 = x, y2 = y, z2 = z;
    while (all(x2 + 1, y, z, x2 + 1, y, z, b)) x2++;
    while (all(x, y, z2 + 1, x2, y, z2 + 1, b)) z2++;
    while ((x2 - x + 1) * (z2 - z + 1) * (y2 - y + 2) <= 32768 && all(x, y2 + 1, z, x2, y2 + 1, z2, b)) y2++;
    for (let q = y; q <= y2; q++) for (let w = z; w <= z2; w++) for (let u = x; u <= x2; u++) if (open.get(`${u},${q},${w}`) === b) open.delete(`${u},${q},${w}`);
    out.push([x, y, z, x2, y2, z2, b]);
  }
  // Last, once there is something to hang from or stand on
  const loose = (q) => /^(lantern|ladder|stone_button|short_grass|poppy|dandelion|cornflower)/.test(q[6]);
  return [...out.filter((q) => !loose(q)), ...out.filter(loose)];
}
export function bounds(cells) { const p = [...cells.keys()].map((k) => k.split(",").map(Number)), f = (g, i) => p.reduce((m, q) => g(m, q[i]), p[0][i]); return { min: [0, 1, 2].map((i) => f(Math.min, i)), max: [0, 1, 2].map((i) => f(Math.max, i)) }; }
