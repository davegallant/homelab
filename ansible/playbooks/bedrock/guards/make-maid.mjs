// Draws the Maid of the Mist, the boat at Niagara Falls: looks into pack/, behaviour into ../pack/entities/; and the falls' mist, rainbow
// and roar. After a change raise the version of the resource pack, as for the Shinkansen.
//   nix shell nixpkgs#ffmpeg -c node make-maid.mjs [preview.png]
import { mkdirSync, writeFileSync } from "node:fs";
import { png } from "./model.mjs";
import { R as RATE, define, level, ogg, silence } from "./synth.mjs";
import { BOW } from "../pack/scripts/niagara.js";
// 16 to the block, the bow is -z, and 0 is just above the water. Two decks: people sit in front below, and on top
const S = 128, LONG = 176, W = 80, DECK = 10, UPPER = 50;
const COLOR = { white: [242, 244, 246], blue: [24, 78, 158], hull: [28, 44, 74], red: [176, 38, 42], deck: [156, 122, 82], plank: [138, 106, 70], grey: [150, 156, 164], glass: [70, 110, 140], seat: [44, 96, 170], gold: [240, 190, 70] };
const px = new Uint8Array(S * S * 4), at = {}; Object.entries(COLOR).forEach(([k, q], i) => { const u = (i % 4) * 32, v = Math.floor(i / 4) * 32; at[k] = [u + 1, v + 1, 30, 30]; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const n = k === "deck" && y % 6 === 0 ? 0.82 : 1; px.set([...q.map((c) => Math.round(c * n)), 255], ((v + y) * S + u + x) * 4); } });
const cubes = [], paint = {}, cube = (x, y, z, w, h, d, k, top = k) => { const f = (t) => ({ uv: at[t].slice(0, 2), uv_size: at[t].slice(2) }); cubes.push({ origin: [x, y, z], size: [w, h, d], uv: { north: f(k), south: f(k), east: f(k), west: f(k), up: f(top), down: f(k) } }); paint[cubes.length - 1] = [k, top]; };
// The hull in slices that narrow towards the bow
const wide = (z) => { const t = Math.max(0, (-z - 24) / (LONG / 2 - 24)), s = Math.max(0, (z - 70) / 18); return Math.round((W / 2) * (1 - t ** 2.2 * 0.92) * (1 - s * 0.12)); };
for (let z = -LONG / 2; z < LONG / 2; z += 8) { const w = wide(z + 4), up = z < -56 ? 4 : 0, side = 2 + Math.max(0, w - Math.max(2, wide(z - 4))); cube(-w + 3, -14, z, 2 * w - 6, 10, 8, "red"); cube(-w, -4, z, 2 * w, DECK + 2, 8, "hull", "deck"); // side: thick enough to meet the narrower slice in front
  for (const s of [-1, 1]) for (const [y, h, k, out] of [[DECK - 2, 9 + up, "white", 0], [DECK + 1, 3, "blue", 0.3], [DECK + 16 + up, 1.5, "grey", 0]]) cube(s < 0 ? -w - out : w - side + out, y, z, side, h, 8, k); }
// The cabin amidships, the upper deck on it, the wheelhouse, a funnel and a flag
cube(-28, DECK, -8, 56, 38, 72, "white"); for (const s of [-1, 1]) for (let z = -2; z < 60; z += 14) cube(s < 0 ? -28.4 : 27.6, DECK + 14, z, 0.8, 14, 10, "glass"); cube(-20, DECK + 14, -8.4, 40, 14, 0.8, "glass");
cube(-36, UPPER - 2, -26, 72, 2, 100, "white", "deck"); for (const s of [-1, 1]) for (const z of [-24, 70]) cube(s * 33 - 1, DECK, z, 2, UPPER - DECK - 2, 2, "grey");
for (const s of [-1, 1]) { cube(s < 0 ? -36 : 35, UPPER + 12, -26, 1, 1.5, 100, "grey"); cube(s < 0 ? -36 : 35, UPPER, -26, 1, 3, 100, "blue"); for (let z = -26; z <= 74; z += 20) cube(s < 0 ? -36 : 35, UPPER, Math.min(z, 73), 1, 12, 1, "grey"); } for (const z of [-26, 73]) { cube(-36, UPPER + 12, z, 72, 1.5, 1, "grey"); cube(-36, UPPER, z, 72, 3, 1, "blue"); }
cube(-13, UPPER, 40, 26, 30, 22, "white", "blue"); cube(-11, UPPER + 14, 39.6, 22, 10, 0.8, "glass"); for (const s of [-1, 1]) cube(s < 0 ? -13.4 : 12.6, UPPER + 14, 43, 0.8, 10, 16, "glass"); cube(-1, UPPER + 30, 50, 2, 22, 2, "grey"); cube(-0.5, UPPER + 42, 52, 1, 9, 14, "red"); cube(-2, UPPER + 32, 40, 4, 4, 4, "gold");
// Benches: [x to the rider's left, height, z forward], in blocks
export const SEATS = [[0.75, DECK, 2.9], [-0.75, DECK, 2.9], [1.5, DECK, 1.4], [-1.5, DECK, 1.4], [1.2, UPPER, 0.7], [-1.2, UPPER, 0.7], [1.2, UPPER, -0.9], [-1.2, UPPER, -0.9]].map(([x, y, z]) => [x, y / 16, z]);
for (const [x, y, z] of SEATS) { const X = -x * 16, Z = -z * 16; cube(X - 7, y * 16, Z - 5, 14, 7, 11, "seat"); cube(X - 7, y * 16 + 7, Z + 5, 14, 12, 2, "seat"); }

