// Draws VOXELLE, the group of the concert (pimp:idol): one model with a texture each, their dances, and the show's particles. The
// dances are written once, in beats, and become an animation for each song's speed. Raise the version of the resource pack after a change.
//   node make-idols.mjs [preview.png]
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { faces, png } from "./model.mjs";
import { MEMBERS, MOVES, SONGS, HOME, IDLE } from "../pack/scripts/concert.js";
const S = 128, WHITE = [246, 245, 250], BLACK = [26, 24, 32], SILVER = [196, 202, 214], GOLD = [240, 196, 84];
// In the order of MEMBERS: skin, hair, eyes, top, trim, legs, boots, and the parts beyond the plain body
export const LOOKS = {
  azure: { skin: [238, 200, 172], hair: [58, 128, 226], eyes: [40, 70, 150], top: [70, 176, 240], trim: WHITE, legs: WHITE, boots: [70, 176, 240], parts: ["bob", "shoulders"] },
  amber: { skin: [214, 164, 124], hair: [246, 190, 60], eyes: [110, 70, 30], top: [252, 214, 84], trim: BLACK, legs: [214, 164, 124], boots: BLACK, skirt: BLACK, parts: ["twintails", "bob", "skirt"] },
  coral: { skin: [246, 210, 184], hair: [255, 120, 176], eyes: [120, 50, 90], top: [255, 96, 160], trim: GOLD, legs: [246, 210, 184], boots: WHITE, skirt: WHITE, parts: ["long", "bow", "skirt"] },
  jade: { skin: [198, 142, 104], hair: [34, 40, 44], eyes: [30, 110, 70], top: [44, 190, 120], trim: SILVER, legs: BLACK, boots: WHITE, parts: ["spikes", "jacket"] },
  violet: { skin: [232, 190, 160], hair: [196, 172, 236], eyes: [90, 50, 140], top: [122, 66, 196], trim: SILVER, legs: BLACK, boots: [122, 66, 196], parts: ["cap", "jacket"] },
};
const PARTS = ["bob", "twintails", "long", "bow", "spikes", "cap", "skirt", "jacket", "shoulders"], cube = (origin, size, uv, part, inflate) => ({ origin, size, uv, part, ...(inflate && { inflate }) });
export const BONES = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 12, 0], cubes: [cube([-4, 12, -2], [8, 12, 4], [0, 40], "top")] },
  { name: "skirt", parent: "body", pivot: [0, 13, 0], cubes: [cube([-4, 11, -2], [8, 3, 4], [0, 56], "skirt", 0.5), cube([-5, 9, -3], [10, 2, 6], [0, 64], "skirt", 0.3)] },
  { name: "jacket", parent: "body", pivot: [0, 18, 0], cubes: [cube([-4, 11, -2], [8, 13, 4], [24, 56], "jacket", 0.45)] },
  { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [cube([-4, 24, -4], [8, 8, 8], [0, 0], "head"), cube([-4, 24, -4], [8, 8, 8], [32, 0], "fringe", 0.45), cube([-5, 26, -3], [1, 3, 3], [96, 0], "mic"), cube([-4.8, 25.4, -5], [3, 1, 1], [96, 8], "mic")] },
  { name: "bob", parent: "head", pivot: [0, 28, 0], cubes: [cube([-4.6, 22, -2], [9, 4, 7], [64, 0], "hair", 0.1)] },
  { name: "long", parent: "head", pivot: [0, 29, 3], cubes: [cube([-4.5, 13, 3.2], [9, 13, 2], [0, 20], "hair", 0.1), cube([-5.2, 19, -2], [1, 8, 5], [24, 20], "hair"), cube([4.2, 19, -2], [1, 8, 5], [24, 20], "hair")] },
  { name: "twintails", parent: "head", pivot: [0, 30, 1], cubes: [cube([-8, 28, 0], [4, 3, 3], [40, 20], "hair"), cube([4, 28, 0], [4, 3, 3], [40, 20], "hair"), cube([-9, 17, 0], [3, 12, 3], [56, 20], "hair"), cube([6, 17, 0], [3, 12, 3], [56, 20], "hair")] },
  { name: "bow", parent: "head", pivot: [0, 32, 0], cubes: [cube([-5, 31.5, -1], [4, 3, 2], [72, 20], "trim"), cube([1, 31.5, -1], [4, 3, 2], [72, 20], "trim"), cube([-1, 32, -1.2], [2, 2, 2], [86, 20], "trim")] },
  { name: "spikes", parent: "head", pivot: [0, 32, 0], cubes: [cube([-4, 32, -4], [8, 1, 7], [64, 12], "hair"), cube([-3.5, 33, -3.5], [3, 2, 3], [96, 14], "streak"), cube([0.5, 33, -3], [3, 2, 3], [96, 14], "streak"), cube([-1.5, 33, 0], [3, 2, 3], [96, 14], "streak")] },
  { name: "cap", parent: "head", pivot: [0, 31, 0], cubes: [cube([-4.5, 30, -4.5], [9, 3, 9], [72, 27], "felt", 0.3), cube([-3.5, 29.8, -8], [7, 1, 4], [72, 40], "felt")] },
  { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [cube([-7, 12, -2], [3, 12, 4], [24, 40], "arm")] },
  { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [cube([4, 12, -2], [3, 12, 4], [40, 40], "arm")] },
  { name: "shoulders", parent: "body", pivot: [0, 23, 0], cubes: [cube([-8, 22, -2.5], [4, 3, 5], [56, 56], "trim"), cube([4, 22, -2.5], [4, 3, 5], [56, 56], "trim")] },
  { name: "rightLeg", parent: "root", pivot: [-2, 12, 0], cubes: [cube([-4, 0, -2], [4, 12, 4], [56, 40], "leg")] },
  { name: "leftLeg", parent: "root", pivot: [2, 12, 0], cubes: [cube([0, 0, -2], [4, 12, 4], [72, 40], "leg")] },
];
export function texture(q) {
  const px = new Uint8Array(S * S * 4), noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); }, shade = (c, k) => c.map((v) => v * k), none = null, bare = q.legs === q.skin;
  const looks = {
    head: (f, x, y) => { if (f === "top" || f === "back") return q.hair; if (f !== "front") return y < 5 && f !== "bottom" ? q.hair : q.skin; if (y < 2) return q.hair; if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return shade(q.hair, 0.7); if ((y === 4 || y === 5) && (x === 1 || x === 6)) return y === 4 ? WHITE : [250, 160, 160]; if (y === 4 && (x === 2 || x === 5)) return q.eyes; if (y === 6 && x > 2 && x < 5) return [206, 84, 96]; return q.skin; },
    fringe: (f, x, y) => { if (f === "top") return q.hair; if (f === "bottom") return none; if (f === "front") return y < 2 || (y === 2 && x !== 3 && x !== 4) || (x === 0 && y < 5) || (x === 7 && y < 5) ? q.hair : none; return y < (f === "back" ? 7 : 4) ? q.hair : none; },
    hair: (f, x, y) => shade(q.hair, (x + (y >> 1)) % 3 ? 1 : 0.9), streak: (f, x, y) => (y ? q.hair : q.top), felt: (f, x, y) => (y === 2 && f !== "top" ? q.trim : q.top), trim: () => q.trim, mic: () => BLACK,
    top: (f, x, y) => { if (f === "top") return q.top; if (y > 9) return bare ? (y === 10 ? q.trim : q.skirt) : y === 10 ? q.trim : q.legs; if (f === "front") { if (y === 0 && x > 1 && x < 6) return q.skin; if (y > 2 && y < 7 && [[0, 1, 1, 0], [1, 1, 1, 1], [1, 1, 1, 1], [0, 1, 1, 0]][y - 3][x - 2]) return q.trim; } return y === 9 ? shade(q.top, 0.85) : q.top; },
    skirt: (f, x, y) => (f === "bottom" ? shade(q.skirt ?? BLACK, 0.7) : (x + y) % 3 === 0 ? shade(q.skirt ?? BLACK, 0.9) : (q.skirt ?? BLACK)), jacket: (f, x, y) => (f === "front" ? (x > 2 && x < 5 ? none : x === 2 || x === 5 ? q.trim : BLACK) : f === "bottom" ? none : y === 12 ? q.trim : BLACK),
    arm: (f, x, y) => (f === "bottom" || y > 9 ? q.skin : y === 9 ? q.trim : q.parts.includes("jacket") ? BLACK : y > 3 && q.skirt ? q.skin : y === 3 && q.skirt ? q.trim : q.top), leg: (f, x, y) => (f === "bottom" || y > 7 ? q.boots : y === 7 ? q.trim : q.legs),
  };
  for (const b of BONES) for (const c of b.cubes ?? []) for (const [f, [u, v, w, h]] of Object.entries(faces(c))) for (let y = 0; y < Math.ceil(h); y++) for (let x = 0; x < Math.ceil(w); x++) { const p = looks[c.part](f, x, y); if (!p) { px.set([0, 0, 0, 0], ((v + y) * S + u + x) * 4); continue; } const s = 1 + (noise(u + x, v + y) - 0.5) * 0.06; px.set([...p.map((n) => Math.max(0, Math.min(255, Math.round(n * s)))), 255], ((v + y) * S + u + x) * 4); }
  return px;
}

