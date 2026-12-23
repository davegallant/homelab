import { stair, slab, log, leaves, lantern, LIGHT, crenels } from "./parts.mjs";

// Half-timbered house, ridge along x or z.
function house(c, x, z, w, d, { roof, plaster, door, axis }) {
  const x2 = x + w - 1, z2 = z + d - 1, H = 8;
  c.at("village");
  c.box(x, -1, z, x2, -1, z2, "cobblestone");
  c.box(x, 0, z, x2, H, z2, (a, y, b) => {
    const ex = a === x || a === x2, ez = b === z || b === z2;
    if (!ex && !ez) return y === 4 ? "spruce_planks" : "air";
    if (y === 0) return "cobblestone";
    if (ex && ez) return log("dark_oak_log");
    const i = ex ? b - z : a - x, n = ex ? d - 1 : w - 1;
    if (y === 4 || y === H) return log("dark_oak_log", ex ? "z" : "x");
    if (i % 4 === 0 && i < n - 1) return log("dark_oak_log");
    if ((y === 2 || y === 6) && i % 4 === 2) return "glass";
    if (y === 7 && (i % 4 === 1 || i % 4 === 3) || y === 5 && i % 4 === 3) return "dark_oak_planks";
    return plaster;
  });
  const mid = axis === "x" ? (z + z2) / 2 : (x + x2) / 2, half = (axis === "x" ? d : w) / 2 + 1;
  const lo = axis === "x" ? z : x, hi = axis === "x" ? z2 : x2;
  for (let i = lo - 1; i <= hi + 1; i++) {
    const h = Math.floor(half - Math.abs(i - mid)), y = H + h;
    const put = (yy, b, over = 1) => axis === "x" ? c.box(x - over, yy, i, x2 + over, yy, i, b) : c.box(i, yy, z - over, i, yy, z2 + over, b);
    for (let yy = H + 1; yy < y; yy++) for (const e of axis === "x" ? [x, x2] : [z, z2]) axis === "x" ? c.set(e, yy, i, plaster) : c.set(i, yy, e, plaster);
    const up = axis === "x" ? (i < mid ? "south" : "north") : i < mid ? "east" : "west";
    put(y, Math.abs(i - mid) < 0.6 ? roof + "_planks" : stair(roof + "_stairs", up));
  }
  const dx = Math.floor((x + x2) / 2), dz = door > 0 ? z2 : z;
  c.box(dx, 0, dz, dx + 1, 2, dz, "air");
  c.box(dx - 1, 3, dz + door, dx + 2, 3, dz + door, slab(roof + "_slab"));
  // Flower boxes, furniture, ladder upstairs
  c.at("details");
  for (const a of [x + 2, x2 - 2]) if (a !== dx && a !== dx + 1) c.set(a, 1, dz + door, "flowering_azalea"), c.set(a, 0, dz + door, "spruce_planks");
  c.set(dx, 3, dz - door * 2, lantern(true)); c.set(dx, H - 1 + 1, dz - door * 3, "spruce_planks"); c.set(dx, H - 1, dz - door * 3, lantern(true));
  c.set(x + 1, 0, z + 1, "crafting_table"); c.set(x2 - 1, 0, z + 1, "bookshelf"); c.set(x2 - 1, 0, z2 - 1, "barrel|facing_direction=1");
  for (let y = 0; y <= 4; y++) c.set(x2 - 1, y, z + 3, "ladder|facing_direction=4");
}

function stall(c, x, z, wool, goods) {
  c.at("village");
  for (const [a, b] of [[0, 0], [3, 0], [0, 2], [3, 2]]) c.box(x + a, 0, z + b, x + a, 2, z + b, "spruce_fence");
  c.box(x, 3, z, x + 3, 3, z + 2, (a) => (a % 2 ? "white_wool" : wool));
  c.at("details");
  goods.forEach((g, i) => c.set(x + 1 + (i % 2), 0, z + (i < 2 ? 0 : 2), g));
  c.set(x + 1, 2, z + 1, lantern(true));
}

export const PORTALS = [
  { name: "Throne room", z: 67, color: "purple" }, { name: "Keep gallery", z: 73, color: "blue" },
  { name: "Coaster", z: 79, color: "red" }, { name: "Arena", z: 85, color: "orange" }, { name: "Parkour", z: 91, color: "lime" },
];

