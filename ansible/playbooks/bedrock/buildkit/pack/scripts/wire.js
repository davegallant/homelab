// No Minecraft imports, so the desktop tests can run it. ../../wire.mjs writes this format:
// block;block#x1,y1,z1,x2,y2,z2,block-number;... with positions relative to the build's lowest corner.
export function decode(text) {
  const [palette, boxes] = text.split("#");
  return { palette: palette.split(";"), boxes: boxes.split(";").map((b) => b.split(",").map(Number)) };
}
const ATTACHED = /torch|lantern|rail|door|ladder|vine|sign|carpet|button|lever|banner|candle|redstone_wire|repeater|comparator|pressure_plate|flower|tulip|sapling|short_grass|fern|coral_fan|bell|chain/;
// Blocks that drop when what they hang on is missing: placed last, removed first.
export const isAttached = (id) => ATTACHED.test(id);
const TURNS = { grass_block: "dirt", grass_path: "dirt", farmland: "dirt", mycelium: "dirt", podzol: "dirt" };
// After a build settles, is this still the kit's block? It may have changed by itself or dropped, or someone swapped it.
export const settled = (planned, now) => now === planned || now === "minecraft:air" || now === `minecraft:${TURNS[planned.slice(10)]}`;
export function checksum(text) {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) >>> 0;
  return sum;
}
