// Lon Lon Ranch from Ocarina of Time, south-east of the CN Tower. Rules and positions: pack/scripts/ranch.js.
import { GROUND as G, SITE as S, CORRAL as C, LINE, SONG, SILO, depth, outerRail, innerRail, onTrack } from "../pack/scripts/ranch.js";
import { hash, treeCells } from "../pack/scripts/fuji.js";

const Y = G + 1, RISE = { e: 0, w: 1, s: 2, n: 3 }, FACE = { n: "north", s: "south", e: "east", w: "west" };
const stair = (wood, d) => `${wood}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`, log = (wood, axis = "y") => `${wood}_log|pillar_axis=${axis}`;
const gate = (d) => `spruce_fence_gate|minecraft:cardinal_direction=${FACE[d]}`, lamp = (hanging) => `lantern|hanging=${hanging}`;
const HAY = "hay_block|pillar_axis=y", BALE = "hay_block|pillar_axis=x", WATER = "cauldron|cauldron_liquid=water,fill_level=6", FENCE = "spruce_fence";
const pick = (list, x, z, s = 0) => list[Math.floor(hash(x, z, s) * list.length)];
const rubble = (x, y, z) => pick(["cobblestone", "cobblestone", "stone_bricks", "mossy_cobblestone", "andesite"], x * 31 + y * 17, z * 31 + y * 57, 3);

