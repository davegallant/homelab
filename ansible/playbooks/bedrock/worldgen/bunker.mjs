// The bunker below the castle, and the hidden shafts between the landmarks and their stations. Place after the subway lines.
import { FLOOR, LINES, HATCHES } from "../pack/scripts/subway.js";
import { Cells } from "./landmarks.mjs";
import { network, shell, hollow } from "./subway.mjs";
import { HALLS, STATION } from "./shinkansen.mjs";
import { STATIONS } from "../pack/scripts/shinkansen.js";
const F = FLOOR + 1, WALL = "polished_deepslate", GLOW = "shroomlight", RISE = { e: 0, w: 1, s: 2, n: 3 };
const stair = (id, d) => `${id}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`, log = (axis) => `stripped_dark_oak_log|pillar_axis=${axis}`, BARREL = "barrel|facing_direction=1";
// Inside of each room: [x1, z1, x2, z2]
export const ROOMS = { map: [-94, -116, -82, -106], store: [-80, -116, -72, -106], farm: [-64, -116, -52, -106], bunks: [-94, -100, -82, -88], armoury: [-80, -100, -72, -88], lounge: [-70, -100, -52, -88] };
const HALLWAY = [[-95, -104, -48, -102], [-50, -101, -48, -87]], DOORS = [[-96, -104, -96, -102], [-50, -86, -48, -86], [-89, -105, -87, -105], [-77, -105, -75, -105], [-59, -105, -57, -105], [-89, -101, -87, -101], [-77, -101, -75, -101], [-62, -101, -60, -101]];
const FLOORS = { map: "polished_blackstone", store: "spruce_planks", farm: "mossy_stone_bricks", bunks: "dark_oak_planks", armoury: "polished_andesite", lounge: "dark_oak_planks" };

// Keep what the lines already built: open cells stay open, walls stay in the station's style
function carve(c, open, material, was = network()) { const mine = new Cells(); shell(mine, open, material); for (const [k, b] of mine) if (open.has(k) || !was.has(k)) c.set(k, b); }

