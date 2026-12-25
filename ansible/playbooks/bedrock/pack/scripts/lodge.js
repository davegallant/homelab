// Great Wolf Lodge: every position, the water rides' ways and speeds, the wand quest and what the animals say. Pure: no Minecraft
// imports, so worldgen/ builds the slides around the same ways that the rafts take. The path from Himeji to Niagara passes in the east.
export const G = 109; // the floor; feet are one above
export const HALL = { x1: -664, x2: -623, z1: 494, z2: 558, wall: 14 }, WING = { x1: -622, x2: -603, z1: 498, z2: 554 }, MID = 526;
export const inLodge = (l, more = 0) => l.x > -682 - more && l.x < -588 + more && l.z > 484 - more && l.z < 574 + more && l.y > G - 12 && l.y < G + 45;
export const inHall = (l) => l.x > HALL.x1 && l.x < HALL.x2 + 1 && l.z > HALL.z1 && l.z < HALL.z2 + 1 && l.y > G - 8;

/* ---- Rides. pts: where the raft's floor is; tube: from which block of the way on there is a tube; pad: step there for a seat ---- */
const curve = (pts, closed) => { const n = pts.length, q = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), out = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const [p, a, b, c] = [q(i - 1), q(i), q(i + 1), q(i + 2)], k = Math.ceil(Math.hypot(...a.map((v, m) => b[m] - v)) * 2); for (let j = 0; j < k; j++) { const t = j / k; out.push(a.map((v, m) => 0.5 * (2 * v + (b[m] - p[m]) * t + (2 * p[m] - 5 * v + 4 * b[m] - c[m]) * t * t + (3 * v - p[m] - 3 * b[m] + c[m]) * t ** 3))); } } out.push(closed ? out[0] : pts.at(-1)); return out; };
// Round and round a middle: from angle a (0 is east, 90 south) over turns, while the radius and the height change
const coil = ([x, z], a, turns, r1, r2, y1, y2) => { const n = Math.round(Math.abs(turns) * 12); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = ((a + 360 * turns * t) * Math.PI) / 180, r = r1 + (r2 - r1) * t; return [x + Math.cos(w) * r, y1 + (y2 - y1) * t, z + Math.sin(w) * r]; }); };
export const TOP = 125, BOWL = { x: -671.5, z: 533, r: 4.6, y1: 113.2, y2: 119 }; // TOP: the slide tower's floor
export const RIDES = {
  tornado: { name: "Howling Tornado", colour: "§e", tube: 6, closed: true, blocks: ["yellow_concrete", "purple_concrete"], glass: ["yellow", "purple"], pad: [-650, 497], fast: 0.72,
    pts: [[-652, TOP + 1.1, 497.5], [-658, TOP + 0.8, 497.5], [-665, TOP - 0.6, 497.5], [-672, TOP - 2.6, 501], [-676, TOP - 4, 509], [-677.6, TOP - 5, 519], [-677.2, TOP - 5.7, 527], ...coil([BOWL.x, BOWL.z], 180, -2.5, 4.6, 1.3, BOWL.y2, BOWL.y1), [-669.4, 112.2, 533.4], [-665, 111, 533], [-661, G + 1, 530.5], [-659.5, G + 0.95, 526], [-659.5, G + 0.95, 522]] },
  drop: { name: "Wolf Tail", colour: "§c", tube: 0, closed: true, capsule: true, blocks: ["red_concrete", "black_concrete"], glass: ["red", "orange"], pad: [-658, 502], fast: 1.5,
    pts: [[-657.5, TOP + 1.05, 502.5], [-657.5, 122, 502.5], [-657.5, 118, 502.5], [-657.5, 114.5, 502.5], [-657.5, 112, 503.3], [-657.7, G + 1.6, 505.6], [-658.3, G + 1, 508.5], [-659.5, G + 0.95, 512], [-659.5, G + 0.95, 517]] },
  rapids: { name: "Raccoon Rapids", colour: "§b", tube: 4, closed: false, blocks: ["light_blue_concrete", "lime_concrete"], pad: [-646, 498], fast: 0.6,
    pts: [[-644, TOP + 1.1, 498.4], [-638, TOP + 0.8, 498.4], [-633, TOP + 0.3, 498.4], ...coil([-630, 502], -90, 2.25, 3.6, 3.6, TOP, 111.6), [-626.8, G + 1.6, 507], [-628, G + 0.95, 511], [-629.5, G + 0.95, 514]] },
  cub: { name: "Little Cub Slide", colour: "§a", tube: 2, closed: false, blocks: ["orange_concrete", "yellow_concrete"], pad: [-641, 527], fast: 0.4, pts: [[-641, 118.1, 525], [-641, 117.7, 522.5], [-642, 116, 518.5], [-643.6, 112.6, 514.5], [-644, G + 1, 511], [-644, G + 0.95, 508.5]] },
  river: { name: "Lazy River", colour: "§3", loop: true, blocks: [], pad: [-640, 539], fast: 0.13, pts: [[-640, G + 0.9, 537], [-634, G + 0.9, 537], [-630, G + 0.9, 535.5], [-628.6, G + 0.9, 532], [-628.5, G + 0.9, 526], [-629, G + 0.9, 522], [-631.5, G + 0.9, 520], [-637, G + 0.9, 519.6], [-645, G + 0.9, 519.6], [-650, G + 0.9, 520.4], [-652.4, G + 0.9, 523], [-652.6, G + 0.9, 528], [-652.4, G + 0.9, 533], [-650, G + 0.9, 536.2], [-646, G + 0.9, 537]] },
};
for (const r of Object.values(RIDES)) {
  const line = curve(r.pts, r.loop); let s = 0; r.way = line.map((q, i) => [(s += i ? Math.hypot(...q.map((v, m) => v - line[i - 1][m])) : 0), ...q]); r.length = s;
  // Faster where it goes down; every ride brakes in its pool
  const at = (d) => { let a = 0, b = r.way.length - 1; d = Math.max(0, Math.min(s, d)); while (b - a > 1) { const m = (a + b) >> 1; if (r.way[m][0] <= d) a = m; else b = m; } const p = r.way[a], q = r.way[b], f = (d - p[0]) / (q[0] - p[0] || 1); return { x: p[1] + (q[1] - p[1]) * f, y: p[2] + (q[2] - p[2]) * f, z: p[3] + (q[3] - p[3]) * f }; };
  r.at = at; r.turn = (d) => { const a = at(d - 0.8), b = at(d + 0.8); return (Math.atan2(a.x - b.x, b.z - a.z) * 180) / Math.PI; };
  r.next = (v, d) => { if (r.loop) return Math.min(r.fast, v + 0.01, 0.03 + Math.max(0, s - d) * 0.1); const fall = (at(d).y - at(d + 1).y); if (r.capsule) return Math.max(0.14, Math.min(r.fast, fall > 0.7 ? v + 0.09 : v * 0.98, 0.14 + Math.max(0, s - 0.5 - d) * 0.11)); /* a real fall */ return Math.max(0.14, Math.min(r.fast, v + fall * 0.045 - v * 0.012 + (v < 0.2 ? 0.01 : 0), 0.14 + Math.max(0, s - 0.5 - d) * 0.09)); };
  r.ticks = (() => { let d = 0, v = 0.1, n = 0; while (d < s - 0.05 && n < 4000) { v = r.next(v, d); d += v; n++; } return n; })();
}
// Wolf Tail begins with a real fall: whoever stands in the capsule hears "three, two, one", and then the floor is gone. It is a
// body slide: the raft that carries them cannot be seen. Below height catch the capsule may close again
export const CAPSULE = { x1: -659, x2: -657, z1: 501, z2: 503, y: TOP, floor: "red_concrete", door: { x: -656, z: 502 }, glass: "red_stained_glass", count: 60, open: 45, catch: 116 };
export const nearRide = (r, l) => { let best = 1e9; for (const q of r.way) best = Math.min(best, Math.hypot(q[1] - l.x, q[2] - l.y, q[3] - l.z)); return best; };

