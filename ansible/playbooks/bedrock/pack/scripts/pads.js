// Launch pads round the castle: where they are and the arc they throw people along. Pure: no Minecraft imports.
// Design coordinates, as in features.js: [x, y, z] of the block at the feet. land is where the other end's pad puts people, off the pad.
import { ORIGIN as O, SIZE } from "./data.js";
export const world = ([x, y, z]) => ({ x: O.x + z, y: O.y + y, z: O.z + SIZE - 1 - x });
const pair = (id, a, b, rise) => [{ id: `${id}-out`, ...a, to: b, rise: rise[0] }, { id: `${id}-back`, ...b, to: a, rise: rise[1] }].map(({ id, name, pad, land, to, rise }) => ({ id, name, rise, goal: to.name, pad: world(pad), land: world(land), to: world(to.land) }));
const place = (name, pad, land) => ({ name, pad, land });
// Off the main path, so that nobody is thrown by passing by. Each arc is tested against the castle's design in pads.test.mjs
export const PADS = [
  ...pair("village", place("the village", [52, 0, 64], [48, 0, 64]), place("the castle", [94, 6, 70], [88, 6, 68]), [54, 54]),
  ...pair("north", place("the plots", [92, 0, 30], [96, 0, 30]), place("the castle", [82, 6, 68], [87, 6, 68]), [58, 58]),
  ...pair("south", place("the south lawn", [92, 0, 147], [88, 0, 147]), place("the castle", [83, 6, 90], [88, 6, 91]), [56, 24]),
  ...pair("coaster", place("the village square", [21, 0, 92], [21, 0, 96]), place("the coaster", [37, 0, 144], [33, 0, 144]), [30, 30]),
];
// The pad's floor, one block below the feet: a lamp in a ring. No lamp there means that the pad is not placed, or that somebody took it away
export const RING = "cyan_concrete", LAMP = "sea_lantern";
const STEP = 1.1, mid = (q) => ({ x: q.x + 0.5, y: q.y, z: q.z + 0.5 });
// A throw: a parabola that rises rise blocks above the straight line, as fast as the game's own gravity has it, or slower over a long way
export function flight(from, pad) { const a = { ...from }, b = mid(pad.to), far = Math.hypot(b.x - a.x, b.z - a.z); return { a, b, rise: pad.rise, ticks: Math.ceil(Math.max(Math.sqrt(100 * pad.rise), far / STEP)) }; }
export function spot({ a, b, rise, ticks }, t) { const u = Math.min(1, Math.max(0, t / ticks)); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + 4 * rise * u * (1 - u), z: a.z + (b.z - a.z) * u }; }
// The push for the next ticks: the arc's own speed, with what the air's drag takes until the next push, and a little of what they are off it. Never harder than a firework
export function push(f, t, l, every = 2) { const p = spot(f, t), q = spot(f, t + every), v = {}; for (const k of ["x", "y", "z"]) v[k] = ((q[k] - p[k]) / every) * (k === "y" ? 1.01 : 1.047) + Math.max(-0.6, Math.min(0.6, (p[k] - l[k]) * 0.15)); return v; }
export const off = (f, t, l) => { const p = spot(f, t); return Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z); };
export const on = (pad, l) => Math.abs(l.x - pad.pad.x - 0.5) < 1.2 && Math.abs(l.z - pad.pad.z - 0.5) < 1.2 && Math.abs(l.y - pad.pad.y) < 0.6;
// The blocks an arc passes through, with room for somebody a little off it. The first and last steps skip the ground
export function path(f) { const seen = new Map(); for (let t = 0; t <= f.ticks; t += 0.5) { const p = spot(f, t); for (const x of [-0.8, 0, 0.8]) for (const z of [-0.8, 0, 0.8]) for (const y of [0.05, 1, 2.2]) { const q = { x: Math.floor(p.x + x), y: Math.floor(p.y + y), z: Math.floor(p.z + z) }; seen.set(`${q.x},${q.y},${q.z}`, q); } } return [...seen.values()]; }
// Stepping on throws, but only somebody who stood off the pads for a moment since they landed: WAIT ticks
export const WAIT = 30;
export function step({ standing, ground, flying, sneaking, armed, since, now }) { if (!standing) return { armed: true, go: false }; const go = armed && ground && !flying && !sneaking && now - since >= WAIT; return { armed: armed && !go && !(ground && now - since < WAIT), go }; }