export function bunker(c) {
  const open = new Map(), inRoom = (x, z) => Object.keys(ROOMS).find((id) => { const [a, b, p, q] = ROOMS[id]; return x >= a && x <= p && z >= b && z <= q; });
  for (const [a, b, p, q] of Object.values(ROOMS)) hollow(open, a, F, b, p, F + 4, q); for (const [a, b, p, q] of HALLWAY) hollow(open, a, F, b, p, F + 3, q); for (const [a, b, p, q] of DOORS) hollow(open, a, F, b, p, F + 2, q);
  carve(c, open, (x, y, z) => (y === FLOOR ? FLOORS[inRoom(x, z)] ?? "deepslate_tiles" : (x + 2 * z) % 11 === 0 ? "cracked_deepslate_bricks" : y === F ? WALL : "deepslate_bricks"));
  const put = (x, y, z, b) => c.put(x, y, z, b), box = (...q) => c.box(...q);
  for (let x = -93; x <= -48; x += 5) put(x, F + 4, -103, GLOW); for (const z of [-99, -94, -89]) put(-49, F + 4, z, GLOW); for (const x of [-88, -76, -61]) for (const z of [-105, -101]) put(x, F + 3, z, GLOW);
  for (const [a, b, p, q] of Object.values(ROOMS)) for (let x = a + 1; x < p + 2; x += 3) for (let z = b + 1; z < q + 2; z += 3) put(Math.min(x, p), F + 5, Math.min(z, q), GLOW);

  // Map room: the lines on the north wall, west on the left, and a table
  { const dot = (u, v, b) => put(-94 + u, F + 4 - v, -117, b), run = (u1, v1, u2, v2, b) => { for (let u = Math.min(u1, u2); u <= Math.max(u1, u2); u++) for (let v = Math.min(v1, v2); v <= Math.max(v1, v2); v++) dot(u, v, b); };
    run(0, 0, 12, 4, "black_concrete"); run(4, 0, 4, 2, LINES.red.color); run(0, 2, 4, 2, LINES.red.color); run(4, 2, 12, 2, LINES.blue.color); run(9, 3, 9, 4, LINES.yellow.color); run(6, 4, 9, 4, LINES.yellow.color);
    for (const [u, v] of [[4, 0], [4, 1], [0, 2], [7, 2], [9, 2], [12, 2], [6, 4]]) dot(u, v, "sea_lantern"); dot(4, 2, "gold_block");
    box(-90, F, -112, -86, F, -110, "dark_oak_planks"); box(-90, F + 1, -112, -86, F + 1, -110, "green_carpet"); put(-88, F + 1, -111, "lantern|hanging=false"); for (const x of [-90, -88, -86]) { put(x, F, -113, stair("spruce", "n")); put(x, F, -109, stair("spruce", "s")); }
    for (const x of [-94, -82]) box(x, F, -115, x, F + 2, -112, "bookshelf"); }
  // Bunks: beds along the south wall, two high at the ends, each with a barrel. The game adds the foot of a bed itself.
  for (const x of [-93, -91, -89, -87, -85, -83]) { put(x, F, -88, "bed|direction=0,head_piece_bit=true"); put(x, F, -89, "air"); put(x + 1, F, -88, BARREL); put(x + 1, F + 1, -88, "lantern|hanging=false"); }
  box(-92, F, -94, -84, F, -92, "red_carpet"); for (const z of [-98, -96]) { put(-94, F, z, BARREL); put(-82, F, z, BARREL); }
  // Storeroom
  for (const x of [-80, -72]) { box(x, F, -116, x, F + 1, -107, BARREL); box(x, F + 2, -116, x, F + 2, -107, "spruce_planks"); } box(-77, F, -116, -75, F, -116, "crafting_table"); put(-78, F, -116, "furnace|minecraft:cardinal_direction=south"); put(-74, F, -116, "furnace|minecraft:cardinal_direction=south");
  box(-77, F, -112, -75, F, -110, "hay_block|pillar_axis=y"); put(-76, F + 1, -111, "hay_block|pillar_axis=y");
  // Farm: beds of crops along channels of water
  for (const [x1, x2, crop] of [[-64, -61, "wheat|growth=7"], [-56, -52, "carrots|growth=7"]]) { box(x1, FLOOR, -116, x2, FLOOR, -108, "farmland|moisturized_amount=7"); box(x1, F, -116, x2, F, -108, crop); box(x1 + 2, FLOOR, -116, x1 + 2, FLOOR, -108, "water"); box(x1 + 2, F, -116, x1 + 2, F, -108, "air"); box(x1 - 1, FLOOR - 1, -117, x2 + 1, FLOOR - 1, -107, WALL); }
  put(-60, F, -116, "composter"); put(-57, F, -116, BARREL);
  // Armoury
  put(-80, F, -98, "smithing_table"); put(-80, F, -97, "grindstone|attachment=standing,direction=0"); put(-80, F, -96, "anvil|minecraft:cardinal_direction=west"); for (const z of [-94, -91]) box(-80, F, z, -80, F + 2, z, "iron_block"); box(-80, F, -93, -80, F + 2, -92, "iron_bars");
  box(-72, F, -98, -72, F, -90, "polished_blackstone"); for (const [z, b] of [[-97, "gold_block"], [-94, "diamond_block"], [-91, "emerald_block"]]) put(-72, F + 1, z, b); for (const x of [-78, -76, -74]) { box(x, F, -88, x, F, -88, "hay_block|pillar_axis=y"); put(x, F + 1, -88, "target"); }
  // Lounge: a fish tank in the south wall, sofas round a rug, a jukebox and a bar
  box(-68, F, -88, -62, F + 3, -88, "glass"); box(-68, F, -87, -62, F + 3, -87, "water"); box(-69, F - 1, -86, -61, F + 4, -86, WALL); box(-68, F - 1, -87, -62, F - 1, -87, "sea_lantern"); box(-68, F + 4, -87, -62, F + 4, -87, WALL); for (const x of [-69, -61]) box(x, F - 1, -87, x, F + 4, -87, WALL);
  box(-67, F, -95, -63, F, -92, "cyan_carpet"); for (const x of [-67, -65, -63]) put(x, F, -96, stair("spruce", "n")); for (const z of [-94, -93]) { put(-69, F, z, stair("spruce", "w")); put(-61, F, z, stair("spruce", "e")); }
  put(-70, F, -99, "jukebox"); put(-70, F, -98, "noteblock"); box(-56, F, -96, -56, F, -91, log("z")); put(-56, F, -90, "air"); box(-52, F, -97, -52, F + 1, -89, BARREL); for (const z of [-95, -93, -91]) put(-58, F, z, stair("spruce", "w"));
  return c;
}