const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); }, id = "maid";
writeFileSync(new URL(`pack/textures/entity/${id}.png`, import.meta.url), png(px, S, S));
json(`pack/models/entity/${id}.geo.json`, { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: `geometry.pimp.${id}`, texture_width: S, texture_height: S, visible_bounds_width: 24, visible_bounds_height: 12, visible_bounds_offset: [0, 2, 0] }, bones: [{ name: "boat", pivot: [0, 0, 0], cubes }] }] });
json(`pack/entity/${id}.entity.json`, { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: `pimp:${id}`, materials: { default: "entity_alphatest" }, textures: { default: `textures/entity/${id}` }, geometry: { default: `geometry.pimp.${id}` }, render_controllers: [`controller.render.pimp.${id}`] } } });
json(`pack/render_controllers/${id}.render_controllers.json`, { format_version: "1.8.0", render_controllers: { [`controller.render.pimp.${id}`]: { geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: ["Texture.default"] } } });
json(`../pack/entities/${id}.json`, { format_version: "1.21.0", "minecraft:entity": { description: { identifier: `pimp:${id}`, is_spawnable: false, is_summonable: true }, components: {
  "minecraft:type_family": { family: ["boat_ride"] }, "minecraft:collision_box": { width: 3.5, height: 3 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] },
  "minecraft:knockback_resistance": { value: 1 }, "minecraft:physics": { has_gravity: false, has_collision: false }, "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {},
  "minecraft:rideable": { seat_count: SEATS.length, family_types: ["player"], interact_text: "Board the Maid of the Mist", pull_in_entities: false, seats: SEATS.map(([x, y, z]) => ({ position: [x, Math.round((y + 0.42) * 100) / 100, z], lock_rider_rotation: 181 })) },
} } });

/* ---- Particles, with the soft dot of make-sparks.mjs ---- */
const particle = (name, components) => json(`pack/particles/${name}.particle.json`, { format_version: "1.10.0", particle_effect: { description: { identifier: `pimp:${name}`, basic_render_parameters: { material: "particles_blend", texture: "textures/particle/pimp_spark" } }, components } });
const face = (size) => ({ "minecraft:particle_appearance_billboard": { size, facing_camera_mode: "lookat_xyz", uv: { texture_width: 16, texture_height: 16, uv: [0, 0], uv_size: [16, 16] } } }), age = "(variable.particle_age / variable.particle_lifetime)";
particle("mist", { "minecraft:emitter_rate_instant": { num_particles: 5 }, "minecraft:emitter_lifetime_once": { active_time: 0.1 }, "minecraft:emitter_shape_box": { offset: [0, 0, 0], half_dimensions: [4, 1, 4], direction: [0, 1, 0] }, "minecraft:particle_lifetime_expression": { max_lifetime: "3 + variable.particle_random_1 * 2" }, "minecraft:particle_initial_speed": "1.5 + variable.particle_random_2 * 2.5", "minecraft:particle_motion_dynamic": { linear_acceleration: ["(variable.particle_random_3 - 0.5) * 0.8", 0, "(variable.particle_random_4 - 0.5) * 0.8"], linear_drag_coefficient: 0.2 },
  ...face([`2 + ${age} * 4`, `2 + ${age} * 4`]), "minecraft:particle_appearance_tinting": { color: ["variable.color.r", "variable.color.g", "variable.color.b", `math.sin(${age} * 180) * 0.28`] } });
