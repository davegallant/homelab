// Monbetsu's giant crab claw (Hokkaido, 12 m), about five times life size. Pure: no Minecraft imports, so worldgen/ can test and render it.
// The front faces east, inland, so visitors see it against the sea. u runs along the front (south to north), v towards the visitor.
export const CLAW = { x: -102, z: -651, y: 65 }, S = 1.4, TALL = 56;
const HALF = 19, RING = HALF + 1, APRON = HALF + 4, SEABED = 50, TOP = CLAW.y - 1, PATH = 36;
export const VIEW = { x: CLAW.x + PATH - 2 + 0.5, y: TOP, z: CLAW.z + 0.5 }, LOOK = { x: CLAW.x, y: CLAW.y + 24, z: CLAW.z };
export const AREA = { x: CLAW.x - APRON, z: CLAW.z - APRON, x2: CLAW.x + PATH, z2: CLAW.z + APRON };

// Outlines traced from the photo: [height, left edge, right edge], before scaling by S
const BODY = [[0, -7.9, 7.7], [6, -7.7, 7.6], [11, -7, 6.9], [15, -6, 6], [17, -5.4, 5.4]];
const LEFT = [[15, -5.9, -1.4], [18, -5.6, -1.8], [22, -5.6, -2.4], [28, -6.1, -3.9], [32, -6.7, -5.2], [34, -7, -6]];
const RIGHT = [[15, -0.4, 5.8], [18, 0.2, 5.4], [22, 0, 5], [28, 0.9, 4.3], [34, 0.9, 2.9], [38, 0.4, 1.7], [40, -0.1, 0.7]];
function span(line, h) {
  if (h < line[0][0] || h > line.at(-1)[0]) return;
  const i = Math.max(1, line.findIndex((p) => p[0] >= h)), [a, b] = [line[i - 1], line[i]], t = (h - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const ORANGE = "orange_concrete", WHITE = "white_concrete", CREAM = "smooth_sandstone", TOOTH = "quartz_block";
const door = (top) => `spruce_door|upper_block_bit=${top}`;

// Spines on the front and back of the shell: [height, u, base radius]
const SPINES = [[1.6, -2.7, 0.8], [4.6, -2.5, 1.2], [7.8, -2.3, 1.25], [11.2, -2.1, 1.2], [1.8, 1.6, 0.8], [4.6, 1.4, 0.9], [8.6, 2.5, 0.75], [10.6, 0.7, 0.7], [12.8, 1.9, 0.7], [14.2, -0.2, 0.6], [2.6, 4.7, 0.8], [5.6, 4.6, 0.75], [9.8, 4.8, 0.9], [12.2, 3.9, 0.7], [14.3, 3.9, 0.6]];
// Spines down the two sides: [height, v, base radius]
const EDGES = [[1.5, 1.5, 0.9], [4, -0.5, 1.2], [7, 1, 1], [9.6, -0.5, 1.2], [12.2, 0.5, 1]];

function model() {
  const cells = new Map(), set = (u, h, v, b) => cells.set(`${CLAW.x + v},${CLAW.y + h},${CLAW.z - u}`, b);
  const at = (line, h) => span(line, h / S)?.map((q) => q * S), half = (h) => { const [a, b] = at(BODY, h); return ((b - a) / 2) * 0.82; };
  const slice = (line, h, deep, paint) => {
    const s = at(line, h); if (!s) return;
    const c = (s[0] + s[1]) / 2, a = Math.max(0.6, (s[1] - s[0]) / 2), d = Math.max(0.6, deep * a);
    for (let u = Math.floor(s[0]); u <= Math.ceil(s[1]); u++) for (let v = -12; v <= 12; v++) if (((u - c) / a) ** 2 + (v / d) ** 2 <= 1.02) set(u, h, v, paint(u, s));
  };
  for (let h = 0; h <= TALL; h++) {
    slice(BODY, h, 0.82, (u) => (u < -4.2 * S ? WHITE : u < -3.4 * S ? CREAM : ORANGE));
    slice(LEFT, h, 0.95, (u) => (Math.abs(h - 17.6 * S) < 1 && u > -5 * S ? ORANGE : h < 19 * S ? CREAM : TOOTH));
    // The orange back of the fixed finger narrows to nothing below its white tip
    slice(RIGHT, h, 0.95, (u, [a, b]) => (h < 37 * S && u > a + (b - a) * (h < 18 * S ? 0 : 0.5) ? ORANGE : h < 21 * S ? CREAM : TOOTH));
  }
  // Teeth along the inner edges, widest at the bottom, with the two molars low on the fixed finger
  const tooth = (line, h, side, wide) => { const s = at(line, h); if (!s) return; const u = side > 0 ? Math.floor(s[1]) + 1 : Math.ceil(s[0]) - 1; for (let q = 0; q < 2; q++) for (let v = -wide; v <= wide; v++) set(u, h + q, v, WHITE); };
  for (let h = 27; h <= 45; h += 3) tooth(LEFT, h, 1, h < 38 ? 1 : 0);
  for (let h = 36; h <= 50; h += 3) tooth(RIGHT, h, -1, h < 44 ? 1 : 0);
  for (const h of [29, 32]) { tooth(RIGHT, h, -1, 1); const u = Math.ceil(at(RIGHT, h)[0]) - 2; for (let q = 0; q < 2; q++) for (const v of [0, 1]) set(u, h + q, v, WHITE); }
  // A white cone standing on the shell at p, pointing along n. Big ones on the orange get a cream underside.
  const spine = (p, n, r, skirt) => {
    p = p.map(Math.round);
    const long = r * 1.7, R = Math.ceil(r + long);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) {
      const q = [p[0] + a, p[1] + b, p[2] + c], d = q.map((e, i) => e - p[i]), t = d.reduce((e, w, i) => e + w * n[i], 0), off = Math.sqrt(Math.max(0, d.reduce((e, w) => e + w * w, 0) - t * t));
      if (t >= -1 && t <= long && off <= r * (1 - Math.max(0, t) / long) + 0.35 && q[1] >= 0) set(...q, skirt && d[1] < 0 && t < 2 ? CREAM : WHITE);
    }
  };
  for (const [h, u, r] of SPINES) for (const side of [1, -1]) {
    const [a, b] = at(BODY, h * S), c = (a + b) / 2, w = (b - a) / 2, d = half(h * S), x = (u * S - c) / w, y = Math.sqrt(Math.max(0, 1 - x * x)), l = Math.hypot(x / w, y / d);
    spine([u * S, h * S, side * d * y], [x / w / l, 0, (side * y) / d / l], r * S, r > 1);
  }
  for (const [h, v, r] of EDGES) for (const side of [-1, 1]) spine([at(BODY, h * S)[side < 0 ? 0 : 1] + side * -0.3, h * S, v * S], [side, 0, 0], r * S);
  // The small door hidden in the rear, and the room behind it
  const back = Math.floor(half(0));
  for (let h = 0; h < 3; h++) for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) set(u, h, v, "air");
  for (let h = 0; h < 2; h++) { for (let v = -back - 4; v < -2; v++) set(0, h, v, "air"); set(0, h, -back, door(h === 1)); }
  set(0, 2, 0, "lantern|hanging=true");
  return cells;
}
export const CELLS = model();

