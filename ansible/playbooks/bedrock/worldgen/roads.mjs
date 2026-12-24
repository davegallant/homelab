// Roads and bridges between the sites. They follow the ground recorded in roads.json (from lab/acts/survey.mjs).
import { readFileSync } from "node:fs";
import { hash } from "../pack/scripts/fuji.js";

const GROUND = new Map(); // "x,z" -> { y, wet, built }
for (const file of ["palace.json", "roads.json", "chateau.json"]) for (const [x1, z, row] of JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"))) row.split(";").forEach((v, i) => { const [y, built] = v.replace("~", "").split("!"); GROUND.set(`${x1 + i},${z}`, { y: +y, wet: v[0] === "~", built }); });
for (const [x1, z, row] of JSON.parse(readFileSync(new URL("paths-ground.json", import.meta.url), "utf8"))) row.split(";").forEach((v, i) => { const k = `${x1 + i},${z}`, [y, built] = v.replace("~", "").split("!"); if (!GROUND.has(k)) GROUND.set(k, { y: +y, wet: v[0] === "~", built }); }); // paths.mjs: surveyed later, with the roads there
export const ground = (x, z) => GROUND.get(`${x},${z}`);
const slab = (id) => `${id}_slab|minecraft:vertical_half=bottom`, lamp = (hanging) => `lantern|hanging=${hanging}`, pick = (list, x, z) => list[Math.floor(hash(x, z, 7) * list.length)];
const RISE = { e: 0, w: 1, s: 2, n: 3 }, stair = (id, d) => `${id}_stairs|weirdo_direction=${RISE[d]},upside_down_bit=false`;
const STYLES = {
  stone: { deck: ["stone_bricks", "cobblestone", "stone_bricks", "andesite"], slab: "stone_brick", rail: "stone_brick_wall", pier: "stone_bricks", post: "spruce_fence" },
  roman: { deck: ["smooth_sandstone", "cut_sandstone", "smooth_sandstone"], slab: "smooth_sandstone", rail: "sandstone_wall", pier: "smooth_sandstone", post: "sandstone_wall" },
  mall: { deck: ["brick_block"], slab: "brick", rail: "stone_brick_wall", pier: "stone_bricks", post: "polished_blackstone_wall" },
  ranch: { deck: ["spruce_planks"], slab: "spruce", rail: "spruce_fence", pier: "spruce_log|pillar_axis=y", post: "spruce_fence" },
};

// Points one block apart along a curve through the corners
function curve(corners) {
  const out = [], at = (i) => corners[Math.max(0, Math.min(corners.length - 1, i))];
  for (let i = 0; i + 1 < corners.length; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 200; k++) { const t = k / 200, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3), p = [f(0), f(1)], l = out.at(-1); if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) >= 1) out.push(p); } }
  out.push(corners.at(-1)); return out;
}
// A road from floor height y1 to y2. spans: [from, to, rise] in blocks along the way, arched bridges over water.
// kerb: rails stand beside the way and not on it, for narrow paths
export function road(c, { corners, from, to, wide, style, spans = [], kerb = 0, climb = 0.25 }) {
  const s = STYLES[style], pts = curve(corners), n = pts.length, half = wide / 2, inside = (i) => spans.find(([a, b]) => i >= a && i <= b);
  // Even out the ground, then allow at most half a block every two steps
  const raw = pts.map(([x, z], i) => { const g = []; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const q = ground(Math.round(x) + u, Math.round(z) + v); if (q && !q.wet && !q.built) g.push(q.y); } return i === 0 ? from : i === n - 1 ? to : g.length ? g.sort((a, b) => a - b)[g.length >> 1] : null; });
  for (let i = 0; i < n; i++) if (raw[i] === null || inside(i)) { const a = raw.findLastIndex((v, k) => k < i && v !== null && !inside(k)), b = raw.findIndex((v, k) => k > i && v !== null && !inside(k)), span = inside(i), t = (i - a) / (b - a); raw[i] = raw[a] + (raw[b] - raw[a]) * t + (span ? span[2] * Math.sin((Math.PI * (i - span[0])) / (span[1] - span[0])) : 0); }
  let h = raw.map((_, i) => { let t = 0, w = 0; for (let k = Math.max(0, i - 9); k <= Math.min(n - 1, i + 9); k++) { t += raw[k]; w++; } return t / w; });
  // Never below the ice, and level at both ends
  h = h.map((v, i) => (ground(Math.round(pts[i][0]), Math.round(pts[i][1]))?.wet ? Math.max(v, 64, ground(Math.round(pts[i][0]), Math.round(pts[i][1])).y + 1) : v));
  const LIMIT = climb; // blocks up or down in a step
   h[0] = from; h[n - 1] = to; for (let r = 0; r < 60; r++) { for (let i = 1; i < n - 1; i++) h[i] = Math.max(h[i - 1] - LIMIT, Math.min(h[i - 1] + LIMIT, h[i])); for (let i = n - 2; i > 0; i--) h[i] = Math.max(h[i + 1] - LIMIT, Math.min(h[i + 1] + LIMIT, h[i])); }
  { let last = from; h = h.map((v, i) => (last = i === n - 1 ? to : Math.abs(v - last) >= 0.45 ? Math.round(v * 2) / 2 : last)); }
  const near = new Map();
  pts.forEach(([x, z], i) => { for (let a = Math.floor(x - half - 1 - kerb); a <= x + half + 1 + kerb; a++) for (let b = Math.floor(z - half - 1 - kerb); b <= z + half + 1 + kerb; b++) { const d = Math.hypot(a - x, b - z), k = `${a},${b}`, q = near.get(k); if (d <= half + kerb && (!q || d < q.d)) near.set(k, { d, i, a, b }); } });
  for (const { a, b, i, d } of near.values()) {
    const g = ground(a, b), y = Math.floor(h[i]), low = !g || g.wet || g.y < y - 2, rim = kerb ? d > half : [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => !near.has(`${a + p},${b + q}`)), end = i < 2 || i > n - 3;
    if (kerb && rim && (!low || end)) continue;
    if (g?.built && Math.abs(g.y - h[i]) <= 1) continue; // keep the paving of the place it leads to
    c.box(a, y + 1, b, a, y + (inside(i) ? 4 : 7), b, "air"); c.put(a, y, b, pick(s.deck, a, b)); if (h[i] % 1) c.put(a, y + 1, b, slab(s.slab));
    if (low) { if (rim && !end) c.put(a, y + 1, b, s.rail); if (rim && h[i] % 1 && !end) c.put(a, y + 2, b, s.rail); c.put(a, y - 1, b, s.deck[0]); }
    else for (let q = y - 1; q >= Math.min(y - 1, g.y - 1); q--) c.put(a, q, b, "dirt");
  }
  // Lamps on both sides, and piers down to the lake bed
  const side = (i, o) => { const [x, z] = pts[i], [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [Math.round(x - ((q[1] - p[1]) / l) * o), Math.round(z + ((q[0] - p[0]) / l) * o)]; };
  for (let i = 5; i < n - 4; i += 9) for (const e of [-1, 1]) {
    const [x, z] = side(i, e * (half + kerb + 0.9)), g = ground(x, z);
    if (near.has(`${x},${z}`)) continue;
    if (g && !g.wet && g.y >= h[i] - 2) { if (g.built || (i / 9) % 2 < 1 !== e > 0) continue; const y = Math.max(g.y, Math.floor(h[i])); for (let q = g.y; q <= y; q++) c.put(x, q, z, s.deck[0]); c.box(x, y + 1, z, x, y + 2, z, s.post); c.put(x, y + 3, z, lamp(false)); }
    else { const y = Math.floor(h[i]); c.box(x, 48, z, x, y + 1, z, s.pier); c.put(x, y + 2, z, s.rail); c.put(x, y + 3, z, lamp(false)); }
  }
  return { pts, h };
}
// A gateway through the castle's rampart, like the south gate. The wall is one thick; the opening is 5 wide.
function gate(c, x, z, floor) {
  c.box(x, floor + 1, z - 2, x, floor + 7, z + 2, "air"); c.box(x, floor, z - 2, x, floor, z + 2, "stone_bricks");
  for (const e of [-3, 3]) c.box(x - 1, 67, z + e, x + 1, floor + 8, z + e, "brick_block");
  c.box(x - 1, floor + 8, z - 3, x + 1, floor + 8, z + 3, "smooth_sandstone"); for (let e = -3; e <= 3; e += 2) c.box(x - 1, floor + 9, z + e, x + 1, floor + 9, z + e, "smooth_sandstone");
  for (const e of [-1, 1]) c.put(x, floor + 7, z + e, lamp(true));
}
const street = (c, x1, z1, x2, z2) => { for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) { c.put(x, 67, z, "cobblestone"); c.box(x, 68, z, x, 70, z, "air"); } };

