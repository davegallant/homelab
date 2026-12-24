// The Shinkansen from Bunker Central to the Great Pyramid: every position, and how fast it goes. Pure: no Minecraft imports.
// a counts blocks along the line from its first wall, p blocks to its side; the platforms are on the positive side.
import { FLOOR } from "./subway.js";
export const START = { x: -72, z: -74 }, HALL = 48, IN = 3.7, WIDE = 9.5; // a hall is HALL long; half the tunnel's width; how far a platform reaches
const STOP = 24, END = { x: -3186, z: 2896 }, far = Math.hypot(END.x - START.x, END.z - START.z); // END: where the train stands at the pyramid
export const LENGTH = Math.round(far + STOP), WAY = [(END.x - START.x) / far, (END.z - START.z) / far], SIDE = [WAY[1], -WAY[0]], YAW = (Math.atan2(-WAY[0], WAY[1]) * 180) / Math.PI;
export const at = (a, p = 0) => ({ x: START.x + 0.5 + a * WAY[0] + p * SIDE[0], y: FLOOR + 1, z: START.z + 0.5 + a * WAY[1] + p * SIDE[1] });
export const along = ({ x, z }) => (x - START.x - 0.5) * WAY[0] + (z - START.z - 0.5) * WAY[1];
export const aside = ({ x, z }) => (x - START.x - 0.5) * SIDE[0] + (z - START.z - 0.5) * SIDE[1];
export const ENDS = [{ a: STOP, name: "Bunker Central" }, { a: LENGTH - STOP, name: "Great Pyramid" }];
export const TOP = 9, GAIN = 0.18; // blocks a tick, and blocks a tick faster every tick: 180 blocks/s after 2.5 seconds. Faster is slower: over 200 the land comes too late, and the train has to wait for it
// The next tick's speed. road: how far the way is known to be free. A little is always left, so that it creeps to the stop
// lead: how much of the way ahead is loaded; it eases off while that shrinks, long before it has to brake
export const speed = (v, road, lead = Infinity) => Math.max(Math.min(v + GAIN, TOP, Math.max(v - GAIN / 2, 2, lead / 40), Math.sqrt(2 * GAIN * Math.max(0, road))), road > 0.05 ? 0.02 : 0);
// The server cannot load land as fast as the train goes, so pieces of the line are loaded ahead of it: ticking areas, of which it allows ten
export const PIECE = 120, PIECES = Math.ceil(LENGTH / PIECE), KEPT = 9;
export const piece = (i) => { const q = [i * PIECE, Math.min(LENGTH, (i + 1) * PIECE)].map((a) => at(a)), m = 5, lo = (k) => Math.floor(Math.min(q[0][k], q[1][k]) - m), hi = (k) => Math.floor(Math.max(q[0][k], q[1][k]) + m); return [lo("x"), lo("z"), hi("x"), hi("z")]; };
// Which pieces to hold when the train is at a and goes to end: its own and the next ones
export const held = (a, end) => { const i = Math.floor(Math.max(0, Math.min(LENGTH - 1, a)) / PIECE); return Array.from({ length: KEPT }, (_, k) => (end ? i + k : i - k)).filter((k) => k >= 0 && k < PIECES); };
// Somebody on foot deep in the tunnel, a quarter of an hour from either end: which end to bring them to
export const lost = (l) => { const a = along(l); return l.y > FLOOR && l.y < FLOOR + 6 && Math.abs(aside(l)) < IN + 0.5 && a > HALL + 30 && a < LENGTH - HALL - 30 ? (a < LENGTH / 2 ? 0 : 1) : undefined; };
export const boards = (l, end) => Math.abs(l.y - FLOOR - 1) < 2 && Math.abs(aside(l)) < 3.3 && Math.abs(along(l) - ENDS[end].a) < 15; // over the yellow line
export const near = (l, end) => { const q = at(ENDS[end].a); return l.y < FLOOR + 14 && l.y > FLOOR - 4 && Math.hypot(l.x - q.x, l.z - q.z) < 60; };
// Signs on the wall by the way to the platform, and on posts along the platforms. text is written by shinkansenlife.js
const post = (a, name) => { const q = at(a, 8.4); return { at: { x: Math.floor(q.x), y: FLOOR + 1, z: Math.floor(q.z) }, block: "standing_sign|ground_sign_direction=6", text: `§l${name}` }; }; // it faces the train
export const SIGNS = [...[14, 34].flatMap((d) => [post(d, "Bunker Central"), post(LENGTH - d, "Great Pyramid")]), ...[-82, -78].map((z) => ({ at: { x: -58, y: FLOOR + 3, z }, block: "wall_sign|facing_direction=5", text: "§lShinkansen§r\nGreat Pyramid" }))];
