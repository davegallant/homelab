// The Shinkansen's halls and its tunnel, 4,300 blocks across the grain of the grid. Positions: pack/scripts/shinkansen.js.
// The halls are cells. The tunnel between them is boxes, row by row (a row is one z): solid first, then dug out.
import { FLOOR } from "../pack/scripts/hatches.js";
import { START, LENGTH, HALL, IN, WIDE, STUB, STATIONS, NEW, SIGNS, SIDE, WAY, at, along, spotAt, local } from "../pack/scripts/shinkansen.js";
import { Cells, bounds } from "./landmarks.mjs";
import { dig, hollow, shell } from "./underground.mjs";
import { areas } from "./areas.mjs";
const F = FLOOR + 1, WALL = 1.5, WHITE = "white_concrete", BLUE = "blue_concrete", TILE = "deepslate_tiles", RAIL = "polished_andesite", LAMP = "sea_lantern", HIGH = 5, TALL = 7;
const THEMES = {
  bunker: { wall: WHITE, rib: "light_gray_concrete", floor: "smooth_stone" }, pyramid: { wall: "smooth_sandstone", rib: "gold_block", floor: "cut_sandstone" },
  pisa: { wall: "smooth_quartz", rib: "green_terracotta", floor: "polished_diorite" },
  tajmahal: { wall: "smooth_quartz", rib: "smooth_red_sandstone", floor: "polished_diorite" },
  greatwall: { wall: "smooth_stone", rib: "red_concrete", floor: "polished_andesite" },
  himeji: { wall: "white_concrete", rib: "pink_concrete", floor: "polished_andesite" },
  machupicchu: { wall: "polished_diorite", rib: "mossy_stone_bricks", floor: "polished_andesite" },
  claw: { wall: "white_concrete", rib: "orange_concrete", floor: "smooth_quartz" }, fuji: { wall: "white_terracotta", rib: "red_concrete", floor: "spruce_planks" },
  colosseum: { wall: "smooth_sandstone", rib: "quartz_pillar|pillar_axis=y", floor: "cut_sandstone" }, cntower: { wall: "white_concrete", rib: "red_concrete", floor: "smooth_stone" },
  ranch: { wall: "spruce_planks", rib: "hay_block|pillar_axis=y", floor: "oak_planks" }, chateau: { wall: "brick_block", rib: "waxed_copper", floor: "polished_andesite" },
  palace: { wall: "smooth_quartz", rib: "gold_block", floor: "polished_diorite" },
  bigben: { wall: "smooth_sandstone", rib: "green_concrete", floor: "polished_andesite" },
  eiffel: { wall: "smooth_sandstone", rib: "waxed_exposed_copper", floor: "polished_diorite" },
  petra: { wall: "smooth_red_sandstone", rib: "pink_terracotta", floor: "cut_red_sandstone" },
  niagara: { wall: "light_blue_terracotta", rib: "white_concrete", floor: "polished_andesite" },
  kruger: { wall: "packed_mud", rib: "stripped_oak_wood", floor: "polished_granite" },
  lodge: { wall: "stripped_spruce_wood", rib: "dark_prismarine", floor: "polished_granite" },
};
// The concourse between the bunker's hallway and its platform. It belongs to the bunker's rooms, so it is there before the hall
let hub; export function concourse() {
  if (hub) return hub; const c = (hub = new Cells()), open = new Map(), [x1, z1, x2, z2] = [-58, -85, -42, -75]; hollow(open, x1, F, z1, x2, F + 5, z2);
  shell(c, open, (x, y, z) => (y === FLOOR ? "smooth_stone" : y > F + 5 ? WHITE : y === F + 1 ? BLUE : (x < x1 || x > x2 ? z + 80 : x + 50) % 4 === 0 ? "light_gray_concrete" : WHITE));
  for (let x = x1 + 2; x <= x2; x += 4) for (const z of [-83, -80, -77]) c.put(x, F + 6, z, LAMP);
  for (const x of [-57, -53, -46, -42]) for (const z of [-84, -76]) c.put(x, FLOOR, z, LAMP); for (const x of [-54, -45]) for (const z of [-82, -78]) c.put(x, FLOOR, z, LAMP);
  c.box(-49, FLOOR, -85, -49, FLOOR, -80, "yellow_concrete"); c.box(-58, FLOOR, -80, -49, FLOOR, -80, "yellow_concrete"); // a line on the floor leads to the trains
  for (const z of [-83, -77]) for (const x of [-56, -44]) { c.put(x, F, z, "flowering_azalea"); c.put(x, FLOOR, z, "moss_block"); }
  for (const z of [-82, -81, -79, -78]) c.put(-42, F, z, "spruce_stairs|weirdo_direction=0,upside_down_bit=false"); // benches
  return c;
}
const reach = Math.ceil((HALL + 14) * WAY[1]); // rows of tunnel that belong to a hall
export const ROWS = [START.z + reach, Math.floor(at(LENGTH).z) - reach]; // the tunnel's own rows lie between these two
const bed = (p) => (Math.abs(Math.abs(p) - 1.1) < 0.5 ? RAIL : TILE);

