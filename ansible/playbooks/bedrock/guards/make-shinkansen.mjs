// Draws the Shinkansen: its looks into pack/ and its behaviour into ../pack/entities/. After a change of looks, raise the version in
// pack/manifest.json and ../files/world_resource_packs.json so players download the new one.
//   node make-shinkansen.mjs [preview.png]
import { mkdirSync, writeFileSync } from "node:fs";
import { png } from "./model.mjs";
// 16 to the block. The front is -z. Two hollow cars of CAR each, a nose at both ends: the same both ways round.
const S = 512, CAR = 144, W = 56, BASE = 6, FLOOR = 10, TOP = 54, NOSE = 96, STEP = 4, HIGH = TOP - BASE;
const WHITE = [240, 243, 247], BLUE = [18, 70, 160], GREY = [150, 156, 164], DARK = [26, 30, 38], CREAM = [226, 220, 206], SEAT = [40, 84, 150], CARPET = [92, 96, 110], LAMP = [255, 252, 235];
const px = new Uint8Array(S * S * 4), dot = (x, y, q, a = 255) => px.set([...q, a], (y * S + x) * 4);
const paint = (u, v, w, h, f) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = f(x, y); if (q) dot(u + x, v + y, q); } return [u, v, w, h]; };
// Six windows a car, and a door seam near one end. Mirror images match, so the wall can be seen through from both sides
const pane = (x, y) => { const k = (x - 6) % 22, at = Math.floor((x - 6) / 22); return x >= 6 && at < 6 && k >= 2 && k < 20 && y >= 14 && y < 30; };
const band = (y) => (y < 2 ? GREY : y >= 32 && y < 37 ? BLUE : y >= 38 && y < 39 ? BLUE : y >= HIGH - 4 ? GREY : WHITE); // y counts down from the roof
const T = {
  out: paint(0, 0, CAR, HIGH, (x, y) => (pane(x, y) ? null : band(y))),
  in: paint(0, 50, CAR, HIGH, (x, y) => (pane(x, y) ? null : y < 5 ? LAMP : y > 33 ? GREY : CREAM)),
  nose: paint(150, 0, NOSE, HIGH, (x, y) => band(y)), roof: paint(0, 100, CAR, W, (x, y) => (Math.abs(y - W / 2) < 10 && x % 48 > 8 && x % 48 < 40 ? GREY : WHITE)),
  ceiling: paint(0, 160, CAR, W, (x, y) => (Math.abs(y - W / 2 + 0.5) < 5 ? LAMP : CREAM)), carpet: paint(0, 220, CAR, W, (x, y) => (Math.abs(y - W / 2 + 0.5) < 7 ? CARPET : [70, 74, 86])),
  end: paint(150, 50, W, HIGH, (x, y) => (Math.abs(x - W / 2 + 0.5) < 9 && y > 12 ? DARK : CREAM)), front: paint(150, 100, W, HIGH, (x, y) => band(y)),
  seat: paint(210, 100, 16, 16, (x, y) => (y < 4 ? WHITE : SEAT)), dark: paint(230, 100, 16, 16, () => DARK), glass: paint(250, 100, 64, 16, () => [32, 40, 54]), white: paint(320, 100, 64, 64, () => WHITE), lamp: paint(390, 100, 8, 8, () => LAMP),
};
const uv = ([u, v, w, h]) => ({ uv: [u, v], uv_size: [w, h] }), all = (t) => Object.fromEntries(["north", "south", "east", "west", "up", "down"].map((f) => [f, uv(t)])), cubes = [];
const cube = (origin, size, faces) => cubes.push({ origin, size, uv: faces });
for (const z of [-CAR, 0]) {
  for (const x of [-W / 2, W / 2 - 2]) { const left = x < 0; cube([x, BASE, z], [2, HIGH, CAR], { ...all(T.white), [left ? "east" : "west"]: uv(T.out), [left ? "west" : "east"]: uv(T.in) }); }
  cube([-W / 2, TOP, z], [W, 2, CAR], { ...all(T.white) }); cube([-W / 2 + 2, BASE, z], [W - 4, FLOOR - BASE, CAR], all(T.dark));
  cube([-W / 2 + 2, FLOOR, z], [W - 4, 0.2, CAR], all([0, 234, 30, 28])); cube([-5, TOP - 0.4, z], [10, 0.4, CAR], all(T.lamp)); cube([-W / 2 + 6, 1, z + 8], [W - 12, 5, CAR - 16], all(T.dark));
}
for (const z of [-CAR, CAR - 1]) cube([-W / 2 + 2, BASE, z], [W - 4, HIGH, 1], all(T.end));
// The long nose: slices that get lower and narrower, and a dark windscreen where it climbs to the roof
for (const s of [-1, 1]) for (let i = 0; i < NOSE / STEP; i++) {
  const t = (i + 0.5) / (NOSE / STEP), h = Math.round((HIGH + 2) * (0.22 + 0.78 * Math.pow(1 - Math.pow(t, 1.5), 0.85))), w = 2 * Math.round((W / 2) * Math.pow(1 - Math.pow(t, 3.2), 0.5) * 0.98 + 0.5), z = s < 0 ? -CAR - (i + 1) * STEP : CAR + i * STEP;
  const cut = Math.max(0, HIGH - h), side = uv([150 + i * STEP, cut, STEP, HIGH - cut]), face = uv([150 + Math.round((W - Math.min(w, W)) / 2), 100 + cut, Math.min(w, W), HIGH - cut]), glass = t > 0.2 && t < 0.5;
  cube([-w / 2, BASE, z], [w, h, STEP], { north: face, south: face, east: side, west: side, up: uv(T.white), down: uv(T.dark) });
  if (glass) cube([-w / 2 + 8, BASE + h - 1, z - 0.1], [w - 16, 1.4, STEP + 0.2], all(T.glass));
  if (i === 17) for (const x of [-w / 2 + 3, w / 2 - 9]) cube([x, BASE + h - 6, s < 0 ? z - 0.3 : z + STEP], [6, 3, 0.3], all(T.lamp));
}
// Seats: rows of two, facing forward, with the aisle between them. x to the rider's left, z forward, in blocks
export const ROWS = [5.5, 2, -2, -5.5], SEATS = ROWS.flatMap((z) => [0.95, -0.95].map((x) => [x, z]));
for (const [x, z] of SEATS) { const X = -x * 16, Z = -z * 16; cube([X - 7, FLOOR, Z - 6], [14, 6, 13], all([210, 105, 16, 11])); cube([X - 7, FLOOR + 6, Z + 7], [14, 18, 3], all(T.seat)); }