/* ---- Dances. b counts beats; angles in degrees: an arm's x below zero lifts it forward, the right arm's z above zero and the left arm's below zero lift it to the side ---- */
const s = (k, at = 0) => `math.sin((b${at ? ` + ${at}` : ""}) * ${k})`, up = (k = 180) => `math.abs(${s(k)})`, bone = (rotation, position) => ({ ...(rotation && { rotation }), ...(position && { position }) }), LOOP = 16;
const step = { root: bone(null, [`${s(90)} * 3`, 0, 0]), rightLeg: bone([0, 0, `math.max(0, ${s(90)}) * -14`]), leftLeg: bone([0, 0, `math.min(0, ${s(90)}) * -14`]) }, bounce = (h) => bone(null, [0, `${up()} * ${h}`, 0]), knees = (deg) => ({ rightLeg: bone([`math.max(0, ${s(180)}) * -${deg}`, 0, 0]), leftLeg: bone([`math.max(0, 0 - ${s(180)}) * -${deg}`, 0, 0]) });
export const DANCES = {
  idle: { body: bone([0, `${s(45)} * 3`, 0]), rightArm: bone([`${s(45)} * 4`, 0, 5]), leftArm: bone([`${s(45)} * -4`, 0, -5]), head: bone([0, `${s(30)} * 12`, 0]) },
  step: { ...step, body: bone([0, `${s(90)} * 12`, 0]), rightArm: bone([`-35 + ${s(180)} * 25`, 0, 12]), leftArm: bone([`-35 - ${s(180)} * 25`, 0, -12]), head: bone([`${up()} * 6`, `${s(90)} * 10`, 0]) },
  point: { root: bounce(1), body: bone([0, `${s(90)} * 16`, 0]), rightArm: bone([0, 0, `70 + ${s(90)} * 75`]), leftArm: bone([0, 0, `-70 + ${s(90)} * 75`]), rightLeg: bone([0, 0, `4 + math.max(0, ${s(90)}) * 12`]), leftLeg: bone([0, 0, `-4 + math.min(0, ${s(90)}) * 12`]), head: bone([-8, `${s(90)} * 18`, 0]) },
  wave: { root: bone(null, [`${s(90)} * 2`, 0, 0]), body: bone([0, 0, `${s(90)} * 5`]), rightArm: bone([0, 0, `158 + ${s(90)} * 20`]), leftArm: bone([0, 0, `-158 + ${s(90)} * 20`]), head: bone([-6, 0, `${s(90)} * 8`]) },
  jump: { root: bounce(6), rightArm: bone([`-20 - ${up()} * 40`, 0, `40 + ${up()} * 110`]), leftArm: bone([`-20 - ${up()} * 40`, 0, `-40 - ${up()} * 110`]), rightLeg: bone([`${up()} * 22`, 0, 5]), leftLeg: bone([`${up()} * -22`, 0, -5]) },
  heart: { root: bone(null, [`${s(90)} * 3`, `${up()} * 0.8`, 0]), body: bone([0, 0, `${s(90)} * 7`]), rightArm: bone([-12, 0, `172 + ${up()} * 8`]), leftArm: bone([-12, 0, `-172 - ${up()} * 8`]), rightLeg: bone([0, 0, `math.max(0, ${s(90)}) * -10`]), leftLeg: bone([0, 0, `math.min(0, ${s(90)}) * -10`]), head: bone([0, 0, `${s(90)} * 12`]) },
  // Round once in the first two beats of every four
  spin: { root: bone([0, "math.hermite_blend(math.min(1, math.mod(b, 4) / 2)) * 360", 0], [0, `${up(90)} * 2`, 0]), rightArm: bone([0, 0, `85 + ${s(180)} * 15`]), leftArm: bone([0, 0, `-85 + ${s(180)} * 15`]), rightLeg: bone([`${s(180)} * 14`, 0, 0]), leftLeg: bone([`${s(180)} * -14`, 0, 0]) },
  sway: { root: bone(null, [`${s(90)} * 2.5`, 0, 0]), body: bone([0, `${s(90)} * 20`, `${s(90)} * 4`]), rightArm: bone([`-70 + ${s(90)} * 30`, 0, -18]), leftArm: bone([`-70 - ${s(90)} * 30`, 0, 18]), rightLeg: bone([0, 0, 4]), leftLeg: bone([0, 0, -4]), head: bone([0, `${s(90)} * -20`, 0]) },
  march: { root: bounce(1), ...knees(42), rightArm: bone([`${s(180)} * 45 - 15`, 0, 8]), leftArm: bone([`${s(180)} * -45 - 15`, 0, -8]), head: bone([`${up()} * 5`, 0, 0]) },
  clap: { ...step, root: bone(null, [`${s(90)} * 2`, `${up()} * 0.8`, 0]), rightArm: bone([-82, `-38 + ${up()} * 30`, 0]), leftArm: bone([-82, `38 - ${up()} * 30`, 0]), head: bone([`${up()} * 8`, 0, 0]) },
  bow: { body: bone(["math.min(1, b / 2) * 38", 0, 0]), rightArm: bone(["math.min(1, b / 2) * -30", 0, "math.min(1, b / 2) * 35"]), leftArm: bone([20, 0, -8]), head: bone(["math.min(1, b / 2) * 14", 0, 0]) },
};
// The same expression as a number, for the preview and the tests
export function value(e, b) { if (typeof e === "number") return e; const rad = Math.PI / 180, math = { sin: (d) => Math.sin(d * rad), abs: Math.abs, min: Math.min, max: Math.max, mod: (a, n) => a % n, hermite_blend: (t) => 3 * t * t - 2 * t * t * t }; return new Function("math", "b", `return ${e}`)(math, b); }
const beat = (e, ticks) => (typeof e === "number" ? e : e.replace(/\bb\b/g, `(q.anim_time * ${+(20 / ticks).toFixed(5)})`));
const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); }, WHO = "q.property('pimp:who')", ids = (part) => MEMBERS.flatMap((m, i) => (LOOKS[m.id].parts.includes(part) ? [`${WHO} == ${i}`] : [])).join(" || ") || "0";
const name = (move, song) => `animation.pimp.idol.${move}.${song}`;
function files() {
  for (const m of MEMBERS) { const f = new URL(`pack/textures/entity/idols/${m.id}.png`, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, png(texture(LOOKS[m.id]), S, S)); }
  json("pack/models/entity/idol.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.idol", texture_width: S, texture_height: S, visible_bounds_width: 64, visible_bounds_height: 8, visible_bounds_offset: [0, 2, 0] }, bones: BONES.map(({ name: n, parent, pivot, cubes }) => ({ name: n, ...(n === "root" ? { parent: "place" } : { parent }), pivot, ...(cubes && { cubes: cubes.map(({ part, ...c }) => c) }) })).toSpliced(0, 0, { name: "place", pivot: [0, 0, 0] }) }] });
  const all = SONGS.flatMap((g, k) => MOVES.map((m) => [m, k, g.beat]));
  json("pack/animations/idol.animation.json", { format_version: "1.8.0", animations: { ...Object.fromEntries(all.map(([m, k, t]) => [name(m, k), { loop: true, animation_length: (LOOP * t) / 20, bones: Object.fromEntries(Object.entries(DANCES[m]).map(([n, q]) => [n, Object.fromEntries(Object.entries(q).map(([w, v]) => [w, v.map((e) => beat(e, t))]))])) }])),
    "animation.pimp.idol.place": { loop: true, bones: { place: { position: ["variable.dx * -16", 0, "variable.dz * -16"] } } } } });
  json("pack/animation_controllers/idol.animation_controllers.json", { format_version: "1.10.0", animation_controllers: { "controller.animation.pimp.idol": { initial_state: "s0", states: Object.fromEntries(all.map(([m, k], i) => [`s${i}`, { animations: [`d${i}`], transitions: all.flatMap((_, j) => (j === i ? [] : [{ [`s${j}`]: `q.property('pimp:move') == ${j}` }])), blend_transition: 0.25 }])) } } });
  // Where a member is in the formation is only seen, not walked: the entity stays, and each player's game moves the picture smoothly
  const glide = (v, p) => `variable.${v} = variable.${v} + (q.property('pimp:${p}') - variable.${v}) * math.min(1, q.delta_time * 2.6);`;
  json("pack/entity/idol.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:idol", materials: { default: "entity_alphatest" }, textures: Object.fromEntries(MEMBERS.map((m) => [m.id, `textures/entity/idols/${m.id}`])), geometry: { default: "geometry.pimp.idol" }, animations: { dance: "controller.animation.pimp.idol", place: "animation.pimp.idol.place", ...Object.fromEntries(all.map(([m, k], i) => [`d${i}`, name(m, k)])) },
    scripts: { initialize: ["variable.dx = q.property('pimp:dx');", "variable.dz = q.property('pimp:dz');"], pre_animation: [glide("dx", "dx"), glide("dz", "dz")], animate: ["place", "dance"] }, render_controllers: ["controller.render.pimp.idol"] } } });
  json("pack/render_controllers/idol.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.idol": { arrays: { textures: { "Array.idols": MEMBERS.map((m) => `Texture.${m.id}`) } }, geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: [`Array.idols[${WHO}]`], part_visibility: [{ "*": true }, ...PARTS.map((p) => ({ [p]: ids(p) }))] } } });
  json("../pack/entities/idol.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:idol", is_spawnable: false, is_summonable: true, properties: { "pimp:who": { type: "int", range: [0, MEMBERS.length - 1], default: 0, client_sync: true }, "pimp:move": { type: "int", range: [0, all.length - 1], default: IDLE, client_sync: true }, "pimp:dx": { type: "float", range: [-32, 32], default: 0, client_sync: true }, "pimp:dz": { type: "float", range: [-32, 32], default: 0, client_sync: true } } }, components: {
    "minecraft:type_family": { family: ["idol"] }, "minecraft:collision_box": { width: 0.6, height: 1.9 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] }, "minecraft:knockback_resistance": { value: 1 }, "minecraft:movement": { value: 0 }, "minecraft:physics": {},
    "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {}, "minecraft:interact": { interactions: [{ interact_text: "Talk", swing: true }] } } } });
  // The game takes a decimal number only with its point, which JSON.stringify leaves out
  const f = new URL("../pack/entities/idol.json", import.meta.url); writeFileSync(f, readFileSync(f, "utf8").replace(/"type": "float",\s+"range": \[\s+-32,\s+32\s+\],\s+"default": 0,/g, '"type": "float", "range": [-32.0, 32.0], "default": 0.0,'));
  const lang = new URL("pack/texts/en_US.lang", import.meta.url), text = readFileSync(lang, "utf8"); if (!text.includes("pimp:idol")) writeFileSync(lang, `${text.trimEnd()}\nentity.pimp:idol.name=VOXELLE\n`);
  sparks();
}
// pimp:beam, a spotlight's ray along variable.dir; pimp:confetti; pimp:glitter over a light stick
function sparks() {
  const W = 32, px = new Uint8Array(W * W * 4); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, 1 - Math.abs(x - 15.5) / (4 + (y / W) * 11.5)) * (1 - y / W) ** 0.7; px.set([255, 255, 255, Math.round(150 * a)], (y * W + x) * 4); } writeFileSync(new URL("pack/textures/particle/pimp_beam.png", import.meta.url), png(px, W, W));
  const out = (id, material, tex, components) => json(`pack/particles/${id}.particle.json`, { format_version: "1.10.0", particle_effect: { description: { identifier: `pimp:${id}`, basic_render_parameters: { material, texture: `textures/particle/${tex}` } }, components } }), once = { "minecraft:emitter_lifetime_once": { active_time: 0.1 } }, life = "variable.particle_age / variable.particle_lifetime";
  const board = (size, n, more) => ({ "minecraft:particle_appearance_billboard": { size, uv: { texture_width: n, texture_height: n, uv: [0, 0], uv_size: [n, n] }, ...more } }), tint = (alpha) => ({ "minecraft:particle_appearance_tinting": { color: ["variable.color.r", "variable.color.g", "variable.color.b", alpha] } });
  out("beam", "particles_add", "pimp_beam", { "minecraft:emitter_rate_instant": { num_particles: 1 }, ...once, "minecraft:emitter_shape_point": {}, "minecraft:particle_lifetime_expression": { max_lifetime: 1.3 }, "minecraft:particle_initial_speed": 0, "minecraft:particle_motion_dynamic": {}, ...board([1.6, "variable.reach"], W, { facing_camera_mode: "lookat_direction", direction: { mode: "custom", custom_direction: ["variable.dir.x", "variable.dir.y", "variable.dir.z"] } }), ...tint(`math.sin(${life} * 180) * 0.55`) }); // comes and goes slowly
  out("confetti", "particles_alpha", "pimp_square", { "minecraft:emitter_rate_instant": { num_particles: 40 }, ...once, "minecraft:emitter_shape_box": { offset: [0, 0, 0], half_dimensions: [14, 1.5, 12], direction: [0, -1, 0] }, "minecraft:particle_lifetime_expression": { max_lifetime: "7 + variable.particle_random_4 * 2" }, "minecraft:particle_initial_speed": 0.6, "minecraft:particle_initial_spin": { rotation: "variable.particle_random_1 * 360", rotation_rate: "(variable.particle_random_2 - 0.5) * 500" },
    "minecraft:particle_motion_dynamic": { linear_acceleration: ["math.sin(variable.particle_age * 150 + variable.particle_random_1 * 360) * 2", -1.6, "math.cos(variable.particle_age * 130 + variable.particle_random_2 * 360) * 2"], linear_drag_coefficient: 0.7 }, "minecraft:particle_motion_collision": { collision_radius: 0.05, coefficient_of_restitution: 0, collision_drag: 12 }, ...board(["0.09", "0.09 * math.abs(math.cos(variable.particle_age * 300 + variable.particle_random_3 * 360))"], 4, { facing_camera_mode: "lookat_xyz" }), ...tint(1) });
  out("glitter", "particles_add", "pimp_spark", { "minecraft:emitter_rate_instant": { num_particles: 5 }, ...once, "minecraft:emitter_shape_sphere": { radius: 0.25, direction: "outwards" }, "minecraft:particle_lifetime_expression": { max_lifetime: 0.9 }, "minecraft:particle_initial_speed": 0.8, "minecraft:particle_motion_dynamic": { linear_acceleration: [0, 0.6, 0] }, ...board([`0.12 * (1 - ${life})`, `0.12 * (1 - ${life})`], 16, { facing_camera_mode: "lookat_xyz" }), ...tint(1) });
  writeFileSync(new URL("pack/textures/particle/pimp_square.png", import.meta.url), png(new Uint8Array(64).fill(255), 4, 4));
}
// Every member in a pose, as the game turns it: x and z count the other way round here, where y goes up. Seen from the front (and a little from the side)
function preview(file, views) {
  const W = 130, H = 210, COLS = 11, rows = Math.ceil(views.length / COLS), img = new Uint8Array(W * COLS * H * rows * 4), K = 4.6, rad = Math.PI / 180;
  const mat = ([x, y, z]) => { const [a, b, c] = [x, y, z].map((q) => q * rad), [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]; return [[cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc], [cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc], [-sb, sa * cb, ca * cb]]; };
  views.forEach(({ look, move, b: at, turn }, vi) => {
    const q = LOOKS[look], tex = texture(q), dance = DANCES[move], world = {}; for (const b of BONES) { const a = dance[b.name] ?? {}, r = (a.rotation ?? [0, 0, 0]).map((e) => value(e, at)), p = (a.position ?? [0, 0, 0]).map((e) => value(e, at)); world[b.name] = { m: mat([-r[0], r[1], -r[2]]), p, pivot: b.pivot, up: b.parent }; }
    const back = (o, d, n) => { const chain = []; for (let c = n; c; c = world[c].up) chain.unshift(world[c]); for (const { m, p, pivot } of chain) { const t = o.map((v, i) => v - p[i] - pivot[i]), inv = (v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]); o = inv(t).map((v, i) => v + pivot[i]); d = inv(d); } return [o, d]; };
    const c0 = Math.cos(turn), s0 = Math.sin(turn);
    for (let py = 0; py < H; py++) for (let x = 0; x < W; x++) { const sx = -(x - W / 2) / K, sy = (H - 14 - py) / K; let best = 1e9, col = [44, 40, 66]; const O = [sx * c0 + 60 * s0, sy, sx * s0 - 60 * c0], D = [-s0, 0, c0];
      for (const b of BONES) { if (PARTS.includes(b.name) && !q.parts.includes(b.name)) continue; const [o, d] = back(O, D, b.name);
        for (const c of b.cubes ?? []) { const g = c.inflate ?? 0, lo = c.origin.map((v) => v - g), hi = c.origin.map((v, i) => v + c.size[i] + g); let t0 = -1e9, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) t1 = -1e9; continue; } let a0 = (lo[i] - o[i]) / d[i], a1 = (hi[i] - o[i]) / d[i]; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) { t0 = a0; ax = i; } t1 = Math.min(t1, a1); }
          if (t0 > t1 || t0 >= best) continue; const p = o.map((v, i) => (v + d[i] * t0 - lo[i]) / (hi[i] - lo[i])), face = ax === 0 ? (d[0] > 0 ? "right" : "left") : ax === 1 ? (d[1] > 0 ? "bottom" : "top") : d[2] > 0 ? "front" : "back", [u, v, w, h] = faces(c)[face], fu = { front: p[0], back: 1 - p[0], right: 1 - p[2], left: p[2], top: p[0], bottom: p[0] }[face], fv = ax === 1 ? 1 - p[2] : 1 - p[1], i = (Math.floor(v + Math.min(0.999, Math.max(0, fv)) * h) * S + Math.floor(u + Math.min(0.999, Math.max(0, fu)) * w)) * 4; if (!tex[i + 3]) continue; best = t0; const l = [0.8, 1, 0.95][ax]; col = [tex[i] * l, tex[i + 1] * l, tex[i + 2] * l]; } }
      img.set([...col, 255], (((Math.floor(vi / COLS) * H + py) * W * COLS) + (vi % COLS) * W + x) * 4); } });
  writeFileSync(file, png(img, W * COLS, H * rows));
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  files(); const five = MEMBERS.map((m) => m.id);
  if (process.argv[2]) preview(process.argv[2], [...five.map((look) => ({ look, move: "idle", b: 0, turn: 0 })), ...five.map((look) => ({ look, move: "idle", b: 0, turn: 0.6 })), { look: "coral", move: "idle", b: 0, turn: Math.PI }, ...MOVES.map((move, i) => ({ look: five[i % 5], move, b: 0.5, turn: 0.3 })), ...MOVES.map((move, i) => ({ look: five[i % 5], move, b: 3, turn: 0.3 }))]);
}
