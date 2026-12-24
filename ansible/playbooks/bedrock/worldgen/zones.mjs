// The land each landmark covers, for pack/scripts/zones.js:   node worldgen/zones.mjs   prints the list to paste there
import { NAMES, design } from "./designs.mjs";
import { AREA, CELLS, BOXES } from "../pack/scripts/crab.js";
import { ORIGIN as C, SIZE } from "../pack/scripts/data.js";
import { SPOTS } from "../pack/scripts/spots.js";
// The castle inside its lawn, in the plan's coordinates: the village, the plots and the coaster outside stay free
export const CASTLE = { x1: 64, x2: 151, z1: 26, z2: 133, low: -14, high: 115 };
const EXTRA = new Set(["coffins", "pads", "secrets"]), under = (n) => /^(bunker|exit-|express-[a-z])/.test(n), flat = ({ min, max }) => [...min, ...max]; // the tunnel to the pyramid runs across the grid: zones.js measures it
const whole = NAMES.filter((n) => !EXTRA.has(n) && !under(n) && !/^(road-|path-|express-)/.test(n));
export function zones() {
  const ys = [...[...CELLS.keys()].map((k) => +k.split(",")[1]), ...BOXES.flatMap((b) => [b[1], b[4]])];
  return [
    { id: "castle", name: "Schloss Himmelblau", boxes: [[C.x + CASTLE.z1, C.y + CASTLE.low, C.z + SIZE - 1 - CASTLE.x2, C.x + CASTLE.z2, C.y + CASTLE.high, C.z + SIZE - 1 - CASTLE.x1]] },
    { id: "crab", name: "Crab claw", boxes: [[AREA.x, Math.min(...ys), AREA.z, AREA.x2, Math.max(...ys), AREA.z2]] },
    ...whole.map((n) => ({ id: n, name: SPOTS[n].name, boxes: [flat(design(n).bounds)] })),
    { id: "stations", name: "Bunker and stations", boxes: NAMES.filter(under).map((n) => flat(design(n).bounds)) },
  ];
}
if (process.argv[1]?.endsWith("zones.mjs")) for (const { id, name, boxes } of zones()) console.log(`  { id: ${JSON.stringify(id)}, name: ${JSON.stringify(name)}, boxes: ${JSON.stringify(boxes).replaceAll(",", ", ")} },`);