const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); };
mkdirSync(new URL("pack/textures/entity/", import.meta.url), { recursive: true }); writeFileSync(new URL("pack/textures/entity/shinkansen.png", import.meta.url), png(px, S, S));
json("pack/models/entity/shinkansen.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.shinkansen", texture_width: S, texture_height: S, visible_bounds_width: 64, visible_bounds_height: 12, visible_bounds_offset: [0, 2, 0] }, bones: [{ name: "train", pivot: [0, 0, 0], cubes }] }] });
json("pack/entity/shinkansen.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:shinkansen", materials: { default: "entity_alphatest" }, textures: { default: "textures/entity/shinkansen" }, geometry: { default: "geometry.pimp.shinkansen" }, render_controllers: ["controller.render.pimp.shinkansen"] } } });
json("pack/render_controllers/shinkansen.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.shinkansen": { geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: ["Texture.default"] } } });
json("../pack/entities/shinkansen.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:shinkansen", is_spawnable: false, is_summonable: true },
  // Only while it runs does it keep the land around it loaded, further ahead than a seated player would
  component_groups: { "pimp:running": { "minecraft:tick_world": { radius: 6, never_despawn: true } } }, events: { "pimp:go": { add: { component_groups: ["pimp:running"] } }, "pimp:rest": { remove: { component_groups: ["pimp:running"] } } }, components: {
  "minecraft:type_family": { family: ["train"] }, "minecraft:collision_box": { width: 3, height: 3 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] },
  "minecraft:knockback_resistance": { value: 1 }, "minecraft:physics": { has_gravity: false, has_collision: false }, "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {},
  "minecraft:rideable": { seat_count: SEATS.length, family_types: ["player"], interact_text: "Board the Shinkansen", pull_in_entities: false, seats: SEATS.map(([x, z]) => ({ position: [x, 0.95, z], lock_rider_rotation: 181 })) },
} } });

if (process.argv[2]) { // side, front corner, and from a seat
  const VW = 1000, VH = 330, img = new Uint8Array(VW * VH * 3 * 4), views = [
    { dir: [-1, -0.08, 0], c: [0, 30, 0], k: 0.5 }, { dir: [-0.62, -0.35, 0.7], c: [0, 24, -40], k: 0.45 }, { eye: [-15, 38, 32], dir: [0.12, -0.03, -1], fov: 0.9 }];
  const norm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  views.forEach((V, n) => { const f = norm(V.dir), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
      const a = i - VW / 2, b = VH / 2 - j, o = V.eye ?? V.c.map((q, k) => q + (r[k] * a + u[k] * b) * V.k - f[k] * 900), d = V.eye ? f.map((q, k) => q + ((r[k] * a + u[k] * b) / VH) * 2 * V.fov) : f; let best = 1e9, col = [165, 190, 215];
      for (const c of cubes) { let t0 = -1e9, t1 = 1e9, ax = 0; for (let k = 0; k < 3; k++) { const lo = c.origin[k], hi = lo + c.size[k], dk = Math.abs(d[k]) < 1e-9 ? 1e-9 : d[k]; let p = (lo - o[k]) / dk, q = (hi - o[k]) / dk; if (p > q) [p, q] = [q, p]; if (p > t0) { t0 = p; ax = k; } t1 = Math.min(t1, q); }
        if (t0 > t1 || t0 <= 0.01 || t0 >= best) continue; const h = o.map((q, k) => (q + d[k] * t0 - c.origin[k]) / c.size[k]), face = ax === 0 ? (d[0] > 0 ? "east" : "west") : ax === 1 ? (d[1] > 0 ? "down" : "up") : d[2] > 0 ? "north" : "south", { uv: [U, Vv], uv_size: [w, hh] } = c.uv[face];
        const fu = ax === 0 ? h[2] : h[0], fv = ax === 1 ? h[2] : 1 - h[1], m = (Math.floor(Vv + Math.min(0.999, Math.max(0, fv)) * hh) * S + Math.floor(U + Math.min(0.999, Math.max(0, fu)) * w)) * 4; if (!px[m + 3]) continue; best = t0; const l = [0.84, 1, 0.92][ax]; col = [px[m] * l, px[m + 1] * l, px[m + 2] * l]; }
      img.set([...col, 255], ((n * VH + j) * VW + i) * 4); } });
  writeFileSync(process.argv[2], png(img, VW, VH * 3));
}
