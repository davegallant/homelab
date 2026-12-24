// Every design that console commands or the test world can place: its boxes in order, its bounds and the land to load
import { LANDMARKS, Cells, boxes, bounds } from "./landmarks.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { pyramid, coffins } from "./pyramid.mjs";
import { liberty } from "./liberty.mjs";
import { machupicchu } from "./machupicchu.mjs";
import { pisa } from "./pisa.mjs";
import { bigben } from "./bigben.mjs";
import { tajmahal } from "./tajmahal.mjs";
import { greatwall } from "./greatwall.mjs";
import { himeji } from "./himeji.mjs";
import { northpole } from "./northpole.mjs";
import { concert } from "./concert.mjs";
import { eiffel } from "./eiffel.mjs";
import { petra } from "./petra.mjs";
import { niagara } from "./niagara.mjs";
import { kruger } from "./kruger.mjs";
import { lodge } from "./lodge.mjs";
import { ROADS } from "./roads.mjs";
import { PATHS } from "./paths.mjs";
import { UNDER } from "./bunker.mjs";
import { dig } from "./underground.mjs";
import { areas } from "./areas.mjs";
import { EXPRESS } from "./shinkansen.mjs";
import { TRICKS } from "./tricks.mjs";
const WHOLE = { colosseum, palace, frontenac, pyramid, coffins, liberty, machupicchu, pisa, tajmahal, greatwall, himeji, northpole, concert, bigben, eiffel, petra, niagara, kruger, lodge };
export const NAMES = [...Object.keys(LANDMARKS), ...Object.keys(WHOLE), ...Object.keys(ROADS).map((r) => `road-${r}`), ...Object.keys(UNDER), ...Object.keys(EXPRESS), ...Object.keys(TRICKS), ...Object.keys(PATHS)];
export function design(name) {
  if (Object.hasOwn(WHOLE, name)) { const c = WHOLE[name](); return { boxes: c.boxes, bounds: c.bounds, areas: areas(c.bounds) }; }
  if (Object.hasOwn(EXPRESS, name)) return EXPRESS[name]();
  if (Object.hasOwn(PATHS, name)) return PATHS[name]();
  if (Object.hasOwn(TRICKS, name)) return TRICKS[name]();
  if (Object.hasOwn(UNDER, name)) { const c = UNDER[name](), b = bounds(c); return { boxes: dig(c), bounds: b, areas: areas(b) }; }
  const way = ROADS[name.replace(/^road-/, "")], l = LANDMARKS[name] ?? (way && { cells: new Cells() }); if (way) way(l.cells); if (!l) throw new Error(`Pick a design: ${NAMES.join(", ")}`);
  const b = bounds(l.cells); return { boxes: boxes(l.cells), bounds: b, areas: areas(b) };
}
export { areas };