export function village(c) {
  c.at("foundations");
  c.box(14, -1, 74, 59, -1, 86, (x, y, z) => ["stone_bricks", "cobblestone", "polished_andesite", "stone_bricks"][(x * 7 + z * 3) % 4]);
  c.disc(38, -1, 80, 16, "polished_andesite"); c.disc(38, -1, 80, 16, "stone_bricks", 14);
  for (const x of [30, 47]) { c.box(x, -1, 34, x + 1, -1, 66, "cobblestone"); }
  c.box(46, -1, 94, 48, -1, 134, "cobblestone"); c.box(24, -1, 94, 25, -1, 138, "cobblestone");
  c.box(49, -1, 24, 52, -1, 68, "cobblestone"); c.box(52, -1, 22, 140, -1, 23, "cobblestone");

  const styles = [
    { roof: "dark_oak", plaster: "white_terracotta" }, { roof: "mangrove", plaster: "white_concrete" }, { roof: "spruce", plaster: "yellow_terracotta" },
  ];
  house(c, 6, 48, 12, 12, { ...styles[0], door: 1, axis: "x" }); house(c, 20, 46, 9, 13, { ...styles[1], door: 1, axis: "z" });
  house(c, 33, 45, 12, 12, { ...styles[2], door: 1, axis: "z" }); house(c, 54, 50, 11, 11, { ...styles[1], door: 1, axis: "x" });
  house(c, 6, 101, 12, 12, { ...styles[2], door: -1, axis: "x" }); house(c, 28, 102, 9, 13, { ...styles[0], door: -1, axis: "z" });
  house(c, 51, 100, 12, 12, { ...styles[1], door: -1, axis: "z" });

  stall(c, 27, 68, "red_wool", ["cake", "melon_block", "hay_block"]); stall(c, 45, 68, "green_wool", ["barrel|facing_direction=1", "pumpkin", "hay_block"]);
  stall(c, 27, 90, "green_wool", ["bookshelf", "cake", "barrel|facing_direction=1"]); stall(c, 45, 90, "red_wool", ["melon_block", "hay_block", "cake"]);

  // Christmas tree
  c.at("village");
  c.box(38, 0, 80, 38, 21, 80, log("spruce_log"));
  for (let y = 2; y <= 23; y++) {
    const r = Math.max(0.3, (24 - y) * 0.24 + ((23 - y) % 4) * 0.42);
    for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) {
      const d = Math.hypot(a, b); if (d > r || (a === 0 && b === 0 && y < 22)) continue;
      const edge = d > r - 1.1, h = Math.abs(a * 31 + b * 17 + y * 13) % 11;
      c.set(38 + a, y, 80 + b, edge && h === 0 ? "red_wool" : edge && h === 4 ? "gold_block" : edge && h === 7 ? "glowstone" : leaves("spruce_leaves"));
    }
  }
  c.set(38, 24, 80, "gold_block"); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(38 + a, 25, 80 + b, "gold_block"); c.set(38, 25, 80, LIGHT); c.set(38, 26, 80, "gold_block");
  for (const [x, z, w] of [[35, 78, "blue"], [41, 82, "magenta"], [36, 83, "lime"], [40, 77, "red"]]) c.set(x, 0, z, w + "_wool");

  // Portal arches
  for (const p of PORTALS) {
    c.at("village");
    c.box(11, 0, p.z, 11, 5, p.z + 4, "quartz_bricks"); c.box(11, 0, p.z + 1, 11, 3, p.z + 3, "air"); c.set(11, 5, p.z + 2, "gold_block");
    c.box(10, 0, p.z + 1, 10, 3, p.z + 3, p.color + "_stained_glass"); c.box(9, 0, p.z + 1, 9, 3, p.z + 3, LIGHT);
    c.box(11, -1, p.z + 1, 13, -1, p.z + 3, p.color + "_concrete");
  }

  // Street lamps
  c.at("details");
  for (const x of [18, 24, 52, 58]) for (const z of [73, 87]) { c.box(x, 0, z, x, 3, z, "spruce_fence"); c.set(x, 4, z, lantern()); }

  // Three plots along the north road
  for (const [i, x] of [[0, 72], [1, 96], [2, 120]]) {
    const col = ["red", "yellow", "light_blue"][i];
    c.at("village");
    c.walls(x, 0, 8, x + 17, 0, 21, "stone_brick_wall"); c.walls(x, -1, 8, x + 17, -1, 21, col + "_concrete");
    c.box(x + 8, 0, 21, x + 9, 0, 21, "air");
    c.at("details"); for (const [a, b] of [[0, 8], [17, 8], [0, 21], [17, 21]]) c.set(x + a, 1, b, lantern());
  }

  // Outer rampart
  c.at("foundations");
  c.walls(0, MINY, 0, 159, -1, 159, (x, y, z) => ((x + z) % 12 < 2 ? "polished_andesite" : "stone_bricks"));
  c.at("walls"); c.walls(0, 0, 0, 159, 1, 159, "stone_bricks");
  for (let i = 0; i < 160; i++) if (i % 3 !== 2) for (const [x, z] of [[i, 0], [i, 159], [0, i], [159, i]]) c.set(x, 2, z, "stone_bricks");
  c.at("details"); for (let i = 6; i < 158; i += 12) for (const [x, z] of [[i, 0], [i, 159], [0, i], [159, i]]) { c.set(x, 2, z, "stone_bricks"); c.set(x, 3, z, lantern()); }

  // South gate: steps up to the rampart top, level with the ground outside
  c.at("foundations"); c.box(1, -1, 61, 18, -1, 65, "cobblestone"); c.box(14, -1, 61, 18, -1, 74, "cobblestone");
  c.at("walls"); c.box(0, 0, 61, 0, 2, 65, "stone_bricks"); c.box(0, 3, 61, 0, 8, 65, "air");
  for (let i = 1; i <= 3; i++) { c.box(i, 0, 61, i, 3 - i, 65, "stone_bricks"); c.box(i, 3 - i, 61, i, 3 - i, 65, stair("stone_brick_stairs", "west")); }
  for (const z of [60, 66]) c.box(0, 0, z, 1, 8, z, "brick_block");
  c.box(0, 8, 60, 1, 8, 66, "smooth_sandstone"); crenels(c, 0, 60, 0, 66, 9, "smooth_sandstone");
  c.at("details"); for (const z of [62, 64]) c.set(0, 7, z, lantern(true));
}
const MINY = -14;
