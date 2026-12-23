import { stair, slab, lantern, LIGHT, pistonDoor } from "./parts.mjs";

// Coaster corners and slope changes: [x, y, z]. Slopes are one up per block.
export const TRACK = [
  [44, 1, 134], [60, 1, 134], [104, 45, 134], [112, 45, 134], [140, 17, 134], [154, 17, 134], [154, 17, 120], [154, 35, 102], [154, 35, 90],
  [154, 3, 58], [154, 3, 26], [144, 3, 26], [120, 27, 26], [112, 27, 26], [88, 3, 26], [86, 3, 26], [66, 23, 26], [64, 23, 26], [64, 23, 6],
  [4, 23, 6], [4, 23, 20], [4, -5, 48], [4, -5, 100], [4, 1, 106], [4, 1, 134], [44, 1, 134],
];

export function trackCells() {
  const cells = [];
  for (let i = 0; i + 1 < TRACK.length; i++) {
    const [a, b] = [TRACK[i], TRACK[i + 1]], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2]));
    if (a[1] !== b[1] && Math.abs(a[1] - b[1]) !== n) throw new Error(`slope ${a} -> ${b}`);
    for (let k = 0; k < n; k++) cells.push([0, 1, 2].map((j) => a[j] + Math.sign(b[j] - a[j]) * k));
  }
  return cells;
}

function shape(p, c, n) {
  const up = [p, n].find((o) => o[1] === c[1] + 1);
  if (up) return up[0] > c[0] ? 2 : up[0] < c[0] ? 3 : up[2] < c[2] ? 4 : 5;
  if (p[0] === n[0]) return 0;
  if (p[2] === n[2]) return 1;
  const has = (dx, dz) => [p, n].some((o) => o[0] - c[0] === dx && o[2] - c[2] === dz);
  if (has(0, 1)) return has(1, 0) ? 6 : 7;
  return has(-1, 0) ? 8 : 9;
}

export function coaster(c) {
  const cells = trackCells(), N = cells.length;
  const on = new Set(cells.map((q) => q.join()));
  c.at("rides");
  // Tunnel through the cliff edge, lined with glowing crystal
  for (const [x, y, z] of cells) if (x === 4 && y < 0) {
    c.box(2, y - 1, z, 6, Math.min(y + 4, -1), z, "polished_deepslate"); c.box(3, y, z, 5, y + 3, z, "air");
    if (y === -5 && z % 6 < 4) c.box(0, y + 1, z, 2, y + 2, z, (a) => ["amethyst_block", "purple_stained_glass", "air"][a]);
    if (z % 8 === 0 && y === -5) c.set(6, y + 1, z, LIGHT);
    if (y === -5 && z % 6 === 1) c.box(0, y + 1, z, 0, y + 2, z, LIGHT);
  }
  cells.forEach(([x, y, z], i) => {
    const s = shape(cells[(i + N - 1) % N], [x, y, z], cells[(i + 1) % N]);
    c.at("rides").set(x, y - 1, z, s < 6 ? "redstone_block" : "white_concrete");
    if (i % 8 === 0 && y > 1) for (let yy = y - 2; yy >= 0 && !c.solid(x, yy, z) && !on.has(`${x},${yy},${z}`); yy--) c.set(x, yy, z, yy % 6 === 0 ? "red_concrete" : "white_concrete");
    c.at("details").set(x, y, z, s < 6 ? `golden_rail|rail_data_bit=true,rail_direction=${s}` : `rail|rail_direction=${s}`);
  });
  // Station
  c.at("rides");
  c.box(45, 0, 135, 59, 0, 139, "polished_andesite"); c.box(45, 0, 131, 59, 0, 133, "polished_andesite"); c.box(46, 0, 130, 48, 0, 130, stair("stone_brick_stairs", "south"));
  for (const x of [45, 59]) for (const z of [131, 139]) c.box(x, 1, z, x, 5, z, "spruce_fence");
  c.box(44, 6, 130, 60, 6, 140, (x) => (x % 2 ? "red_wool" : "white_wool"));
  c.at("details"); for (const x of [48, 52, 56]) c.set(x, 5, 137, lantern(true));
}

export const ARENA = { x: 26, z: 26, r: 12 };
export function arena(c) {
  const { x, z, r } = ARENA;
  c.at("rides");
  c.disc(x, -1, z, r, "sand"); c.disc(x, -1, z, 4, "red_sandstone", 3);
  c.disc(x, 0, z, 17, "sandstone", r); c.disc(x, 1, z, 17, "sandstone", r); c.disc(x, 2, z, 17, "sandstone", r);
  for (let i = 0; i < 5; i++) c.disc(x, 3 + i, z, 17, i % 2 ? "smooth_sandstone" : "cut_sandstone", r + 1 + i);
  for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; c.set(x + Math.cos(a) * (r + 1), 3, z + Math.sin(a) * (r + 1), "campfire"); }
  // Way up to the seats
  for (let i = 0; i < 3; i++) c.box(x - 1, 0, z + 20 - i, x + 1, i, z + 20 - i, stair("sandstone_stairs", "north"));
  c.box(x - 1, 3, z + 13, x + 1, 9, z + 17, "air");
  pistonDoor(c, 47, 0, z, -1, "sandstone");
  c.at("details"); c.box(37, 0, z, 43, 2, z + 1, "air"); c.box(37, -1, z, 48, -1, z + 1, "cut_sandstone");
}

