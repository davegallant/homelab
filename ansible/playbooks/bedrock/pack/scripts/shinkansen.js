// The Shinkansen from Bunker Central to the Great Pyramid: every position, and how fast it goes. Pure: no Minecraft imports.
// a counts blocks along the line from its first wall, p blocks to its side; the platforms are on the positive side.
import { FLOOR } from "./subway.js";
export const START = { x: -72, z: -74 }, HALL = 48, IN = 3.7, WIDE = 9.5; // a hall is HALL long; half the tunnel's width; how far a platform reaches
const STOP = 24, END = { x: -3186, z: 2896 }, far = Math.hypot(END.x - START.x, END.z - START.z); // END: where the train stands at the pyramid
export const LENGTH = Math.round(far + STOP), WAY = [(END.x - START.x) / far, (END.z - START.z) / far], SIDE = [WAY[1], -WAY[0]], YAW = (Math.atan2(-WAY[0], WAY[1]) * 180) / Math.PI;
export const at = (a, p = 0) => ({ x: START.x + 0.5 + a * WAY[0] + p * SIDE[0], y: FLOOR + 1, z: START.z + 0.5 + a * WAY[1] + p * SIDE[1] });
export const along = ({ x, z }) => (x - START.x - 0.5) * WAY[0] + (z - START.z - 0.5) * WAY[1];
export const aside = ({ x, z }) => (x - START.x - 0.5) * SIDE[0] + (z - START.z - 0.5) * SIDE[1];
export const TOP = 3, GAIN = 0.02; // blocks a tick, and blocks a tick faster every tick: 60 blocks/s after 7.5 seconds. Three times that was tried: the land comes too late and the ride judders
// The next tick's speed. road: how far the way is known to be free. A little is always left, so that it creeps to the stop
export const speed = (v, road) => Math.max(Math.min(v + GAIN, TOP, Math.sqrt(2 * GAIN * Math.max(0, road))), road > 0.05 ? 0.02 : 0);
/* ---- Stations. Each has its own way of counting: e blocks from the hall's end wall out into the tunnel, p to the side, where the platform is ---- */
// A ride runs LEG blocks out of one station, goes dark for DARK ticks, and comes in over the last LEG blocks to any other. So a new
// station needs no line to the others, only its own hall and a tunnel of STUB blocks; ROOM of them are to brake in if the far end is late
export const LEG = 300, DARK = 40, ROOM = 90, STUB = STOP + LEG + ROOM;
const back = at(LENGTH);
export const STATIONS = {
  bunker: { name: "Bunker Central", origin: [START.x + 0.5, START.z + 0.5], way: WAY, side: SIDE },
  pyramid: { name: "Great Pyramid", origin: [back.x, back.z], way: WAY.map((v) => -v), side: SIDE },
  machupicchu: { name: "Machu Picchu", origin: [540.5, -712.5], way: [1, 0], side: [0, 1] },
  pisa: { name: "Leaning Tower of Pisa", origin: [-1044.5, -76.5], way: [0, 1], side: [1, 0] },
  tajmahal: { name: "Taj Mahal", origin: [-950.5, -96.5], way: [1, 0], side: [0, 1] },
  greatwall: { name: "Great Wall of China", origin: [-569.5, -72.5], way: [0, 1], side: [1, 0] },
  himeji: { name: "Himeji Castle", origin: [-659.5, 345.5], way: [0, -1], side: [1, 0] },
};
export const NEW = Object.keys(STATIONS).slice(2); // those with a tunnel of their own
export const spotAt = (id, e, p = 0) => { const { origin: o, way: w, side: s } = STATIONS[id]; return { x: o[0] + e * w[0] + p * s[0], y: FLOOR + 1, z: o[1] + e * w[1] + p * s[1] }; };
export const local = (id, { x, z }) => { const { origin: o, way: w, side: s } = STATIONS[id], a = x - o[0], b = z - o[1]; return [a * w[0] + b * w[1], a * s[0] + b * s[1]]; };
export const yawOf = ([x, z]) => (Math.atan2(-x, z) * 180) / Math.PI;
export const stop = (id, p = 0) => spotAt(id, STOP, p);
// Land a station needs for a ride, loaded while somebody is on board: ticking areas, of which the server allows ten for both ends
const PARTS = 4;
export const pieces = (id) => Array.from({ length: PARTS }, (_, i) => { const q = [(i * STUB) / PARTS, ((i + 1) * STUB) / PARTS].map((e) => spotAt(id, e)), m = 5, lo = (k) => Math.floor(Math.min(q[0][k], q[1][k]) - m), hi = (k) => Math.floor(Math.max(q[0][k], q[1][k]) + m); return [lo("x"), lo("z"), hi("x"), hi("z")]; });
// Somebody on foot deep in a tunnel: which station to bring them to
export const lost = (l) => (l.y > FLOOR && l.y < FLOOR + 6 ? Object.keys(STATIONS).find((id) => { const [e, p] = local(id, l); return Math.abs(p) < IN + 0.5 && e > HALL + 30 && e < (NEW.includes(id) ? STUB : LENGTH / 2); }) : undefined);
export const boards = (l, id) => { const [e, p] = local(id, l); return Math.abs(l.y - FLOOR - 1) < 2 && Math.abs(p) < 3.3 && Math.abs(e - STOP) < 15; }; // over the yellow line
export const near = (l, id) => { const q = stop(id); return l.y < FLOOR + 14 && l.y > FLOOR - 4 && Math.hypot(l.x - q.x, l.z - q.z) < 60; };
// Signs on the wall by the way to the platform, and on posts along the platforms. text is written by shinkansenlife.js
const post = (id, e) => { const q = spotAt(id, e, 8.4), turn = Math.round((((yawOf(STATIONS[id].side) + 180) % 360) + 360) % 360 / 22.5) % 16; return { station: id, at: { x: Math.floor(q.x), y: FLOOR + 1, z: Math.floor(q.z) }, block: `standing_sign|ground_sign_direction=${turn}`, text: `§l${STATIONS[id].name}` }; }; // it faces the train
export const SIGNS = [...Object.keys(STATIONS).flatMap((id) => [14, 34].map((e) => post(id, e))), ...[-82, -78].map((z) => ({ station: "bunker", at: { x: -58, y: FLOOR + 3, z }, block: "wall_sign|facing_direction=5", text: "§lShinkansen§r\nto the far\nlandmarks" }))];