/* ---- Water ---- */
export const LANDING = [{ x1: -662, z1: 508, x2: -657, z2: 533 }, { x1: -633, z1: 508, x2: -626, z2: 515 }, { x1: -648, z1: 507, x2: -640, z2: 513 }]; // the pools at the slides' ends
export const WAVES = { x1: -662, z1: 543, x2: -641, z2: 556, deep: 5 }; // deep in the west, a beach in the east
export const depth = (x) => Math.max(0, Math.min(WAVES.deep, Math.ceil(((WAVES.x2 - 2 - x) / (WAVES.x2 - 4 - WAVES.x1)) * WAVES.deep))); // blocks of water at x
export const TUBS = [{ x: -631, z: 548, r: 3 }, { x: -634, z: 565, r: 3 }, { x: -645, z: 565, r: 3 }]; // one inside, two under the stars
export const BUCKET = { x1: -637, z1: 526, x2: -633, z2: 530, y: 122, every: 500 }; // it tips over whoever stands below, and sooner if somebody does
export const LIFT = { x: -654, z: 505, to: { x: -648.5, y: TOP + 1, z: 500.5 } }; // the lime pad at the foot of the slide tower
/* ---- Rooms ---- */
export const BOUNCE = { x1: -621, z1: 499, x2: -604, z2: 508 }, ARCADE = { x1: -621, z1: 544, x2: -613, z2: 553 }, SHOP = { x1: -611, z1: 544, x2: -604, z2: 553 };
export const RANGE = { button: { x: -619, y: G + 2, z: 546 }, targets: [-620, -618, -616, -614].flatMap((x, i) => [[x, G + 2 + (i % 2), 553], [x, G + 4 - (i % 2), 553]]), secs: 30 };
export const WAND = { button: { x: -607, y: G + 2, z: 546 }, item: "minecraft:blaze_rod", name: "§d§lMagic wand", lore: "§7Point it at magic things and use it" };
export const HOWL = { x: -612, y: G + 2, z: 531 }; // the button that starts the great howl
// The wand quest: what to find, where it is, and what it says
export const QUEST = [
  { id: "fire", name: "the Fire Crystal", hint: "It warms everybody in the lobby.", at: [-620.5, G + 9.5, 526.5], block: "ochre_froglight" },
  { id: "clock", name: "the Talking Clock", hint: "It tells the time in the lobby.", at: [-612.5, G + 12.5, 535.5], block: "gold_block" },
  { id: "moon", name: "the Moon Stone", hint: "Look out for it by the hot tubs, under the stars.", at: [-639.5, G + 4.5, 569.5], block: "pearlescent_froglight" },
  { id: "wave", name: "the Pearl of the Waves", hint: "It lies on a rock where the waves are born.", at: [-662.5, G + 3.5, 549.5], block: "sea_lantern" },
  { id: "tree", name: "the Owl's Emerald", hint: "High up in the treehouse.", at: [-644.5, G + 10.5, 529.5], block: "emerald_block" },
  { id: "storm", name: "the Storm Stone", hint: "At the very top of the slides.", at: [-648.5, TOP + 2.5, 496.5], block: "lapis_block" },
  { id: "dream", name: "the Dream Catcher", hint: "Upstairs, where the wolves sleep.", at: [-612.5, G + 8.5, 499.5], block: "amethyst_block" },
  { id: "paw", name: "the Golden Paw", hint: "Between the two stone wolves outside.", at: [-595.5, G + 2.5, 522.5], block: "raw_gold_block" },
];
export const WON = { item: "minecraft:golden_helmet", name: "§6§lCrown of the Pack" };
/* ---- The animals of the lodge ---- */
export const BUDDIES = [
  { id: "howie", name: "§9Howie the Wolf", at: [-612.5, G + 1, 528.5], yaw: -90, lines: ["Awoooo! Welcome to the lodge! Press the button beside me for the great howl.", "The slides are through the doors behind the fireplace. Hold on to your tail!", "Have you been in the hot tub yet? It is right under the stars."] },
  { id: "rosie", name: "§dRosie the Raccoon", at: [-608.5, G + 1, 549.5], yaw: 180, lines: ["Psst! Press the button for a magic wand. Eight magic things hide in the lodge.", "Use the wand while you look at something magic. The Fire Crystal is the easiest one.", "Whoever finds all eight gets a crown. A real one!"] },
  { id: "bruno", name: "§6Bruno the Bear", at: [-655.5, G + 1, 517.5], yaw: -90, lines: ["Bruno loves water! If you need help, ask a lifeguard. They wear yellow and red.", "Four slides, up the stairs or by the lift. The yellow one spins you round and round in the tornado!", "When the bell rings, run under the big bucket. You will see why."] },
];
export const COLOURS = [[1, 0.35, 0.4], [1, 0.8, 0.3], [0.4, 1, 0.55], [0.35, 0.7, 1], [0.8, 0.45, 1]];
export const SIGNS = [
  { at: [-650, TOP + 1, 499], post: 12, text: "§lHowling Tornado§r\nYellow pad: spin!\n§lWolf Tail§r\nRed tube: brave?" }, { at: [-646, TOP + 1, 500], post: 0, text: "§lRaccoon Rapids§r\nRound and round\nStep on the\nblue pad" },
  { at: [-642, G + 1, 540], post: 0, text: "§lLazy River§r\nStep on the\ngreen pad" }, { at: [-655, G + 1, 541], post: 4, text: "§lWave Pool§r\nWait for\nthe horn!" },
  { at: [-638, G + 1, 532], post: 0, text: "§lThe Big Bucket§r\nStand here when\nthe bell rings" }, { at: [-638, G + 1, 562], post: 0, text: "§lHot Tubs§r\nAaaaah..." },
];