const r = `(${BOW.r} - variable.particle_random_1 * 5)`, a = "(variable.particle_random_2 * 180)", hex = (q) => `#FF${q.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`; // all of the arc from one emitter: how far in decides the colour
particle("rainbow", { "minecraft:emitter_rate_instant": { num_particles: 260 }, "minecraft:emitter_lifetime_once": { active_time: 0.1 }, "minecraft:emitter_shape_point": {}, "minecraft:particle_lifetime_expression": { max_lifetime: 3 }, "minecraft:particle_motion_parametric": { relative_position: [`math.cos(${a}) * ${r} * 0.7071`, `math.sin(${a}) * ${r}`, `math.cos(${a}) * ${r} * 0.7071`] },
  ...face([1.3, 1.3]), "minecraft:particle_appearance_tinting": { color: { interpolant: "variable.particle_random_1", gradient: Object.fromEntries(BOW.colors.map((q, i) => [(i / (BOW.colors.length - 1)).toFixed(1), hex(q)])) } } });

/* ---- The roar: deep noise, nine seconds that fade in and out over one, to be started every eight ---- */
{ const o = silence(9); let seed = 11, low = 0, low2 = 0, mid = 0; const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2 ** 31; };
  for (let i = 0; i < o.length; i++) { const t = i / RATE, n = noise(); low += 0.03 * (n - low); low2 += 0.05 * (low - low2); mid += 0.2 * (n - mid); const fade = Math.min(1, t, 9 - t); o[i] = (low2 * 5 + mid * 0.22) * (1 + 0.12 * Math.sin(t * 2.1) + 0.08 * Math.sin(t * 5.3)) * Math.sin((fade * Math.PI) / 2); }
  const dir = new URL("pack/sounds/niagara/", import.meta.url); mkdirSync(dir, { recursive: true }); ogg(dir, "roar", level(o, 0.6), 2); define({ "pimp.niagara.roar": { category: "ambient", min_distance: 25, max_distance: 130, sounds: [{ name: "sounds/niagara/roar", volume: 1, stream: true }] } }); }

// The boat's horn: two low notes together
{ const o = silence(2.2); for (let i = 0; i < o.length; i++) { const t = i / RATE; for (const f of [146.8, 185]) for (const [k, v] of [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2]]) o[i] += v * Math.sin(2 * Math.PI * f * k * t) * Math.min(1, t / 0.08, (2.2 - t) / 0.4); }
  ogg(new URL("pack/sounds/niagara/", import.meta.url), "horn", level(o, 0.4), 2); define({ "pimp.niagara.horn": { category: "neutral", min_distance: 20, max_distance: 90, sounds: [{ name: "sounds/niagara/horn", volume: 0.8 }] } }); }

if (process.argv[2]) { // from the front corner, from the side, and from a seat on top
  const VW = 1000, VH = 420, img = new Uint8Array(VW * VH * 3 * 4), norm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  [{ eye: [-190, 120, -230], to: [0, 25, 0], fov: 0.42 }, { eye: [-420, 40, 0], to: [0, 30, 0], fov: 0.3 }, { eye: [-19, UPPER + 27, -8], to: [-10, UPPER + 10, -120], fov: 0.9 }].forEach((V, n) => { const f = norm(V.to.map((q, i) => q - V.eye[i])), u0 = norm(cross(f, [0, 1, 0])), u1 = cross(u0, f);
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) { const s = ((i - VW / 2) / (VW / 2)) * V.fov, t = (-(j - VH / 2) / (VW / 2)) * V.fov, d = norm(f.map((q, k) => q + u0[k] * s + u1[k] * t)); let best = 1e9, col = d[1] < 0 && -(V.eye[1] + 1) / d[1] < 3000 ? [58, 100, 180] : [170, 205, 235]; const sea = d[1] < 0 ? -(V.eye[1] + 1) / d[1] : 1e9; best = sea;
      cubes.forEach((c, m) => { let lo = 0.01, hi = 1e9, ax = 0; for (let k = 0; k < 3; k++) { let p = (c.origin[k] - V.eye[k]) / (d[k] || 1e-9), q = (c.origin[k] + c.size[k] - V.eye[k]) / (d[k] || 1e-9); if (p > q) [p, q] = [q, p]; if (p > lo) { lo = p; ax = k; } hi = Math.min(hi, q); } if (lo < hi && lo < best) { best = lo; col = COLOR[paint[m][ax === 1 && d[1] < 0 ? 1 : 0]].map((q) => q * [0.75, 1, 0.88][ax]); } });
      img.set([...col.map(Math.round), 255], ((n * VH + j) * VW + i) * 4); } });
  writeFileSync(process.argv[2], png(img, VW, VH * 3));
}