// A station: its hall and, for one that has no line of its own to the others, the closed tunnel the trains go dark in
function hall(id) {
  const c = new Cells(), { wall, rib, floor } = THEMES[id], own = NEW.includes(id), far = own ? STUB : HALL + 46, ends = [[-3, -IN - 3], [-3, WIDE + 3], [far + 3, -IN - 3], [far + 3, WIDE + 3]].map(([e, p]) => spotAt(id, e, p)), lim = (k, f) => Math.floor(f(...ends.map((q) => q[k])));
  for (let z = lim("z", Math.min); z <= lim("z", Math.max); z++) for (let x = lim("x", Math.min); x <= lim("x", Math.max); x++) {
    if (id === "pyramid" ? z < ROWS[1] - 2 : id === "bunker" && z > ROWS[0] + 2) continue; const cap = id === "pyramid" ? z < ROWS[1] : id === "bunker" ? z > ROWS[0] : false; // two solid rows keep the hall shut until the tunnel gets here
    const [e, p] = local(id, { x: x + 0.5, z: z + 0.5 }), big = e < HALL, wide = big ? WIDE : IN, high = big ? TALL : HIGH;
    if (e < -WALL || (own && e > STUB + WALL) || p < -IN - WALL || p > (e < HALL + WALL ? WIDE : IN) + WALL) continue;
    const inside = !cap && e >= 0 && (!own || e <= STUB) && p >= -IN && p <= wide;
    for (let y = FLOOR; y <= FLOOR + (e < HALL + WALL ? TALL : HIGH) + 1; y++) {
      const roof = y > FLOOR + high; let b = "air";
      if (y === FLOOR) b = !inside ? "polished_deepslate" : Math.abs(p) < 2.2 ? bed(p) : Math.abs(p + 3) < 0.55 && Math.floor(e) % 5 < 2 ? LAMP : big && p > 2.2 ? (p < 3.2 ? "yellow_concrete" : Math.abs(p - 4.6) < 0.8 && Math.floor(e) % 4 < 2 ? LAMP : floor) : "polished_deepslate";
      else if (inside && roof) b = y === FLOOR + high + 1 && (Math.abs(p) < (big ? 0.8 : 2.8) || (big && Math.abs(p - 6) < 0.8)) ? LAMP : wall;
      else if (!inside) b = own && e > STUB ? "black_concrete" : y === F + 1 ? BLUE : Math.floor(e) % 8 < 2 ? rib : wall;
      c.set(`${x},${y},${z}`, b);
    }
  }
  if (id === "bunker") { // the way in from the concourse, through its west wall
    const open = new Map(), was = concourse(), mine = new Cells(); hollow(open, -63, F, -81, -59, F + 3, -79); hollow(open, -63, F, -81, -61, F + 3, -62); hollow(open, -72, F, -64, -61, F + 3, -62);
    shell(mine, open, (x, y, z) => (y === FLOOR ? "smooth_stone" : y === F + 1 ? BLUE : WHITE));
    for (const [k, b] of mine) if (open.has(k) || (!was.has(k) && !c.has(k))) c.set(k, b);
    for (const [x, z] of [[-62, -80], [-62, -75], [-62, -70], [-62, -63], [-66, -63]]) c.put(x, FLOOR, z, LAMP); c.box(-59, FLOOR, -81, -59, FLOOR, -79, BLUE);
  }
  for (const g of SIGNS) if (g.station === id) c.put(g.at.x, g.at.y, g.at.z, g.block);
  return c;
}
const halls = {}; export const STATION = (id) => (halls[id] ??= hall(id)), HALLS = () => Object.keys(STATIONS).map(STATION);