export const ROADS = {
  // Over the lake from the Colosseum's road to a west gate, then round the first plot to the village street
  west(c) {
    road(c, { corners: [[-195, -97], [-188, -97], [-182, -97], [-177, -97]], from: 66, to: 67, wide: 5, style: "roman", spans: [[1, 17, 3]] });
    gate(c, -176, -97, 67); street(c, -175, -99, -171, -95); street(c, -173, -94, -171, -88); street(c, -173, -87, -155, -85);
    return { view: [-172.5, 68, -96.5] };
  },
  // From the village street through an east gate to the CN Tower's plaza, then over the lake to the ranch
  east(c) {
    street(c, -37, -42, -18, -40);
    for (const [x, d] of [[-43, "e"], [-41, "w"]]) c.box(x, 68, -42, x, 68, -41, stair("stone", d)); // steps over the coaster's rail
    gate(c, -17, -41, 67);
    road(c, { corners: [[-16, -41], [4, -43], [24, -60], [40, -84], [59, -111]], from: 67, to: 64, wide: 5, style: "stone" });
    road(c, { corners: [[88, -115], [98, -110], [122, -95], [143, -83], [148, -72]], from: 64, to: 63, wide: 5, style: "ranch", spans: [[5, 71, 5]] });
    return { view: [-15.5, 68, -40.5] };
  },
  // The Mall: a red avenue lined with trees, from the castle road to the Victoria Memorial
  mall(c) {
    const { pts, h } = road(c, { corners: [[17, -50], [23, -34], [26, -12], [28, 8], [38, 28], [58, 48], [73, 62], [80, 71]], from: 66, to: 70, wide: 9, style: "mall" });
    for (let i = 10; i < pts.length - 16; i += 9) for (const e of [-1, 1]) {
      const [p, q] = [pts[i - 1], pts[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = Math.round(pts[i][0] - ((q[1] - p[1]) / l) * 9 * e), z = Math.round(pts[i][1] + ((q[0] - p[0]) / l) * 9 * e), g = ground(x, z); if (!g || g.wet || g.built || Math.abs(g.y - h[i]) > 5) continue;
      for (let f = 4; f <= 7; f++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.hypot(a, b) <= (f > 6 ? 1.2 : 2.3) && ground(x + a, z + b)) c.put(x + a, g.y + f, z + b, "oak_leaves|persistent_bit=true"); c.box(x, g.y + 1, z, x, g.y + 5, z, "oak_log|pillar_axis=y"); c.put(x, g.y, z, "dirt");
    }
    for (const [k, b] of c) if (b === "stone_brick_wall" && +k.split(",")[2] >= 60) c.set(k, "air"); // the palace grounds are level with it here
    return { view: [80.5, 71, 70.5] };
  },
  // From the ranch gate along the ranch's north wall and over two arms of the lake, then a grand staircase to Terrasse Dufferin
  chateau(c) {
    const { pts, h } = road(c, { corners: [[151, -70], [168, -71], [184, -71], [213, -70], [226, -64], [240, -62], [254, -62], [273, -62], [292, -62], [312, -62], [316, -62]], from: 63, to: 71, wide: 5, style: "stone", spans: [[29, 62, 3], [105, 121, 2]] });
    for (const [k, b] of c) { const [x, y, z] = k.split(",").map(Number); if (x < 151 && b !== "air") c.set(k, y === 63 ? c.get(k) : "air"); }
    pts.forEach(([x, z], i) => { for (let a = Math.round(x) - 1; a <= Math.round(x) + 1; a++) for (let b = Math.round(z) - 2; b <= Math.round(z) + 2; b++) { const g = ground(a, b); if (g && !g.wet && !g.built && g.y > h[i] + 6) c.box(a, Math.floor(h[i]) + 7, b, a, g.y + 8, b, "air"); } }); // no tunnels
    let y = 71; const WALL = "stone_brick_wall", rests = [332, 333, 349, 350, 351];
    for (let x = 317; x <= 367; x++) { const flat = rests.includes(x); if (!flat) y++;
      for (let z = -65; z <= -59; z++) { const g = ground(x, z), rim = z === -65 || z === -59; c.box(x, Math.min(g.y, y - 1), z, x, y - 1, z, rim ? "stone_bricks" : "cobblestone"); c.box(x, y + 1, z, x, Math.max(y + 7, Math.min(g.y + 8, 126)), z, "air"); c.put(x, y, z, rim || flat ? "stone_bricks" : stair("stone_brick", "e")); if (rim) c.put(x, y + 1, z, WALL); }
      if (x % 8 === 0) for (const z of [-65, -59]) { c.put(x, y + 2, z, WALL); c.put(x, y + 3, z, lamp(false)); } }
    c.box(368, 118, -64, 368, 120, -60, "air"); // through the terrace's railing
    return { view: [153.5, 64, -69.5] };
  },
  // Short paths on the shore: Thousand Gates to the crab claw, and the claw to the pumpkin's pier
  coast(c) {
    for (let x = -81; x <= -71; x++) for (let z = -650; z <= -648; z++) { c.put(x, 63, z, "smooth_stone"); c.box(x, 64, z, x, 66, z, "air"); }
    for (let x = -103; x <= -101; x++) for (let z = -674; z <= -672; z++) { c.put(x, 63, z, "smooth_stone"); c.box(x, 64, z, x, 66, z, "air"); }
    return { view: [-76.5, 64, -648.5] };
  },
};