// One hidden way out: a shaft of three columns, and the passage at its foot
export function exit(c, id) {
  const { lift: l, drop: d, floor, side: s, ways, button, look } = HATCHES[id], open = new Map();
  if (id === "fuji") shrine(c);
  c.box(l.x - 1, FLOOR - 3, l.z - 1, d.x + 1, l.y - 1, l.z + 1, WALL);
  const foot = new Map(); for (const [a, b, p, q] of ways) hollow(open, a, F, b, p, F + 3, q); hollow(open, d.x, F, d.z + s, d.x, F + 2, d.z + s); hollow(open, l.x, F, l.z + s, l.x, F + 1, l.z + s);
  carve(foot, open, (x, y) => (y === FLOOR ? "deepslate_tiles" : WALL), id === "bunker" ? new Map([...network(), ...UNDER.bunker().cells]) : Object.hasOwn(STATIONS, id) ? STATION(id) : undefined); for (const [k, b] of foot) if (b === "air" || !c.has(k)) c.set(k, b);
  // A lamp in the passage's floor every third block, off the shaft
  for (const [a, b, p, q] of ways) for (let x = a; x <= p; x += 1) for (let z = b; z <= q; z++) if ((x - a) % 3 === 1 && (z - b) % 3 === (q - b < 3 ? (q - b) >> 1 : 1)) c.put(x, FLOOR, z, "sea_lantern");
  c.put(l.x, FLOOR, l.z, "soul_sand"); c.box(l.x, F, l.z, l.x, l.y - 1, l.z, "water"); c.box(l.x, F, l.z + s, l.x, F + 1, l.z + s, "wall_sign|facing_direction=5");
  c.put(d.x, FLOOR - 3, d.z, "soul_sand"); c.box(d.x, FLOOR - 2, d.z, d.x, FLOOR, d.z, "water"); c.box(d.x, F, d.z, d.x, d.y - 1, d.z, "air");
  c.put(l.x, l.y, l.z, floor); c.put(d.x, d.y, d.z, floor); c.put(button.x, button.y, button.z, look);
  return c;
}

// A small stone shrine beside Mount Fuji's trail. It hides the way down; everything else keeps out of sight.
export function shrine(c) {
  const { lift: l } = HATCHES.fuji, x1 = l.x - 1, x2 = l.x + 4, z1 = l.z - 2, z2 = l.z + 2, y = l.y;
  c.box(x1, y, z1, x2, y, z2, "stone_bricks"); c.box(x1, y + 1, z1, x2, y + 3, z2, "air");
  c.box(x1, y + 1, z1, x1, y + 3, z2, "mossy_stone_bricks"); for (const z of [z1, z2]) { c.box(x1, y + 1, z, x2 - 1, y + 3, z, "stone_bricks"); c.box(x2, y + 1, z, x2, y + 3, z, log("y")); }
  c.box(x1 - 1, y + 4, z1 - 1, x2 + 1, y + 4, z2 + 1, "deepslate_tiles"); c.box(x1, y + 5, z1 + 1, x2, y + 5, z2 - 1, "deepslate_tiles"); c.box(x1 + 1, y + 6, l.z, x2 - 1, y + 6, l.z, "deepslate_tiles");
  c.put(x2 - 1, y + 3, l.z, "lantern|hanging=true");
  return c;
}
const around = (cells) => { const p = [...cells.keys()].map((k) => k.split(",").map(Number)); return [[0, 2, Math.min], [0, 2, Math.max]].flatMap(([a, b, f]) => [a, b].map((i) => p.reduce((m, q) => f(m, q[i]), p[0][i]))); };
const alone = (f) => () => { const cells = f(new Cells()); return { cells, legs: [around(cells)] }; };
export const UNDER = { bunker: alone(bunker), ...Object.fromEntries(Object.keys(HATCHES).map((id) => [`exit-${id}`, alone((c) => exit(c, id))])) };
// The whole underground but for the Shinkansen's tunnel, in the order it is placed
export function everything() { const c = new Cells(network()), { bunker: rooms, ...exits } = UNDER; for (const q of [rooms().cells, ...HALLS(), ...Object.values(exits).map((f) => f().cells)]) for (const [k, b] of q) c.set(k, b); return c; }
