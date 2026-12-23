import { roundTower, crenels, gableX, spiral, cone, stair, slab, log, lantern, pistonDoor, GLASS, LIGHT, BLUE } from "./parts.mjs";

const F = 6; // castle floor (walking level) on top of the podium
export const CASTLE = { x1: 72, x2: 140, z1: 36, z2: 124, floor: F, mid: 80 };

function tallWindow(c, x, y, z, h, along) {
  const d = along === "x" ? [1, 0] : [0, 1];
  for (let i = -1; i <= 2; i++) for (let k = -1; k <= h; k++) {
    const edge = i === -1 || i === 2 || k === -1 || (k === h && true);
    c.set(x + d[0] * i, y + k, z + d[1] * i, edge ? "quartz_bricks" : GLASS);
  }
}

function wing(c, x1, x2, z1, z2, h, hallSide) {
  c.at("walls");
  c.walls(x1, F, z1, x2, F + h, z2, "smooth_quartz");
  c.walls(x1, F, z1, x2, F + 1, z2, "stone_bricks");
  c.walls(x1, F + 8, z1, x2, F + 8, z2, "quartz_bricks");
  c.box(x1 + 1, F - 1, z1 + 1, x2 - 1, F - 1, z2 - 1, log("dark_oak_log", "x"));
  c.box(x1 + 1, F + 8, z1 + 1, x2 - 1, F + 8, z2 - 1, "spruce_planks");
  c.box(x1 + 1, F + h, z1 + 1, x2 - 1, F + h, z2 - 1, "dark_oak_planks");
  const out = hallSide === z1 ? z2 : z1;
  for (let x = x1 + 4; x < x2 - 3; x += 5) for (const y of [F + 2, F + 11]) tallWindow(c, x, y, out, 4, "x");
  c.box((x1 + x2) / 2 - 1, F, hallSide, (x1 + x2) / 2 + 1, F + 4, hallSide, "air");
  // Stairs to the upper floor.
  for (let i = 0; i < 9; i++) {
    c.box(x1 + 2 + i, F + 9, z1 + 2, x1 + 2 + i, F + 9, z1 + 3, "air");
    c.box(x1 + 2 + i, F + 8, z1 + 2, x1 + 2 + i, F + 8, z1 + 3, "air");
    c.box(x1 + 2 + i, F + i, z1 + 2, x1 + 2 + i, F + i, z1 + 3, stair("spruce_stairs", "east"));
  }
  c.at("roofs");
  gableX(c, x1, x2, z1, z2, F + h + 1, 1.4, "smooth_quartz");
  c.at("details");
  for (let x = x1 + 4; x < x2; x += 6) for (const y of [F + 7, F + h - 1]) c.set(x, y, (z1 + z2) / 2, lantern(true));
}

