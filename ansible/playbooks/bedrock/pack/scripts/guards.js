// The King's Guard at Buckingham Palace. Pure: where guard i stands at tick t. guardlife.js moves them.
import { GROUND, PALACE } from "./palace.js";
export const Y = GROUND + 1, SPEED = 0.09; // blocks a tick; the marching animation is timed to it
const FRONT = 180, CX = 90.5;
// Six sentries, one to a box: they stand, march eight blocks out, turn about, and march back
const POSTS = [9, 21, 34].flatMap((a) => [1, -1].map((s) => ({ x: CX + s * (a + 0.5) + 0.5, s, wait: a * 11 }))), BEAT = 8, Z = PALACE.z1 - 6.5, STAND = 300, TURN = 20, LEG = Math.round(BEAT / SPEED);
// The new guard: a column of twos round the forecourt that halts facing The Mall once a lap
const LOOP = { x1: 70.5, x2: 111.5, z1: 116.5, z2: 131.5 }, RANKS = 6, GAP = 2, HALT = 160;
export const COUNT = POSTS.length + RANKS * 2;
const yaw = (dx, dz) => (Math.atan2(-dx, dz) * 180) / Math.PI;
function sentry({ x, s, wait }, t) {
  let q = (t + wait) % (STAND + 2 * LEG + 2 * TURN);
  if (q < STAND) return { x, z: Z, yaw: FRONT, march: false }; q -= STAND;
  if (q < LEG) return { x: x + s * SPEED * q, z: Z, yaw: yaw(s, 0), march: true }; q -= LEG;
  if (q < TURN) return { x: x + s * SPEED * LEG, z: Z, yaw: yaw(s, 0) + (180 * q) / TURN, march: false }; q -= TURN;
  if (q < LEG) return { x: x + s * SPEED * (LEG - q), z: Z, yaw: yaw(-s, 0), march: true }; q -= LEG;
  return { x, z: Z, yaw: yaw(-s, 0) + (90 * s * q) / TURN, march: false };
}
// The column wheels round the corners: the inner file covers less ground, so both files keep level
const LAP = 2 * (LOOP.x2 - LOOP.x1 + LOOP.z2 - LOOP.z1);
function column(rank, file, t) {
  const lapTicks = Math.round(LAP / SPEED), q = t % (lapTicks + HALT), halted = q >= lapTicks, inset = file * 1.5;
  let d = (((halted ? 0 : q * SPEED) + (LOOP.x2 - LOOP.x1) / 2 + (RANKS * GAP) / 2 - rank * GAP) % LAP + LAP) % LAP;
  const W = LOOP.x2 - LOOP.x1, D = LOOP.z2 - LOOP.z1, at = (side, length) => inset + (side / length) * (length - 2 * inset);
  let p; if (d < W) p = { x: LOOP.x1 + at(d, W), z: LOOP.z1 + inset, yaw: yaw(1, 0) }; else if ((d -= W) < D) p = { x: LOOP.x2 - inset, z: LOOP.z1 + at(d, D), yaw: yaw(0, 1) }; else if ((d -= D) < W) p = { x: LOOP.x2 - at(d, W), z: LOOP.z2 - inset, yaw: yaw(-1, 0) }; else p = { x: LOOP.x1 + inset, z: LOOP.z2 - at(d - W, D), yaw: yaw(0, -1) };
  return halted ? { ...p, yaw: FRONT, march: false } : { ...p, march: true };
}
export const place = (i, t) => (i < POSTS.length ? sentry(POSTS[i], t) : column((i - POSTS.length) >> 1, (i - POSTS.length) & 1, t));
