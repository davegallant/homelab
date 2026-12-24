// Niagara Falls: where the water falls, and the Maid of the Mist's round trip. Pure: no Minecraft imports, so worldgen/ can build and test it.
export const TOPW = 109, POOL = 62; // the highest water block of the river, and of the pool below
export const BEND = { x: -606, z: 667, deep: 32, half: 27 }; // the Horseshoe Falls: a bay in the cliff, open to the west
export const SMALL = { x: -604, z1: 604, z2: 626 }; // the American Falls beside it, a nearly straight edge
export const smallEdge = (z) => Math.round(SMALL.x + 2 * Math.sin(z / 3.1) + 1.2 * Math.sin(z / 1.7)); // ragged
export const inBend = (x, z) => x >= BEND.x && ((x - BEND.x) / BEND.deep) ** 2.6 + (Math.abs(z - BEND.z) / BEND.half) ** 2.6 < 1;
const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const isle = (x, z) => { const t = clamp((x + 608) / 46), c = lerp(633, 640, t), w = lerp(7, 3, t ** 2); return x >= -609 && x <= -560 && Math.abs(z - c) <= w; }; // Goat Island
export const edge = (z) => (z < 627 ? smallEdge(z) : z < 640 ? -608 : BEND.x); // where the plateau ends in the west
const north = (x) => lerp(604, 638, smooth((x + 592) / 60)), south = (x) => lerp(694, 660, smooth((x + 574) / 48));
export const pool = (x, z) => { if (inBend(x, z)) return true; if (x >= edge(z) || x < -650) return false; const n = 602 + Math.max(0, -626 - x) * 0.75; return z > n && z < 703 && !(x > -622 && z > 695); };
export const river = (x, z) => x >= edge(z) && !inBend(x, z) && !isle(x, z) && ((x < -520 && z >= north(x) && z <= south(x)) || Math.hypot(x + 522, z - 649) < 9);
export const APEX = { x: BEND.x + BEND.deep, z: BEND.z };
// Points along the foot of both falls, about four blocks before the water, where mist rises
export const FOOT = []; for (let i = -4; i <= 4; i++) { const a = (i / 4) * 1.25; FOOT.push({ x: Math.round(BEND.x + (BEND.deep - 5) * Math.cos(a)), y: POOL + 1, z: Math.round(BEND.z + (BEND.half - 4) * Math.sin(a)) }); } for (const z of [607, 612, 617, 622]) FOOT.push({ x: smallEdge(z) - 3, y: POOL + 1, z });
export const distance = ({ x, z }) => Math.min(Math.hypot(x - BEND.x - 12, z - BEND.z), Math.hypot(x - SMALL.x, z - 615));

/* ---- The boat: a closed curve from the dock into the horseshoe, past the American Falls and back ---- */
const VIA = [[-683, 641], [-668, 643], [-650, 651], [-630, 661], [-612, 667], [-600, 667], [-590, 661], [-592, 652], [-602, 647], [-615, 642], [-622, 633], [-628, 625], [-640, 622], [-656, 625], [-676, 628], [-693, 629], [-699, 633], [-696, 639]];
export const DOCK = { x: -683, y: POOL + 1, z: 641 }, LAND = { x: -682.5, y: POOL + 2, z: 649.5 }; // where the boat lies, and where people get off
const curve = (p, t) => { const n = VIA.length, i = Math.floor(t), f = t - i, q = (k) => VIA[(i + k + n) % n][p], [a, b, c, d] = [q(-1), q(0), q(1), q(2)]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); };
const TABLE = []; { let s = 0, last; for (let t = 0; t <= VIA.length; t += 0.02) { const x = curve(0, t), z = curve(1, t); if (last) s += Math.hypot(x - last[0], z - last[1]); TABLE.push([s, x, z]); last = [x, z]; } }
export const LENGTH = TABLE.at(-1)[0];
export const where = (s) => { s = ((s % LENGTH) + LENGTH) % LENGTH; let a = 0, b = TABLE.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (TABLE[m][0] <= s) a = m; else b = m; } const [p, x1, z1] = TABLE[a], [q, x2, z2] = TABLE[b], f = (s - p) / (q - p || 1); return { x: x1 + (x2 - x1) * f + 0.5, y: DOCK.y, z: z1 + (z2 - z1) * f + 0.5 }; };
export const heading = (s) => { const a = where(s - 1.5), b = where(s + 1.5); return (Math.atan2(a.x - b.x, b.z - a.z) * 180) / Math.PI; };
// Where the spray is thickest: it slows down there
let deep = 0; for (let s = 0; s < LENGTH; s++) if (where(s).x > where(deep).x) deep = s; export const DEEP = deep;
export const pace = (s) => Math.min(0.42, 0.04 + Math.min(s, Math.max(0, LENGTH - s)) * 0.02, 0.16 + Math.abs(s - DEEP) * 0.012); // blocks a tick
export const RIDE = (() => { let s = 0, n = 0; while (s < LENGTH - 0.05 && n < 5000) { s += pace(s); n++; } return n; })(); // ticks

/* ---- A rainbow in the mist, seen from the promenade ---- */
export const BOW = { x: -618, y: 66, z: 645, r: 34, colors: [[1, 0.15, 0.15], [1, 0.55, 0.1], [1, 0.95, 0.2], [0.2, 0.9, 0.3], [0.2, 0.5, 1], [0.55, 0.25, 0.9]] };
const TILT = Math.SQRT1_2; // its plane faces south-west, where people stand
export const bow = (k, u) => { const r = BOW.r - k * 0.9, a = u * Math.PI; return { x: BOW.x + Math.cos(a) * r * TILT, y: BOW.y + Math.sin(a) * r, z: BOW.z + Math.cos(a) * r * TILT }; };
/* ---- Ice. The lake and the river freeze in this climate, and a frozen edge would stop the falls: these cells are looked at in turn ---- */
export const COLD = []; { const lane = new Set(); for (let s = 0; s < LENGTH; s += 1) { const p = where(s); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) lane.add(`${Math.floor(p.x) + i},${Math.floor(p.z) + j}`); }
  for (let x = -706; x <= -511; x++) for (let z = 602; z <= 703; z++) if (river(x, z)) COLD.push([x, TOPW, z]); else if (pool(x, z) || lane.has(`${x},${z}`)) COLD.push([x, POOL, z]); }