const COLORS = ["red", "orange", "yellow", "lime", "light_blue", "blue", "purple", "magenta"];
// Every hop is one block up over a gap of at most one block, so it can be climbed without sprinting. The spiral starts
// by the plate, and its last steps close in on the gold platform. Offsets from the pillar: [x, y, z, block]
function parkourPath(steps) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const a = (steps - 1) * 0.45 - (steps - 1 - i) * 0.29, r = Math.min(7, 5.6 + (steps - 1 - i) * 0.5), bx = Math.round(Math.cos(a) * r), bz = Math.round(Math.sin(a) * r), m = COLORS[i % 8] + "_concrete";
    out.push([bx, i, bz, m]);
    if (i % 6 === 5 && i < steps - 1) out.push([bx + 1, i, bz, m], [bx, i, bz + 1, m], [bx + 1, i, bz + 1, m]);
  }
  return out;
}
export const PARKOUR = { x: 24, z: 146, steps: 36, path: parkourPath(36) };
export function parkour(c) {
  const { x, z, steps, path } = PARKOUR;
  c.at("rides");
  c.disc(x, -1, z, 10, "polished_blackstone");
  c.disc(x, 0, z, 1, "quartz_bricks");
  for (let y = 0; y <= steps + 1; y++) c.set(x, y, z, y % 6 === 3 ? LIGHT : "quartz_pillar|pillar_axis=y");
  for (const [a, y, b, m] of path) c.set(x + a, y, z + b, m);
  c.disc(x, steps, z, 4, "gold_block"); c.disc(x, steps + 1, z, 4, "stone_brick_wall", 3);
  const a = (steps - 1) * 0.45; c.box(x + Math.round(Math.cos(a) * 4), steps + 1, z + Math.round(Math.sin(a) * 4), x + Math.round(Math.cos(a) * 3), steps + 1, z + Math.round(Math.sin(a) * 3), "air");
  c.at("details"); c.set(x + 9, 0, z - 4, "heavy_weighted_pressure_plate"); c.set(x + 2, steps + 1, z, "light_weighted_pressure_plate");
}

// Lamp chase under a glass floor around the tree: a torch inverter driving a ring of repeaters.
export function lampChase(c) {
  const X = 38, Z = 80, R = 9, ring = [];
  for (let i = -R; i < R; i++) ring.push([i, -R, "east"]); for (let i = -R; i < R; i++) ring.push([R, i, "south"]);
  for (let i = R; i > -R; i--) ring.push([i, R, "west"]); for (let i = R; i > -R; i--) ring.push([-R, i, "north"]);
  c.at("redstone");
  for (const [a, b] of ring) { c.set(X + a, -3, Z + b, "redstone_lamp"); c.set(X + a, -2, Z + b, "air"); c.set(X + a, -1, Z + b, "glass"); }
  const from = { east: "west", west: "east", north: "south", south: "north" };
  ring.forEach(([a, b, dir], i) => {
    if (i === 4) return c.set(X + a, -2, Z + b, "stone");
    if (i === 5) return;
    c.set(X + a, -2, Z + b, i % 9 === 0 || i % 9 > 1 || i < 9 ? "redstone_wire" : `unpowered_repeater|minecraft:cardinal_direction=${from[dir]},repeater_delay=3`);
  });
  c.set(X + ring[5][0], -2, Z + ring[5][1], "redstone_torch|torch_facing_direction=west");
}

export const LAUNCHER = { x: 64, z: 143, count: 5 };
export function launcher(c) {
  const { x, z, count } = LAUNCHER;
  c.at("rides"); c.box(x - 1, -1, z - 1, x + count, -1, z + 3, "polished_blackstone");
  c.at("redstone");
  for (let i = 0; i < count; i++) c.set(x + i, 0, z, "dispenser|facing_direction=1,triggered_bit=false");
  for (let i = 0; i < count; i++) { c.set(x + i, 0, z + 1, "polished_blackstone"); c.set(x + i, 1, z + 1, "redstone_wire"); }
  c.box(x + 2, 0, z + 2, x + 2, 1, z + 2, "stone_bricks"); c.set(x + 2, 2, z + 2, "stone_button|facing_direction=1");
}
