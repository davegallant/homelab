// The way to the trains: a label over each station's entrance, how far it is from each landmark's sign, and the guide of the World
// Menu. Pure: no Minecraft imports.
import { HATCHES } from "./hatches.js";
import { STATIONS } from "./shinkansen.js";
const ROSE = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]; // north is -z
export const compass = (dx, dz) => ROSE[Math.round(((Math.atan2(dx, -dz) * 4) / Math.PI + 8)) % 8];
// Over the two blocks that open, low enough for a room with a ceiling
export const ENTRANCES = Object.entries(HATCHES).map(([id, { lift: l }]) => ({ id, name: STATIONS[id].name, at: { x: l.x + 1.5, y: l.y + 2.6, z: l.z + 0.5 }, text: `§l§bShinkansen\n§r${STATIONS[id].name} station\n§ePress the button on the floor` }));
export const nearest = ({ x, z }) => { let best; for (const e of ENTRANCES) { const dx = e.at.x - x, dz = e.at.z - z, far = Math.hypot(dx, dz); if (!best || far < best.far) best = { ...e, far, way: compass(dx, dz) }; } return best; };
export const REACH = 400; // a sign says nothing of a station that is further than this
export const line = (l) => { const n = nearest(l); return n.far > REACH ? "" : `\n§bTrain station: ${Math.round(n.far / 5) * 5} blocks ${n.way}`; };
// The guide: a trail of sparks a few blocks ahead, and where to go. done: they stand by the entrance
export const TRAIL = 6;
export function guide({ x, y, z }, id) {
  const e = id ? ENTRANCES.find((q) => q.id === id) : nearest({ x, z }), dx = e.at.x - x, dz = e.at.z - z, far = Math.hypot(dx, dz), up = Math.round(e.at.y - 1.6 - y), done = far < 3 && Math.abs(up) < 3;
  const sparks = []; for (let k = 1; k <= TRAIL; k++) { const d = 1.5 * k; if (d < far) sparks.push({ x: x + (dx / far) * d, y: y + 0.7, z: z + (dz / far) * d }); }
  return { id: e.id, done, sparks, text: done ? "§aHere it is! Press the button on the floor" : `§b${e.name} station: ${Math.round(far)} blocks ${compass(dx, dz)}${Math.abs(up) > 3 ? `, ${Math.abs(up)} ${up > 0 ? "up" : "down"}` : ""}` };
}
