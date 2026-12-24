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
export const TOP = 3, GAIN = 0.02; // blocks a tick, and blocks a tick faster every tick: 60 blocks/s after 7.5 seconds. Three times that was tried: the land comes too late and the ride judders
// The next tick's speed. road: how far the way is known to be free. A little is always left, so that it creeps to the stop
export const speed = (v, road) => Math.max(Math.min(v + GAIN, TOP, Math.sqrt(2 * GAIN * Math.max(0, road))), road > 0.05 ? 0.02 : 0);
// Four kilometres would take over a minute, so the train only runs the first and the last LEG blocks. Between them the tunnel, the
// same all the way, goes dark for a moment (DARK ticks), and the train goes on far ahead
export const LEG = 375, DARK = 40, WHOLE = ENDS[1].a - ENDS[0].a;
// Land both legs need, loaded while somebody is on board: ticking areas, of which the server allows ten. The first leg gets room to brake in
export const PIECE = 120, PIECES = Math.ceil(LENGTH / PIECE), ROOM = 200;
export const piece = (i) => { const q = [i * PIECE, Math.min(LENGTH, (i + 1) * PIECE)].map((a) => at(a)), m = 5, lo = (k) => Math.floor(Math.min(q[0][k], q[1][k]) - m), hi = (k) => Math.floor(Math.max(q[0][k], q[1][k]) + m); return [lo("x"), lo("z"), hi("x"), hi("z")]; };
export const held = (from) => { const reach = [STOP + LEG + ROOM, STOP + LEG + 40]; if (from) reach.reverse(); return Array.from({ length: PIECES }, (_, i) => i).filter((i) => i * PIECE < reach[0] || (i + 1) * PIECE > LENGTH - reach[1]); };
// Somebody on foot deep in the tunnel, a quarter of an hour from either end: which end to bring them to
export const lost = (l) => { const a = along(l); return l.y > FLOOR && l.y < FLOOR + 6 && Math.abs(aside(l)) < IN + 0.5 && a > HALL + 30 && a < LENGTH - HALL - 30 ? (a < LENGTH / 2 ? 0 : 1) : undefined; };
export const boards = (l, end) => Math.abs(l.y - FLOOR - 1) < 2 && Math.abs(aside(l)) < 3.3 && Math.abs(along(l) - ENDS[end].a) < 15; // over the yellow line
export const near = (l, end) => { const q = at(ENDS[end].a); return l.y < FLOOR + 14 && l.y > FLOOR - 4 && Math.hypot(l.x - q.x, l.z - q.z) < 60; };
// Signs on the wall by the way to the platform, and on posts along the platforms. text is written by shinkansenlife.js
const post = (a, name) => { const q = at(a, 8.4); return { at: { x: Math.floor(q.x), y: FLOOR + 1, z: Math.floor(q.z) }, block: "standing_sign|ground_sign_direction=6", text: `§l${name}` }; }; // it faces the train
export const SIGNS = [...[14, 34].flatMap((d) => [post(d, "Bunker Central"), post(LENGTH - d, "Great Pyramid")]), ...[-82, -78].map((z) => ({ at: { x: -58, y: FLOOR + 3, z }, block: "wall_sign|facing_direction=5", text: "§lShinkansen§r\nGreat Pyramid" }))];