export function ranch(c) {
  const each = (x1, y1, z1, x2, y2, z2, f) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const b = f(x, y, z); if (b) c.put(x, y, z, b); } };
  const path = (x, z) => c.put(x, G, z, pick(["grass_path", "grass_path", "packed_mud", "coarse_dirt"], x, z, 4));
  const post = (x, z, tall = 1) => { c.box(x, Y, z, x, Y + tall, z, log("spruce")); c.put(x, Y + tall + 1, z, lamp(false)); };
  // Roof with its ridge along x: stairs up both sides, gable walls at the ends
  const roof = (x1, z1, x2, z2, y, wood, wall) => {
    for (let z = z1 - 1; z <= z2 + 1; z++) {
      const h = Math.min(z - z1 + 1, z2 + 1 - z), mid = z - z1 === z2 - z;
      for (const x of [x1, x2]) if (h > 0) c.box(x, y, z, x, y + h - 1, z, wall);
      c.box(x1 - 1, y + h, z, x2 + 1, y + h, z, mid ? `${wood}_planks` : stair(wood, z - z1 < z2 - z ? "s" : "n"));
    }
  };

  // Level ground on a stone footing, inside a rubble wall
  c.box(S.x1, Y, S.z1, S.x2, S.y2, S.z2, "air"); c.box(S.x1, 58, S.z1, S.x2, G - 1, S.z2, "dirt"); c.box(S.x1, G, S.z1, S.x2, G, S.z2, "grass_block");
  each(S.x1, S.y1, S.z1, S.x2, Y + 4, S.z2, (x, y, z) => {
    const ex = x === S.x1 || x === S.x2, ez = z === S.z1 || z === S.z2; if (!ex && !ez) return;
    if (y <= G) return "stone_bricks";
    const i = ex ? z - S.z1 : x - S.x1, pillar = i % 10 === 0 || (ex && ez) || (!ex && x === S.x2 - 1);
    return y === Y + 4 ? (pillar ? log("spruce") : "spruce_slab|minecraft:vertical_half=bottom") : pillar ? log("spruce") : rubble(x, y, z);
  });

  // Entrance arch and the road to the corral
  c.box(145, Y, S.z1, 151, Y + 5, S.z1, "air");
  for (const x of [143, 144, 152, 153]) c.box(x, Y, S.z1, x, Y + 7, S.z1, log(x % 9 < 8 && (x === 143 || x === 153) ? "spruce" : "dark_oak"));
  c.box(141, Y + 7, S.z1, 155, Y + 7, S.z1, log("dark_oak", "x")); c.box(142, Y + 8, S.z1, 154, Y + 9, S.z1, "spruce_planks"); c.box(141, Y + 10, S.z1, 155, Y + 10, S.z1, "dark_oak_slab|minecraft:vertical_half=bottom");
  for (const x of [146, 150]) c.put(x, Y + 6, S.z1, lamp(true));
  // A golden horseshoe over the gate
  for (const [x, y] of [[-1, 11], [1, 11], [-2, 12], [2, 12], [-2, 13], [2, 13], [-1, 13], [1, 13], [-1, 14], [0, 14], [1, 14]]) c.put(148 + x, Y + y, S.z1, "gold_block"); for (const x of [-1, 1]) c.put(148 + x, Y + 10, S.z1, "spruce_planks"); for (const x of [-2, 2]) c.put(148 + x, Y + 11, S.z1, "gold_block");
  c.box(145, 58, S.z1 - 5, 151, G - 2, S.z1 - 1, "dirt"); c.box(145, G, S.z1 - 5, 151, Y + 5, S.z1 - 1, "air"); c.box(145, G - 1, S.z1 - 5, 151, G - 1, S.z1 - 1, "packed_mud");

  // Corral: outer rail, dirt track, inner rail, paddock
  for (let z = C.z - C.b - 1; z <= C.z + C.b + 1; z++) for (let x = C.x - C.a - 1; x <= C.x + C.a + 1; x++) {
    if (outerRail(x, z) || innerRail(x, z)) c.put(x, Y, z, FENCE);
    if (onTrack(x, z) || outerRail(x, z)) c.put(x, G, z, pick(["coarse_dirt", "coarse_dirt", "packed_mud", "grass_path"], x, z, 5));
  }
  for (let z = S.z1; z < C.z - C.b + 2; z++) for (let x = 145; x <= 151; x++) if (z <= C.z - C.b || outerRail(x, z)) { path(x, z); if (z > S.z1) c.put(x, Y, z, "air"); }
  for (let z = C.z - C.b; z < C.z; z++) for (let x = 147; x <= 149; x++) if (innerRail(x, z)) c.put(x, Y, z, gate("n"));
  // Lamp posts around both rails
  for (let k = 0; k < 20; k++) for (const [rail, far] of [[outerRail, 60], [innerRail, 45]]) {
    const t = ((k + 0.5) * Math.PI) / 10, u = Math.cos(t), v = Math.sin(t);
    for (let q = far; q > 5; q -= 0.25) { const x = Math.round(C.x + u * q), z = Math.round(C.z + v * q); if (rail(x, z)) { if (/fence$/.test(c.get(`${x},${Y},${z}`))) post(x, z); break; } }
  }
  // Start line under a banner
  for (let z = C.z - C.b - 1; z < C.z - C.b + 12; z++) for (const x of [LINE, LINE + 1]) {
    if (onTrack(x, z)) c.put(x, G, z, (x + z) % 2 ? "black_concrete" : "white_concrete");
    if (x === LINE && (outerRail(x, z) || innerRail(x, z))) c.box(x, Y, z, x, Y + 6, z, log("dark_oak"));
    if (x === LINE && (onTrack(x, z) || outerRail(x, z) || innerRail(x, z))) for (const y of [7, 8]) c.put(x, Y + y, z, (y + z) % 2 ? "black_wool" : "white_wool");
  }
  // Jumps leave three blocks free on one side, so nobody has to jump
  const jump = (x, z, dx, dz, wide) => { for (let i = 0; i < 14; i++) { const u = x + dx * i, w = z + dz * i, d = depth(u, w); if (onTrack(u, w) && (wide ? d > 3.5 : d < 6.5)) c.put(u, Y, w, FENCE); } };
  jump(C.x + C.a, C.z, -1, 0, true); jump(166, C.z + C.b, 0, -1, false); jump(134, C.z + C.b, 0, -1, true); jump(C.x - C.a, C.z, 1, 0, false);

  // The spot where Malon sings: a note block with a button that calls Epona
  c.box(SONG.x - 1, G, SONG.z - 1, SONG.x + 1, G, SONG.z + 1, "polished_andesite"); c.put(SONG.x, Y, SONG.z, "noteblock"); c.put(SONG.x, SONG.y, SONG.z, "stone_button|facing_direction=1");
  for (const [x, z] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [2, -2], [-2, 2]]) c.put(SONG.x + x, Y, SONG.z + z, pick(["poppy", "cornflower", "dandelion"], x, z, 6));

  // Talon's house, on the left as you come in
  { const [x1, z1, x2, z2] = [158, -58, 178, -44], mid = -51, wood = log("dark_oak");
    c.box(x1, G, z1, x2, G, z2, "spruce_planks");
    each(x1, Y, z1, x2, Y + 9, z2, (x, y, z) => {
      const ex = x === x1 || x === x2, ez = z === z1 || z === z2, h = y - Y, i = ex ? z - z1 : x - x1; if (!ex && !ez) return h === 5 ? "spruce_planks" : undefined;
      if (h === 0) return rubble(x, y, z); if (ex && ez) return wood; if (h === 5 || h === 9) return log("dark_oak", ex ? "z" : "x"); if (i % 5 === 0) return wood;
      return (h === 2 || h === 3 || h === 7) && (i % 5 === 2 || i % 5 === 3) ? "glass" : "white_terracotta";
    });
    roof(x1, z1, x2, z2, Y + 10, "mangrove", "white_terracotta");
    c.box(x1, Y, mid - 1, x1, Y + 2, mid + 1, "air"); c.box(x1, Y, mid - 1, x1, Y, mid + 1, gate("w")); c.box(x1 - 1, Y + 3, mid - 2, x1 - 1, Y + 3, mid + 2, "mangrove_slab|minecraft:vertical_half=top");
    // Chimney, then downstairs: kitchen and cuccos. A stair along the south wall leads to the beds.
    c.box(x2 - 3, Y, z1 + 1, x2 - 1, Y + 1, z1 + 1, "brick_block"); c.put(x2 - 2, Y, z1 + 1, "campfire"); c.put(x2 - 2, Y + 1, z1 + 1, "air"); c.box(x2 - 2, Y + 6, z1 - 1, x2 - 1, Y + 16, z1 - 1, "brick_block"); c.box(x2 - 2, Y, z1 - 1, x2 - 1, Y + 5, z1 - 1, "brick_block");
    for (const x of [164, 165, 166]) c.put(x, Y, z1 + 3, "spruce_slab|minecraft:vertical_half=top"); c.put(163, Y, z1 + 3, stair("spruce", "w")); c.put(167, Y, z1 + 3, stair("spruce", "e"));
    for (const [x, z, b] of [[x1 + 1, z1 + 1, HAY], [x1 + 2, z1 + 1, HAY], [x1 + 1, z1 + 2, HAY], [x2 - 5, z1 + 1, "crafting_table"], [x2 - 6, z1 + 1, "barrel|facing_direction=1"], [x2 - 1, z1 + 4, WATER], [x2 - 1, z1 + 5, "barrel|facing_direction=1"]]) c.put(x, Y, z, b); c.put(x1 + 1, Y + 1, z1 + 1, HAY);
    for (let k = 0; k < 6; k++) { const x = x1 + 6 + k; for (const z of [z2 - 1, z2 - 2]) { c.box(x, Y, z, x, Y + k, z, "spruce_planks"); c.put(x, Y + k, z, stair("spruce", "e")); if (k > 0) c.put(x, Y + 5, z, k === 5 ? stair("spruce", "e") : "air"); } }
    for (const x of [161, 165, 169, 173]) c.put(x, Y + 4, mid, lamp(true));
    const up = Y + 6; for (const [x, z] of [[x2 - 2, z1 + 2], [x2 - 2, z1 + 5]]) { c.box(x - 2, up, z, x, up, z + 1, "white_wool"); c.box(x - 2, up, z, x - 1, up, z + 1, z === z1 + 2 ? "yellow_wool" : "light_blue_wool"); c.put(x + 1, up, z, "bookshelf"); }
    c.box(x1 + 6, up, z2 - 3, x1 + 10, up, z2 - 3, FENCE); c.put(x1 + 1, up, z1 + 1, "bookshelf"); c.put(x1 + 1, up, z1 + 2, "barrel|facing_direction=1");
    for (const x of [163, 171]) { c.box(x, Y + 9, z1 + 1, x, Y + 9, z2 - 1, log("dark_oak", "z")); c.put(x, Y + 8, mid, lamp(true)); }
    for (let x = 152; x < x1; x++) for (let z = mid - 1; z <= mid + 1; z++) path(x, z); }

  // Stable, on the right: ten stalls either side of an aisle
  { const [x1, z1, x2, z2] = [108, -59, 138, -43], mid = -51;
    c.box(x1, G, z1, x2, G, z2, "coarse_dirt"); c.box(x1, G, mid - 2, x2, G, mid + 2, "spruce_planks");
    each(x1, Y, z1, x2, Y + 5, z2, (x, y, z) => {
      const ex = x === x1 || x === x2, ez = z === z1 || z === z2, h = y - Y, i = ex ? z - z1 : x - x1; if (!ex && !ez) return;
      if ((ex && ez) || (ex ? i % 4 === 0 : i % 6 === 0)) return log("spruce"); if (h === 5) return log("spruce", ex ? "z" : "x"); if (h < 2) return rubble(x, y, z);
      return h === 3 && (ex ? i % 4 === 2 : i % 6 === 3) ? FENCE : "spruce_planks";
    });
    roof(x1, z1, x2, z2, Y + 6, "dark_oak", "spruce_planks");
    c.box(x2, Y, mid - 2, x2, Y + 4, mid + 2, "air"); c.box(x2, Y + 5, mid - 2, x2, Y + 5, mid + 2, log("dark_oak", "z"));
    for (const [near, far, d] of [[mid - 3, z1 + 1, "s"], [mid + 3, z2 - 1, "n"]]) for (let k = 0; k < 5; k++) {
      const a = x1 + 1 + 6 * k, lo = Math.min(near, far), hi = Math.max(near, far);
      c.box(a, Y, near, a + 4, Y, near, FENCE); c.box(a + 1, Y, near, a + 3, Y, near, gate(d));
      if (k < 4) { c.box(a + 5, Y, lo, a + 5, Y, hi, FENCE); c.box(a + 5, Y, near, a + 5, Y + 5, near, log("spruce")); }
      c.put(a, G, far, HAY); c.put(a + 4, G, far, WATER); // sunk, or horses climb out over them
    }
    for (let k = 0; k < 6; k++) { const x = x1 + 6 * k; if (k && k < 5) { c.box(x, Y + 6, z1 + 1, x, Y + 6, z2 - 1, log("spruce", "z")); c.put(x, Y + 5, mid, lamp(true)); } }
    for (const [y, a] of [[0, 1], [1, 1], [2, 0]]) for (let z = mid - a; z <= mid + a; z++) c.put(x1 + 1, Y + y, z, BALE);
    for (let x = x2 + 1; x < 145; x++) for (let z = mid - 2; z <= mid + 2; z++) path(x, z); }

  // Stone silo in the far corner
  { const { x: X, z: Z, r } = SILO, top = Y + 21, disc = (y, q, f) => { const R = Math.ceil(q); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const d = Math.hypot(a, b); if (d <= q + 0.2) { const m = f(X + a, Z + b, d); if (m) c.put(X + a, y, Z + b, m); } } };
    for (let y = G; y <= top; y++) disc(y, r, (x, z, d) => (d > r - 0.9 ? rubble(x, y, z) : y === G || y === Y + 9 ? (y === G ? "coarse_dirt" : "spruce_planks") : "air"));
    for (let h = 0; h <= 9; h++) disc(top + 1 + h, r + 1 - h * 0.88, (x, z, d) => (d > r - 0.6 - h * 0.9 || h === 9 ? "dark_oak_planks" : "air"));
    c.box(X, top + 11, Z, X, top + 12, Z, "lightning_rod|facing_direction=1"); c.put(X, top + 11, Z, "gold_block");
    c.box(X - r, Y, Z - 1, X - r + 1, Y + 2, Z + 1, "air"); c.box(X - r, Y, Z - 1, X - r, Y, Z + 1, gate("w"));
    for (const y of [Y + 5, Y + 13, Y + 18]) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (b !== r || y > Y + 9) c.box(X + a, y, Z + b, X + a, y + 1, Z + b, "glass");
    for (let y = Y; y <= Y + 9; y++) { c.put(X, y, Z + r - 1, "ladder|facing_direction=2"); }
    c.put(X, Y + 8, Z, lamp(true)); c.box(X - 1, Y + 10, Z - 4, X + 2, Y + 11, Z - 3, BALE); c.box(X - 1, Y + 10, Z - 2, X, Y + 10, Z - 2, BALE); c.put(X + 4, Y + 10, Z, lamp(false)); c.put(X + 4, Y, Z + 2, WATER); c.put(X + 4, Y, Z - 2, HAY); c.put(X + 3, Y, Z - 3, HAY); }

  // Cow pasture along the back wall
  { const [x1, x2, z1] = [106, 176, 53]; c.box(x1, Y, z1, x2, Y, z1, FENCE); for (const x of [x1, x2]) c.box(x, Y, z1, x, Y, S.z2 - 1, FENCE); c.box(140, Y, z1, 142, Y, z1, gate("n"));
    for (const x of [x1, 120, 139, 143, 160, x2]) post(x, z1); for (const x of [126, 127, 128, 152, 153, 154]) c.put(x, Y, S.z2 - 2, WATER); for (const [x, z] of [[112, 62], [113, 62], [168, 61], [169, 61]]) c.put(x, Y, z, HAY); c.put(112, Y + 1, 62, HAY); }

  // Hay, barrels, lamps and trees in the yard
  for (const [x, z, h] of [[141, -46, 1], [141, -45, 1], [142, -46, 0], [155, -60, 1], [156, -60, 0], [155, -59, 0], [182, -34, 1], [183, -34, 0], [104, -32, 0], [105, -32, 1]]) c.box(x, Y, z, x, Y + h, z, HAY);
  for (const [x, z] of [[156, -47], [156, -46], [141, -57]]) c.put(x, Y, z, "barrel|facing_direction=1"); for (const x of [153, 154, 155]) c.put(x, Y, -36, WATER);
  for (const z of [-60, -44, -32]) for (const x of [143, 153]) post(x, z, 2);
  for (const [x, z, h] of [[99, -58, 7], [100, -40, 6], [187, -57, 7], [196, -46, 6], [192, -32, 7], [128, -34, 6], [99, 57, 7], [198, -20, 6], [98, -22, 6]]) for (const [a, b, e, m] of treeCells({ x, y: Y, z, kind: "oak", h })) c.put(a, b, e, m);
  // Wild flowers and grass
  each(S.x1 + 1, Y, S.z1 + 1, S.x2 - 1, Y, S.z2 - 1, (x, y, z) => (c.get(`${x},${y},${z}`) === "air" && c.get(`${x},${G},${z}`) === "grass_block" && hash(x, z, 8) < 0.12 ? pick(["short_grass", "short_grass", "short_grass", "short_grass", "poppy", "dandelion", "cornflower"], x, z, 9) : undefined));
  return { name: "Lon Lon Ranch", cells: c, view: [148.5, Y, S.z1 + 4.5], look: [148, Y + 1, C.z] };
}