export function castle(c) {
  const { x1, x2, z1, z2, mid } = CASTLE;
  // Podium
  c.at("foundations");
  c.box(x1, 0, z1, x2, F - 1, z2, (x, y, z) =>
    y === F - 1 ? ((x + z) % 7 === 0 ? "polished_andesite" : "stone_bricks") : "stone_bricks");
  // Grand staircase
  for (let i = 0; i < F; i++) {
    c.box(60 + i, 0, mid - 6, 66, i, mid + 6, "stone_bricks");
    c.box(60 + i, i, mid - 5, 60 + i, i, mid + 5, stair("quartz_stairs", "east"));
  }
  c.box(66, 0, mid - 11, 72, F - 1, mid + 11, "stone_bricks");
  for (const z of [mid - 6, mid + 6]) c.box(60, 0, z, 66, F, z, "chiseled_stone_bricks");

  // Curtain wall, three thick with a walkway
  c.at("walls");
  const top = F + 9;
  c.box(x1 - 1, F, z1, x1 + 1, top, z2, "smooth_quartz"); c.box(x2 - 1, F, z1, x2 + 1, top, z2, "smooth_quartz");
  c.box(x1, F, z1 - 1, x2, top, z1 + 1, "smooth_quartz"); c.box(x1, F, z2 - 1, x2, top, z2 + 1, "smooth_quartz");
  for (const x of [x1 - 1, x2 + 1]) c.box(x, 0, z1, x, F + 1, z2, "stone_bricks");
  for (const z of [z1 - 1, z2 + 1]) c.box(x1, 0, z, x2, F + 1, z, "stone_bricks");
  crenels(c, x1 - 1, z1, x1 - 1, z2, top + 1, "quartz_bricks"); crenels(c, x2 + 1, z1, x2 + 1, z2, top + 1, "quartz_bricks");
  crenels(c, x1, z1 - 1, x2, z1 - 1, top + 1, "quartz_bricks"); crenels(c, x1, z2 + 1, x2, z2 + 1, top + 1, "quartz_bricks");

  // Corner towers, open to the courtyard and to the walkway
  for (const [x, z, sx, sz] of [[x1, z1, 1, 1], [x1, z2, 1, -1], [x2, z1, -1, 1], [x2, z2, -1, -1]]) {
    c.at("walls").disc(x, 0, z, 6, "stone_bricks");
    for (let y = 1; y < F - 1; y++) c.disc(x, y, z, 6, "stone_bricks");
    roundTower(c, x, z, 6, F - 1, F + 25, 18, { base: 3 });
    c.at("walls");
    for (let i = 3; i <= 6; i++) c.box(x + sx * i, F, z + sz * i, x + sx * (i - 1), F + 2, z + sz * i, "air");
    c.box(x + sx * 5, top + 1, z, x + sx * 7, top + 3, z, "air"); c.box(x, top + 1, z + sz * 5, x, top + 3, z + sz * 7, "air");
  }

  // Red-brick gatehouse, as at Neuschwanstein
  c.box(66, F, mid - 10, 78, F + 17, mid + 10, "brick_block");
  c.box(67, F, mid - 9, 77, F + 16, mid + 9, "air");
  c.box(67, F, mid - 9, 77, F + 9, mid + 9, "brick_block");
  for (const y of [F + 10, F + 17]) c.walls(66, y, mid - 10, 78, y, mid + 10, "smooth_sandstone");
  for (let z = -3; z <= 3; z++) c.box(66, F, mid + z, 78, F + 7 - Math.floor(Math.abs(z) ** 1.6 / 2), mid + z, "air");
  c.box(68, F + 6, mid - 2, 68, F + 7, mid + 2, "iron_bars");
  for (let z = mid - 6; z <= mid + 6; z += 4) for (const x of [66, 78]) c.box(x, F + 12, z - 1, x, F + 14, z, GLASS);
  for (const x of [66, 78]) crenels(c, x, mid - 10, x, mid + 10, F + 18, "smooth_sandstone");
  c.box(66, F + 17, mid - 10, 78, F + 17, mid + 10, "smooth_sandstone");
  for (const s of [-1, 1]) roundTower(c, 67, mid + s * 11, 4, F - 1, F + 25, 14, { wall: "brick_block", climb: false });
  c.at("walls"); c.box(66, 0, mid - 15, 71, F - 1, mid - 7, "stone_bricks"); c.box(66, 0, mid + 7, 71, F - 1, mid + 15, "stone_bricks");

  // Great hall
  const hx1 = 98, hx2 = 132, hz1 = 62, hz2 = 98, H = 26;
  c.box(hx1, F, hz1, hx2, F + H, hz2, (x, y, z) => {
    const wall = x === hx1 || x === hx2 || z === hz1 || z === hz2;
    if (!wall) return y === F + 14 ? "dark_oak_planks" : y === F + H ? "quartz_block" : "air";
    if (y < F + 2) return "stone_bricks";
    if (y === F + 14 || y === F + H) return "quartz_bricks";
    return "smooth_quartz";
  });
  c.box(hx1 + 1, F - 1, hz1 + 1, hx2 - 1, F - 1, hz2 - 1, (x, y, z) => ((x >> 1) + (z >> 1)) % 2 ? "polished_blackstone" : "smooth_quartz");
  c.box(hx1 + 1, F - 1, mid - 1, hx2 - 1, F - 1, mid + 1, "red_wool");
  for (let x = hx1 + 5; x < hx2 - 3; x += 6) for (const z of [hz1, hz2]) { tallWindow(c, x, F + 5, z, 7, "x"); tallWindow(c, x, F + 17, z, 6, "x"); }
  for (const z of [mid - 13, mid - 8, mid + 7, mid + 12]) { tallWindow(c, hx1, F + 3, z, 8, "z"); tallWindow(c, hx1, F + 17, z, 6, "z"); }
  // Portal and rose window
  for (let z = -3; z <= 3; z++) c.box(hx1, F, mid + z, hx1, F + 9 - Math.floor(Math.abs(z) ** 1.6 / 2), mid + z, Math.abs(z) === 3 ? "gold_block" : "air");
  for (let dz = -5; dz <= 5; dz++) for (let dy = -5; dy <= 5; dy++) {
    const d = Math.hypot(dz, dy); if (d > 5.3) continue;
    c.set(hx1, F + 20 + dy, mid + dz, d > 4.2 ? "gold_block" : dz === 0 || dy === 0 || Math.abs(dz) === Math.abs(dy) ? "quartz_bricks" : ["magenta", "blue", "yellow", "red"][Math.floor(d * 1.2) % 4] + "_stained_glass");
  }
  // Pillars and chandeliers
  for (let x = hx1 + 5; x < hx2 - 4; x += 6) for (const z of [mid - 10, mid + 10]) {
    c.box(x, F, z, x, F + 13, z, "quartz_pillar|pillar_axis=y"); c.set(x, F + 13, z, "gold_block"); c.set(x, F, z, "chiseled_quartz_block|pillar_axis=y");
    c.box(x, F + 15, z, x, F + H - 1, z, log("stripped_dark_oak_log"));
  }
  c.at("details");
  for (let x = hx1 + 8; x < hx2 - 6; x += 8) for (const y of [F + 13, F + H - 1]) {
    c.box(x, y - 3, mid, x, y, mid, "iron_chain|pillar_axis=y"); c.set(x, y - 4, mid, "gold_block");
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.set(x + a, y - 4, mid + b, "glowstone"); c.set(x + 2 * a, y - 4, mid + 2 * b, "gold_block"); }
  }
  // Throne dais
  for (let i = 0; i < 3; i++) c.box(118 + i, F + i, mid - 6 + i, 124, F + i, mid + 6 - i, i === 2 ? "gold_block" : "purpur_block");
  for (const s of [-2, 2]) {
    c.set(122, F + 3, mid + s, stair("quartz_stairs", "east")); c.box(123, F + 3, mid + s, 123, F + 6, mid + s, "red_wool"); c.set(123, F + 7, mid + s, "gold_block");
  }
  // Banquet table
  for (const z of [mid - 6, mid + 6]) {
    c.box(102, F, z, 114, F, z, "dark_oak_fence"); c.box(102, F + 1, z, 114, F + 1, z, "white_carpet");
    for (let x = 102; x <= 114; x += 2) { c.set(x, F, z - 1, stair("dark_oak_stairs", "north")); c.set(x, F, z + 1, stair("dark_oak_stairs", "south")); }
    for (let x = 103; x <= 114; x += 4) c.set(x, F + 1, z, "candle|candles=3,lit=true");
  }
  // Ballroom and library upstairs
  c.at("walls");
  for (let x = 110; x <= 128; x += 4) for (const s of [-1, 1]) c.box(x, F + 15, mid + s * 13, x, F + 18, mid + s * 17, "bookshelf");
  c.box(100, F + 14, mid - 8, 108, F + 14, mid + 8, (x, y, z) => (x + z) % 2 ? "pink_glazed_terracotta" : "smooth_quartz");

  c.at("roofs");
  const ridge = gableX(c, hx1, hx2, hz1, hz2, F + H + 1, 1.5, "smooth_quartz");
  for (let x = hx1; x <= hx2; x += 2) c.set(x, ridge + 1, mid, "gold_block");
  // Front gable: clock-like roundel, slit windows and string courses
  for (let dz = -3; dz <= 3; dz++) for (let dy = -3; dy <= 3; dy++) { const d = Math.hypot(dz, dy); if (d < 3.3) c.set(hx1, F + H + 14 + dy, mid + dz, d > 2.2 ? "gold_block" : "blue_stained_glass"); }
  for (const s of [-1, 1]) for (const k of [3, 7]) { c.box(hx1, F + H + 4, mid + s * k, hx1, F + H + 8, mid + s * k, GLASS); c.set(hx1, F + H + 9, mid + s * k, "gold_block"); c.set(hx1, F + H + 3, mid + s * k, "gold_block"); }
  // Dormers
  for (let x = hx1 + 7; x < hx2 - 4; x += 9) for (const s of [-1, 1]) {
    const z = mid + s * 15;
    c.box(x - 1, F + H + 3, z, x + 1, F + H + 7, z + s * 2, "smooth_quartz"); c.box(x, F + H + 4, z + s * 2, x, F + H + 6, z + s * 2, GLASS);
    for (let i = 0; i < 4; i++) c.box(x - 2 + i, F + H + 8 + i, z - s, x + 2 - i < x - 2 + i ? x : x + 2 - i, F + H + 8 + i, z + s * 3, "lapis_block");
  }

  wing(c, 100, 130, 43, 60, 17, 60);
  wing(c, 100, 130, 100, 117, 17, 100);
  c.at("walls");
  for (const z of [60, 61, 62, 98, 99, 100]) c.box(114, F, z, 116, F + 4, z, "air");
  for (const z of [61, 99]) { c.box(113, F, z, 113, F + 5, z, "smooth_quartz"); c.box(117, F, z, 117, F + 5, z, "smooth_quartz"); c.box(113, F + 5, z, 117, F + 5, z, "smooth_quartz"); c.box(114, F - 1, z, 116, F - 1, z, "smooth_quartz"); }

  // Hall corner turrets
  for (const [x, z, h] of [[98, 62, 44], [98, 98, 38], [132, 62, 36], [132, 98, 48]]) roundTower(c, x, z, 4, F + 4, F + h, 17, { climb: false });

  // The keep: climbable to an open gallery
  const kx = 133, kz = mid, K = F + 76;
  roundTower(c, kx, kz, 7, F - 1, K, 30);
  c.at("walls");
  c.box(124, F, kz - 1, 129, F + 3, kz + 1, (x) => (x < 125 ? "purpur_block" : "air"));
  c.box(126, F + 15, kz - 1, 129, F + 17, kz + 1, "air");
  for (const y of [K - 18]) {
    c.disc(kx, y - 2, kz, 8, "quartz_bricks", 7); c.disc(kx, y - 1, kz, 9, "quartz_bricks", 7); c.disc(kx, y, kz, 10, "smooth_quartz", 7);
    c.disc(kx, y + 1, kz, 10, "diorite_wall", 9);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.box(kx + a * 7, y + 1, kz + b * 7, kx + a * 7, y + 3, kz + b * 7, "air");
  }
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = kx + a * 6, z = kz + b * 6;
    c.at("walls"); c.set(x, K - 14, z, "quartz_bricks"); c.disc(x, K - 13, z, 1, "quartz_bricks");
    for (let y = K - 12; y <= K - 3; y++) c.disc(x, y, z, 2, "smooth_quartz");
    c.box(x + a * 2, K - 8, z, x + a * 2, K - 6, z, GLASS);
    c.at("roofs"); cone(c, x, K - 2, z, 2.2, 11, false);
  }

  // Courtyard fountain and gardens
  c.at("details");
  const fx = 88;
  c.disc(fx, F - 1, mid, 7, "smooth_quartz"); c.disc(fx, F, mid, 6, "quartz_bricks", 5); c.disc(fx, F, mid, 5, "water");
  c.box(fx, F, mid, fx, F + 4, mid, "quartz_pillar|pillar_axis=y"); c.disc(fx, F + 3, mid, 2, "smooth_quartz"); c.set(fx, F + 5, mid, LIGHT);
  for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) c.set(fx + a, F - 1, mid + b, LIGHT);
  for (const [gz1, gz2] of [[44, 66], [94, 116]]) {
    c.box(80, F - 1, gz1, 94, F - 1, gz2, "grass_block");
    c.walls(80, F, gz1, 94, F, gz2, leaves2());
    c.box(86, F, gz1, 88, F, gz2, "air"); c.box(86, F - 1, gz1, 88, F - 1, gz2, "packed_mud");
    for (let z = gz1 + 2; z < gz2; z += 2) for (const x of [82, 84, 90, 92]) c.set(x, F, z, ["poppy", "cornflower", "oxeye_daisy", "allium"][(x + z) % 4]);
    for (const z of [gz1 + 5, gz2 - 5]) for (const x of [83, 91]) { c.box(x, F, z, x, F + 1, z, log("birch_log")); for (let i = 0; i < 5; i++) c.disc(x, F + 2 + i, z, 1.8 - i * 0.4, leaves2()); }
  }
  for (let z = 44; z <= 116; z += 9) for (const x of [79, 96]) { c.box(x, F, z, x, F + 2, z, "polished_blackstone_wall"); c.set(x, F + 3, z, lantern()); }
  for (let z = z1 + 10; z < z2 - 8; z += 8) for (const x of [x1, x2]) c.set(x, top + 1, z, lantern());
  for (let x = x1 + 10; x < x2 - 8; x += 8) for (const z of [z1, z2]) c.set(x, top + 1, z, lantern());

  // Secret vault inside the podium
  c.at("walls");
  c.box(80, 0, 95, 100, 4, 110, (x, y, z) => x === 80 || x === 100 || z === 95 || z === 110 || y === 0 && false ? "polished_deepslate" : "air");
  c.box(81, -1, 96, 99, -1, 109, "polished_blackstone");
  pistonDoor(c, 71, 0, 102, 1, "stone_bricks");
  c.at("walls").box(76, 0, 102, 80, 2, 103, "air");
  c.at("details");
  for (const [x, z, h] of [[84, 98, 2], [86, 107, 3], [92, 98, 3], [96, 105, 2]]) for (let i = 0; i < h; i++) c.disc(x, i, z, h - 1 - i, i === h - 1 ? "gold_block" : "raw_gold_block");
  c.box(98, 0, 101, 98, 1, 104, "diamond_block"); c.box(98, 0, 98, 98, 0, 99, "emerald_block");
  for (const x of [84, 90, 96]) for (const z of [99, 106]) c.set(x, 4, z, lantern(true));
}
const leaves2 = () => "oak_leaves|persistent_bit=true";
