// Every design that console commands or the test world can place: its boxes in order, its bounds and the land to load
import { LANDMARKS, Cells, boxes, bounds } from "./landmarks.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { pyramid, coffins } from "./pyramid.mjs";
import { liberty } from "./liberty.mjs";
import { machupicchu } from "./machupicchu.mjs";
import { pisa } from "./pisa.mjs";
import { tajmahal } from "./tajmahal.mjs";
import { greatwall } from "./greatwall.mjs";
import { himeji } from "./himeji.mjs";
import { ROADS } from "./roads.mjs";
import { SUBWAY, section } from "./subway.mjs";
import { UNDER } from "./bunker.mjs";
import { dig } from "./underground.mjs";
import { areas } from "./areas.mjs";
import { EXPRESS } from "./shinkansen.mjs";
const WHOLE = { colosseum, palace, frontenac, pyramid, coffins, liberty, machupicchu, pisa, tajmahal, greatwall, himeji };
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
export { areas };
