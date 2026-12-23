// Japanese landmarks around Mount Fuji, in world coordinates. Placed with console commands by place-landmark.mjs.
// Each has cells ("x,y,z" -> block), and a spot to stand (view) facing the landmark (look).
const SEA = 62, SEABED = 48;
class Cells extends Map {
  put(x, y, z, b) { this.set(`${Math.round(x)},${Math.round(y)},${Math.round(z)}`, b); }
  box(x1, y1, z1, x2, y2, z2, b) { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) this.put(x, y, z, b); }
  column(cx, y1, y2, cz, r, b) { const R = Math.ceil(r); for (let a = -R; a <= R; a++) for (let c = -R; c <= R; c++) if (Math.hypot(a, c) <= r) for (let y = y1; y <= y2; y++) this.put(cx + a, y, cz + c, typeof b === "function" ? b(y) : b); }
}

// The great torii of Itsukushima, about 1.7 times life size, standing in the sea behind the crab claw. The opening faces east.
function torii() {
  const X = -166, Z = -651, RED = "red_concrete", ROOF = "deepslate_tiles", c = new Cells(), pillar = (y) => (y < SEA - 2 ? "stone_bricks" : y < SEA + 2 ? "mossy_stone_bricks" : RED);
  const sweep = (d) => Math.round(4 * (Math.abs(d) / 21) ** 2.6);
  for (const s of [-1, 1]) {
    c.column(X, SEABED, SEA + 8, Z + 10 * s, 2.3, pillar); c.column(X, SEA + 9, SEA + 24, Z + 10 * s, 1.5, RED);
    for (const e of [-1, 1]) { c.column(X + 8 * e, SEABED, SEA + 13, Z + 10 * s, 1.1, pillar); c.box(X + 8 * e - 1, SEA + 14, Z + 10 * s - 1, X + 8 * e + 1, SEA + 14, Z + 10 * s + 1, ROOF); }
    for (const y of [5, 10]) c.box(X - 10, SEA + y, Z + 10 * s, X + 10, SEA + y + 1, Z + 10 * s, RED);
  }
  c.box(X, SEA + 18, Z - 14, X, SEA + 19, Z + 14, RED);
  c.box(X - 1, SEA + 20, Z - 1, X + 1, SEA + 24, Z + 1, RED); for (const e of [-1, 1]) c.box(X + 2 * e, SEA + 21, Z - 1, X + 2 * e, SEA + 23, Z + 1, "gold_block");
  for (let d = -21; d <= 21; d++) {
    const y = SEA + 25 + sweep(d);
    if (Math.abs(d) <= 19) c.box(X - 1, y - 1, Z + d, X + 1, y, Z + d, RED);
    c.box(X - 2, y + 1, Z + d, X + 2, y + 1, Z + d, RED); c.box(X - 3, y + 2, Z + d, X + 3, y + 2, Z + d, ROOF); c.box(X - 1, y + 3, Z + d, X + 1, y + 3, Z + d, ROOF);
  }
  for (const d of [-6, 6]) c.put(X, SEA + 17, Z + d, "lantern|hanging=true");
  return { name: "Floating torii", cells: c, view: [-120.5, 65, Z + 0.5], look: [X, SEA + 16, Z] };
}

