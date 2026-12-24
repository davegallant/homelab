// Every design that console commands or the test world can place: its boxes in order, its bounds and the land to load
import { LANDMARKS, Cells, boxes, bounds } from "./landmarks.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { ROADS } from "./roads.mjs";
const WHOLE = { colosseum, palace, frontenac };
export const NAMES = [...Object.keys(LANDMARKS), ...Object.keys(WHOLE), ...Object.keys(ROADS).map((r) => `road-${r}`)];
export function design(name) {
  if (Object.hasOwn(WHOLE, name)) { const c = WHOLE[name](); return { boxes: c.boxes, bounds: c.bounds, areas: areas(c.bounds) }; }
  const way = ROADS[name.replace(/^road-/, "")], l = LANDMARKS[name] ?? (way && { cells: new Cells() }); if (way) way(l.cells); if (!l) throw new Error(`Pick a design: ${NAMES.join(", ")}`);
  const b = bounds(l.cells); return { boxes: boxes(l.cells), bounds: b, areas: areas(b) };
}
// Ticking areas of 100 chunks at most that cover the bounds together: [x1, z1, x2, z2]
export function areas({ min, max }) {
  const [x1, z1, x2, z2] = [min[0], min[2], max[0], max[2]].map((v) => Math.floor(v / 16)), out = [];
  for (let x = x1; x <= x2; x += 10) for (let z = z1; z <= z2; z += 10) out.push([Math.max(min[0], x * 16), Math.max(min[2], z * 16), Math.min(max[0], x * 16 + 159), Math.min(max[2], z * 16 + 159)]);
  return out;
}