// Ground work, in order: [x1, y1, z1, x2, y2, z2, block]
export const BOXES = [];
{
  const box = (r, y1, y2, b) => BOXES.push([CLAW.x - r, y1, CLAW.z - r, CLAW.x + r, y2, CLAW.z + r, b]);
  const path = (y1, y2, b) => BOXES.push([CLAW.x + APRON + 1, y1, CLAW.z - 3, CLAW.x + PATH, y2, CLAW.z + 3, b]);
  for (let y = TOP; y < CLAW.y + TALL + 3; y += 8) box(APRON, y, y + 7, "air");
  path(TOP, TOP + 15, "air");
  box(APRON, SEABED, TOP - 3, "stone"); box(APRON, TOP - 2, TOP - 2, "stone"); box(APRON, TOP - 1, TOP - 1, "gravel");
  path(TOP - 6, TOP - 2, "stone"); path(TOP - 1, TOP - 1, "gravel");
  box(RING, TOP, TOP, "smooth_quartz_slab|minecraft:vertical_half=bottom"); box(HALF, TOP, TOP, WHITE);
  // Lights set flush into the plinth
  for (const a of [-15, 0, 15]) for (const b of [-15, 0, 15]) if (a || b) BOXES.push([CLAW.x + a, TOP, CLAW.z + b, CLAW.x + a, TOP, CLAW.z + b, "sea_lantern"]);
}