// Yayoi Kusama's Yellow Pumpkin on Naoshima, about ten times life size, at the end of a pier north of the crab claw.
function pumpkin() {
  const X = -102, Z = -701, Y = 64, R = 12, V = 9.5, LOBES = 8, c = new Cells(), YELLOW = "yellow_concrete", BLACK = "black_concrete";
  c.box(X - 3, SEABED, Z + 13, X + 3, Y - 1, -675, "light_gray_concrete"); c.column(X, SEABED, Y - 1, Z, 14.4, "light_gray_concrete");
  for (const z of [-678, -684]) for (const x of [-3, 3]) c.put(X + x, Y - 1, z, "sea_lantern");
  for (let k = 0; k < 8; k++) c.put(X + Math.cos((k * Math.PI) / 4 + 0.39) * 13.4, Y - 1, Z + Math.sin((k * Math.PI) / 4 + 0.39) * 13.4, "sea_lantern");
  const cy = Y + V - 1.5, lobe = (2 * Math.PI) / LOBES;
  // Big dots down the middle of each lobe, small ones either side: [height angle, sideways blocks, radius]
  const DOTS = [[-0.75, 0, 1], [-0.38, 0, 1.6], [0.08, 0, 2.1], [0.55, 0, 1.6], [0.92, 0, 1], [-0.15, 3, 0.7], [0.32, 3, 0.7], [-0.58, 2.6, 0.6], [0.72, 2.3, 0.6]];
  const inside = (a, h, b) => { const t = Math.atan2(b, a), f = 1 - 0.13 * Math.abs(Math.sin((t * LOBES) / 2 + Math.PI / 2)) ** 6, dip = 1.8 * Math.max(0, 1 - Math.hypot(a, b) / 5); return (a * a + b * b) / (R * f) ** 2 + (h > 0 ? (h + dip) / V : h / V) ** 2 <= 1; };
  for (let h = -8; h <= 10; h++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
    if (!inside(a, h, b)) continue;
    const skin = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([p, q, r]) => !inside(a + p, h + q, b + r));
    const flat = Math.hypot(a, b), t = Math.atan2(b, a) + Math.PI, mid = (Math.floor(t / lobe) + 0.5) * lobe, side = Math.abs(t - mid) * flat, up = Math.atan2(h / V, flat / R);
    c.put(X + a, Math.round(cy + h), Z + b, skin && DOTS.some(([e, s, r]) => Math.hypot((up - e) * 10.5, side - s) <= r) ? BLACK : YELLOW);
  }
  for (let q = 0; q < 5; q++) c.column(X + (q > 2 ? 1 : 0), Math.round(cy + 7) + q, Math.round(cy + 7) + q, Z, q === 0 ? 2.3 : 1.5, BLACK);
  c.put(X + 1, Math.round(cy + 10), Z + 1, YELLOW); c.put(X - 1, Math.round(cy + 8), Z + 1, YELLOW);
  return { name: "Yellow pumpkin", cells: c, view: [X + 0.5, Y, -675.5], look: [X, Y + 9, Z] };
}
export const LANDMARKS = { torii: torii(), pumpkin: pumpkin() };

// Greedy merge into boxes a fill command accepts: [x1, y1, z1, x2, y2, z2, block]
export function boxes(cells) {
  const open = new Map(cells), out = [], keys = [...cells.keys()].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  const all = (x1, y1, z1, x2, y2, z2, b) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) if (open.get(`${x},${y},${z}`) !== b) return false; return true; };
  for (const [x, y, z] of keys) {
    const b = open.get(`${x},${y},${z}`); if (!b) continue; let x2 = x, y2 = y, z2 = z;
    while (all(x2 + 1, y, z, x2 + 1, y, z, b)) x2++;
    while (all(x, y, z2 + 1, x2, y, z2 + 1, b)) z2++;
    while ((x2 - x + 1) * (z2 - z + 1) * (y2 - y + 2) <= 32768 && all(x, y2 + 1, z, x2, y2 + 1, z2, b)) y2++;
    for (let q = y; q <= y2; q++) for (let w = z; w <= z2; w++) for (let u = x; u <= x2; u++) open.delete(`${u},${q},${w}`);
    out.push([x, y, z, x2, y2, z2, b]);
  }
  return out;
}
export function bounds(cells) { const p = [...cells.keys()].map((k) => k.split(",").map(Number)), f = (g, i) => p.reduce((m, q) => g(m, q[i]), p[0][i]); return { min: [0, 1, 2].map((i) => f(Math.min, i)), max: [0, 1, 2].map((i) => f(Math.max, i)) }; }
