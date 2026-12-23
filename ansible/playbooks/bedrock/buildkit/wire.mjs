// Packs a placed design into short, console-safe text. pack/scripts/wire.js reads it.
const ATTACHED = /torch|lantern|rail|door|ladder|vine|sign|carpet|button|lever|banner|candle|redstone_wire|repeater|comparator|pressure_plate|flower|tulip|sapling|short_grass|fern|coral_fan|bell|chain/;

export function encode({ cells, from = { x: 0, y: 0, z: 0 } }) {
  const palette = [], ids = new Map(), boxes = [];
  const id = (b) => { if (!ids.has(b)) { ids.set(b, palette.length); palette.push(b); } return ids.get(b); };
  // Attached blocks go last: they drop if what they hang on is not there yet.
  for (const attached of [false, true]) {
    const part = cells.filter((c) => ATTACHED.test(c.block.split("|")[0]) === attached).sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
    const open = new Map(part.map((c) => [`${c.x},${c.y},${c.z}`, c.block]));
    for (const { x, y, z, block } of part) {
      const same = (a, c) => open.get(`${a},${y},${c}`) === block;
      if (!same(x, z)) continue;
      let x2 = x, z2 = z;
      while (same(x2 + 1, z)) x2++;
      const row = (c) => { for (let a = x; a <= x2; a++) if (!same(a, c)) return false; return true; };
      while (row(z2 + 1)) z2++;
      for (let c = z; c <= z2; c++) for (let a = x; a <= x2; a++) open.delete(`${a},${y},${c}`);
      boxes.push([x - from.x, y - from.y, z - from.z, x2 - from.x, y - from.y, z2 - from.z, id(block)].join(","));
    }
  }
  return `${palette.join(";")}#${boxes.join(";")}`;
}
export const chunks = (text, size = 1500) => text.match(new RegExp(`.{1,${size}}`, "g"));