// The columns of row z that lie between p1 and p2 to the side
const cols = (z, p1, p2) => { const x = (p) => START.x + (p - (z - START.z) * SIDE[1]) / SIDE[0]; return [Math.ceil(x(p1) - 1e-9), Math.floor(x(p2) + 1e-9)]; };
export function tunnel(z1, z2) {
  const boxes = [], add = (z, [x1, x2], y1, y2, b) => { if (x1 <= x2) boxes.push([x1, y1, z, x2, y2, z, b]); }, last = Math.min(z2 + 2, ROWS[1] - 1);
  for (let z = z1; z <= last; z += 8) { const e = Math.min(z + 7, last), x1 = Math.min(cols(z, -IN, IN)[0], cols(e, -IN, IN)[0]) - 3, x2 = Math.max(cols(z, -IN, IN)[1], cols(e, -IN, IN)[1]) + 3; boxes.push([x1, FLOOR, z, x2, FLOOR, e, TILE], [x1, F, z, x2, F + HIGH, e, WHITE]); }
  for (let z = z1; z <= z2; z++) { // walls first, over the whole section, so that nothing opens beside raw ground
    const [a, b] = cols(z, -IN, IN), l = [a - 2, a - 1], r = [b + 1, b + 2];
    for (const side of [l, r]) { if (((Math.floor(along({ x: side[0] + 1, z: z + 0.5 })) % 16) + 16) % 16 < 2) add(z, side, F, F + HIGH - 1, "light_gray_concrete"); add(z, side, F + 1, F + 1, BLUE); }
    for (const s of [-1.1, 1.1]) add(z, cols(z, s - 0.5, s + 0.5), FLOOR, FLOOR, RAIL); add(z, cols(z, -2.8, 2.8), F + HIGH, F + HIGH, LAMP);
  }
  for (let z = z1; z <= z2; z++) add(z, cols(z, -IN, IN), F, F + HIGH - 1, "air");
  return boxes;
}
const box = (boxes) => { const f = (i, m) => boxes.reduce((v, b) => m(v, b[i]), boxes[0][i]); return { min: [0, 1, 2].map((i) => f(i, Math.min)), max: [3, 4, 5].map((i) => f(i, Math.max)) }; };
// Land along the tunnel, in areas of less than 100 chunks
const land = (z1, z2) => { const out = []; for (let z = z1; z <= z2; z += 88) { const e = Math.min(z + 87, z2), x = [...cols(z, -IN, IN), ...cols(e, -IN, IN)]; out.push([Math.min(...x) - 12, z, Math.max(...x) + 12, e]); } return out; };
const N = 5, cut = (i) => ROWS[0] + 1 + Math.round(((ROWS[1] - ROWS[0] - 1) * i) / N);
const cells = (id) => () => { const c = STATION(id), b = bounds(c), all = areas(b); return { boxes: dig(c), bounds: b, areas: all }; };
// In the order they are placed. The halls come first; each piece of tunnel then opens the solid end of the one before
export const EXPRESS = { ...Object.fromEntries(Object.keys(STATIONS).map((id) => [`express-${id}`, cells(id)])), ...Object.fromEntries(Array.from({ length: N }, (_, i) => [`express-${i + 1}`, () => { const z1 = cut(i), z2 = cut(i + 1) - 1, boxes = tunnel(z1, z2); return { boxes, bounds: box(boxes), areas: land(z1, z2 + 2) }; }])) };
