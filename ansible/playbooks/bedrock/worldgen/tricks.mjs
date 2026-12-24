// The launch pads and the secret rooms round the castle: only their own cells, so that nothing else changes
import { Cells, boxes, bounds } from "./landmarks.mjs";
import { areas } from "./areas.mjs";
import { dig } from "./underground.mjs";
import { turnBlock } from "./canvas.mjs";
import { PADS, RING, LAMP } from "../pack/scripts/pads.js";
import { DOORS, world } from "../pack/scripts/secrets.js";

// Only the floors, 3x3 blocks each
export function padCells() { const c = new Cells(); for (const { pad: { x, y, z } } of PADS) { c.box(x - 1, y - 1, z - 1, x + 1, y - 1, z + 1, RING); c.put(x, y - 1, z, LAMP); } return c; }

// Furniture, in design coordinates. The way from the door into the room stays free
const BARREL = "barrel|facing_direction=1,open_bit=false", LANTERN = "lantern|hanging=false";
const ROOMS = {
  guardroom: { signs: [3, 2], things: [[73, 6, 71, BARREL], [73, 7, 71, LANTERN], [74, 6, 71, "smithing_table"], [75, 6, 71, "anvil|minecraft:cardinal_direction=west"], [76, 6, 71, BARREL], [76, 6, 73, "target"], [76, 7, 73, "target"], ...[72, 73, 74, 75].map((z) => [74, 6, z, "red_carpet"])] },
  den: { signs: [2, 3], things: [[73, 6, 89, "bookshelf"], [73, 7, 89, "bookshelf"], [74, 6, 89, "enchanting_table"], [75, 6, 89, "bookshelf"], [75, 7, 89, LANTERN], [76, 6, 89, "bookshelf"], [76, 7, 89, "bookshelf"], [76, 6, 88, "bookshelf"], [76, 7, 88, "bookshelf"], [76, 6, 86, "cauldron|cauldron_liquid=water,fill_level=6"], [73, 6, 88, "amethyst_block"], [73, 7, 88, "candle|candles=3,lit=true"], ...[85, 86, 87, 88].map((z) => [74, 6, z, "purple_carpet"])] },
  burrow: { signs: [4, 5], things: [[72, 0, 69, "hay_block|pillar_axis=y"], [72, 1, 69, "hay_block|pillar_axis=y"], [71, 0, 69, "hay_block|pillar_axis=x"], [69, 0, 69, "composter"], [72, 0, 71, "flowering_azalea"], [72, 0, 73, "flowering_azalea"], [69, 0, 73, "azalea"], [71, 0, 73, BARREL], ...[67, 68, 69, 70].map((x) => [x, 0, 71, "green_carpet"])], floor: "moss_block" },
};
export function secretCells() {
  const c = new Cells(), put = (q, b) => c.put(q.x, q.y, q.z, turnBlock(b));
  for (const [id, d] of Object.entries(DOORS)) {
    const { signs, things, floor } = ROOMS[id], { min, max } = d.room; c.box(min.x, min.y, min.z, max.x, max.y, max.z, "air"); if (floor) c.box(min.x, min.y - 1, min.z, max.x, min.y - 1, max.z, floor);
    for (const [x, y, z, b] of things) put(world([x, y, z]), b);
    for (const q of d.door) put(q, d.wall); put(d.lock, d.stone); put(d.lamp, "sea_lantern"); put(d.sign, `wall_sign|facing_direction=${signs[0]}`); put(d.note, `wall_sign|facing_direction=${signs[1]}`);
  }
  return c;
}
const made = (cells, f) => () => { const c = cells(), b = bounds(c); return { boxes: f(c), bounds: b, areas: areas(b) }; };
export const TRICKS = { pads: made(padCells, boxes), secrets: made(secretCells, dig) };
