// Big Ben: where its four dials are, what the hands show, and when it strikes. Pure: no Minecraft imports, so worldgen/ can build and test it.
export const GROUND = 107, TOWER = { x: -262, z: 624 }, DIAL = { h: 69, r: 6, out: 9 }; // h: the middle of the dials above the ground; out: their distance from the tower's middle
export const FACE = "white_stained_glass", HAND = "black_concrete", HUB = "gold_block";
// Where a cell of a dial lies in the world: side 0 to 3 for south, west, north and east, u to the right for somebody who looks at it, v up
export const SIDES = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]];
export const cellAt = (side, u, v) => { const [ax, az, ox, oz] = SIDES[side]; return { x: TOWER.x + u * ax + ox * DIAL.out, y: GROUND + DIAL.h + v, z: TOWER.z + u * az + oz * DIAL.out }; };
// Every glass cell of a dial. The marks for the hours round it are part of the building
export const CELLS = []; for (let v = -DIAL.r; v <= DIAL.r; v++) for (let u = -DIAL.r; u <= DIAL.r; u++) if (Math.hypot(u, v) <= DIAL.r - 0.7) CELLS.push([u, v]);
// The game's day starts at six in the morning and an hour takes a thousand ticks
export const clock = (time) => { const t = (((time + 6000) % 24000) + 24000) % 24000; return { hour: Math.floor(t / 1000), minute: Math.floor(((t % 1000) * 60) / 1000) }; };
// The cells the hands cover, as "u,v": the long hand moves every five minutes
export function hands({ hour, minute }) {
  const out = new Set(), m = Math.floor(minute / 5) * 5, line = (turn, long, wide) => { const a = turn * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a); for (let r = 0; r <= long; r += 0.25) for (const w of wide) out.add(`${Math.round(s * r + c * w)},${Math.round(c * r - s * w)}`); };
  line(m / 60, 5, [0]); line(((hour % 12) + m / 60) / 12, 3, [0, 0.8]); return out;
}
export const strikes = (hour) => hour % 12 || 12;
// It strikes when the hour has just gone by, not when somebody sleeps through the night
export const struck = (before, now) => before !== undefined && (now - before + 24000) % 24000 < 200 && Math.floor(((before + 6000) % 24000) / 1000) !== Math.floor(((now + 6000) % 24000) / 1000);
// The Westminster Quarters before the hour, from 1793: [ticks, half tones above F sharp 3, where a note block bell starts]
const E = 14, D = 12, C = 10, LOW = 5; export const CHIME = [E, C, D, LOW, C, D, E, C, E, D, C, LOW, LOW, D, E, C].map((n, i) => [i * 9 + Math.floor(i / 4) * 9, n]);
