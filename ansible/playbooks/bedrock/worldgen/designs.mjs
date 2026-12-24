// Every design that console commands or the test world can place: its boxes in order, its bounds and the land to load
import { LANDMARKS, Cells, boxes, bounds } from "./landmarks.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { pyramid, coffins } from "./pyramid.mjs";
import { ROADS } from "./roads.mjs";
import { SUBWAY, section } from "./subway.mjs";
import { UNDER } from "./bunker.mjs";
import { dig } from "./underground.mjs";
import { EXPRESS } from "./shinkansen.mjs";
const WHOLE = { colosseum, palace, frontenac, pyramid, coffins };
export const NAMES = [...Object.keys(LANDMARKS), ...Object.keys(WHOLE), ...Object.keys(ROADS).map((r) => `road-${r}`), ...[...Object.keys(SUBWAY), ...Object.keys(UNDER)].map((s) => `subway-${s}`), ...Object.keys(EXPRESS)];
export function design(name) {
  if (Object.hasOwn(WHOLE, name)) { const c = WHOLE[name](); return { boxes: c.boxes, bounds: c.bounds, areas: areas(c.bounds) }; }
  if (Object.hasOwn(EXPRESS, name)) return EXPRESS[name]();
  const part = name.replace(/^subway-/, ""); if (part !== name && (Object.hasOwn(SUBWAY, part) || Object.hasOwn(UNDER, part))) { // long and thin: load the land along it, not the whole rectangle
    const { cells, legs, plugs } = UNDER[part]?.() ?? section(part), b = bounds(cells); return { boxes: dig(cells, plugs), bounds: b, areas: legs.flatMap(([x1, z1, x2, z2]) => areas({ min: [x1, 0, z1], max: [x2, 0, z2] })) };
  }
  const way = ROADS[name.replace(/^road-/, "")], l = LANDMARKS[name] ?? (way && { cells: new Cells() }); if (way) way(l.cells); if (!l) throw new Error(`Pick a design: ${NAMES.join(", ")}`);
  const b = bounds(l.cells); return { boxes: boxes(l.cells), bounds: b, areas: areas(b) };
}
// Ticking areas of 100 chunks at most that cover the bounds together: [x1, z1, x2, z2]
export function areas({ min, max }) {
  const [x1, z1, x2, z2] = [min[0], min[2], max[0], max[2]].map((v) => Math.floor(v / 16)), out = [];
  for (let x = x1; x <= x2; x += 10) for (let z = z1; z <= z2; z += 10) out.push([Math.max(min[0], x * 16), Math.max(min[2], z * 16), Math.min(max[0], x * 16 + 159), Math.min(max[2], z * 16 + 159)]);
  return out;
}
