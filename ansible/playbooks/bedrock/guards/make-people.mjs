// Draws the people of the landmarks: one person model (pimp:person) with a texture each. Who has which hat, beard or belly is in
// PEOPLE; to add somebody, append there, so that the numbers of the others stay. Raise the version of the resource pack after a change.
//   node make-people.mjs [preview.png]
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { faces, png, preview } from "./model.mjs";
const S = 128, RED = [190, 24, 30], WHITE = [244, 243, 238], GREEN = [34, 122, 58], GOLD = [238, 190, 66], BLACK = [22, 20, 24], BROWN = [92, 58, 34], PINK = [236, 150, 140];
// name, skin, hair, eyes; coat, trim, trousers, boots; parts beyond the plain body; small people are seven tenths as big
export const PEOPLE = [
  { id: "santa", name: "Santa Claus", skin: [240, 196, 166], hair: WHITE, eyes: [58, 98, 160], coat: RED, trim: WHITE, legs: RED, boots: BLACK, parts: ["cap", "beard", "belly"] },
  { id: "elf", name: "Elf", skin: [232, 184, 148], hair: BROWN, eyes: [52, 110, 60], coat: GREEN, trim: RED, legs: [214, 214, 206], stripes: RED, boots: [120, 72, 36], cap: GREEN, parts: ["cap", "ears"], small: true },
];
const PARTS = ["cap", "beard", "belly", "ears"], hat = (origin, size, uv, part) => ({ origin, size, uv, part });
const BONES = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 24, 0], cubes: [{ origin: [-4, 12, -2], size: [8, 12, 4], uv: [0, 40], part: "coat" }, { origin: [-4, 9, -2], size: [8, 4, 4], uv: [0, 56], inflate: 0.35, part: "skirt" }, { origin: [-4, 13, -2], size: [8, 2, 4], uv: [24, 56], inflate: 0.45, part: "belt" }] },
  { name: "belly", parent: "body", pivot: [0, 18, 0], cubes: [{ origin: [-4, 15.6, -4], size: [8, 6, 3], uv: [0, 66], inflate: 0.2, part: "belly" }] },
  { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0], part: "head" }] },
  { name: "ears", parent: "head", pivot: [0, 28, 0], cubes: [hat([-6, 27, -1], [2, 3, 1], [96, 60], "skin"), hat([4, 27, -1], [2, 3, 1], [96, 60], "skin")] },
  { name: "beard", parent: "head", pivot: [0, 26, 0], cubes: [hat([-4, 21, -5], [8, 6, 1], [96, 40], "beard"), hat([-3, 19, -5], [6, 2, 1], [96, 48], "beard"), hat([-3, 26.6, -5.2], [6, 1, 1], [96, 52], "beard")] },
  { name: "cap", parent: "head", pivot: [0, 31, 0], cubes: [hat([-4.5, 30, -4.5], [9, 2, 9], [32, 0], "brim"), hat([-4, 32, -4], [8, 3, 8], [32, 12], "felt"), hat([-3, 35, -2], [6, 3, 6], [68, 0], "felt"), hat([-1.5, 37, 1], [4, 3, 4], [68, 12], "felt"), hat([-1, 36, 4], [3, 3, 3], [92, 0], "brim")] },
  { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [{ origin: [-8, 12, -2], size: [4, 12, 4], uv: [24, 40], part: "arm" }] },
  { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [{ origin: [4, 12, -2], size: [4, 12, 4], uv: [40, 40], part: "arm" }] },
  { name: "rightLeg", parent: "root", pivot: [-2, 12, 0], cubes: [{ origin: [-4, 0, -2], size: [4, 12, 4], uv: [56, 40], part: "leg" }] },
  { name: "leftLeg", parent: "root", pivot: [2, 12, 0], cubes: [{ origin: [0, 0, -2], size: [4, 12, 4], uv: [72, 40], part: "leg" }] },
];
export function texture(q) {
  const px = new Uint8Array(S * S * 4), noise = (x, y) => { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); }, shade = (c, k) => c.map((v) => Math.round(v * k)), felt = q.cap ?? q.coat;
  const looks = {
    head: (f, x, y) => { if (f === "bottom") return q.skin; if (f !== "front") return y > 5 ? (f === "back" ? shade(q.skin, 0.9) : q.skin) : q.hair; if (y < 2) return q.hair; if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return q.hair; if (y === 4 && (x === 1 || x === 6)) return WHITE; if (y === 4 && (x === 2 || x === 5)) return q.eyes; if (y === 5 && (x === 1 || x === 6)) return PINK; if (y === 5 && (x === 3 || x === 4)) return shade(q.skin, 0.88); if (y === 6 && x > 2 && x < 5) return [176, 84, 78]; return q.skin; },
    coat: (f, x, y) => (f === "front" && (x === 3 || x === 4) ? q.trim : f !== "top" && y === 0 ? q.trim : q.coat), skirt: (f, x, y) => (f !== "top" && y === 3 ? q.trim : q.coat), belt: (f, x) => (f === "front" && (x === 3 || x === 4) ? GOLD : BLACK), belly: (f, x, y) => (f === "front" && (x === 3 || x === 4) ? q.trim : q.coat),
    arm: (f, x, y) => (f === "bottom" || y > 10 ? (q.gloves ?? q.skin) : y > 8 && f !== "top" ? q.trim : q.coat), leg: (f, x, y) => (f === "bottom" || y > 8 ? q.boots : y === 8 ? q.trim : q.stripes && y % 2 ? q.stripes : q.legs),
    skin: () => q.skin, beard: (f, x, y) => shade(q.hair, (x + y) % 3 ? 1 : 0.93), brim: () => q.trim, felt: () => felt,
  };
  for (const b of BONES) for (const c of b.cubes ?? []) for (const [f, [u, v, w, h]] of Object.entries(faces(c))) for (let y = 0; y < Math.ceil(h); y++) for (let x = 0; x < Math.ceil(w); x++) { const p = looks[c.part](f, x, y); const s = 1 + (noise(u + x, v + y) - 0.5) * 0.08; px.set([...p.map((n) => Math.max(0, Math.min(255, Math.round(n * s)))), 255], ((v + y) * S + u + x) * 4); }
  return px;
}
const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); }, WHO = "q.property('pimp:who')", ids = (part) => PEOPLE.flatMap((q, i) => (q.parts?.includes(part) ? [`${WHO} == ${i}`] : [])).join(" || ") || "0";
if (process.argv[1] === new URL(import.meta.url).pathname) {
  for (const q of PEOPLE) { const f = new URL(`pack/textures/entity/people/${q.id}.png`, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, png(texture(q), S, S)); }
  json("pack/models/entity/person.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.person", texture_width: S, texture_height: S, visible_bounds_width: 2, visible_bounds_height: 3.5, visible_bounds_offset: [0, 1.5, 0] }, bones: BONES.map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.map(({ origin, size, uv, inflate }) => ({ origin, size, uv, ...(inflate && { inflate }) })) }) })) }] });
  json("pack/entity/person.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:person", materials: { default: "entity_alphatest" }, textures: Object.fromEntries(PEOPLE.map((q) => [q.id, `textures/entity/people/${q.id}`])), geometry: { default: "geometry.pimp.person" }, animations: { stand: "animation.pimp.person.stand", wave: "animation.pimp.person.wave", look: "animation.pimp.guard.look" }, scripts: { pre_animation: [`variable.small = ${PEOPLE.flatMap((q, i) => (q.small ? [`${WHO} == ${i}`] : [])).join(" || ") || "0"};`], scale: "variable.small ? 0.7 : 1.0", animate: ["look", { wave: "q.property('pimp:wave')" }, { stand: "!q.property('pimp:wave')" }] }, render_controllers: ["controller.render.pimp.person"] } } });
  json("pack/render_controllers/person.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.person": { arrays: { textures: { "Array.people": PEOPLE.map((q) => `Texture.${q.id}`) } }, geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: [`Array.people[${WHO}]`], part_visibility: [{ "*": true }, ...PARTS.map((p) => ({ [p]: ids(p) }))] } } });
  const sway = "math.sin(q.anim_time * 90)"; json("pack/animations/person.animation.json", { format_version: "1.8.0", animations: { "animation.pimp.person.stand": { loop: true, animation_length: 4, bones: { rightArm: { rotation: [`${sway} * 2`, 0, 3] }, leftArm: { rotation: [`${sway} * -2`, 0, -3] }, head: { position: [0, `${sway} * 0.08`, 0] } } }, "animation.pimp.person.wave": { loop: true, animation_length: 1, bones: { rightArm: { rotation: [0, 0, "145 + math.sin(q.anim_time * 720) * 20"] }, leftArm: { rotation: [0, 0, -3] } } } } });
  // who: 0 to 31, so that more people need no change of the entity. It never moves and nothing hurts it
  json("../pack/entities/person.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:person", is_spawnable: false, is_summonable: true, properties: { "pimp:who": { type: "int", range: [0, 31], default: 0, client_sync: true }, "pimp:wave": { type: "bool", default: false, client_sync: true } } }, components: {
    "minecraft:type_family": { family: ["person"] }, "minecraft:collision_box": { width: 0.6, height: 1.9 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] }, "minecraft:knockback_resistance": { value: 1 }, "minecraft:movement": { value: 0 }, "minecraft:physics": {},
    "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {}, "minecraft:interact": { interactions: [{ interact_text: "Talk", swing: true }] }, "minecraft:behavior.look_at_player": { priority: 1, look_distance: 8, probability: 1, angle_of_view_horizontal: 120 } } } });
  const lang = new URL("pack/texts/en_US.lang", import.meta.url), text = readFileSync(lang, "utf8"); if (!text.includes("pimp:person")) writeFileSync(lang, `${text.trimEnd()}\nentity.pimp:person.name=Guide\n`);
  if (process.argv[2]) preview(process.argv[2], BONES.map((b) => b), S, PEOPLE.flatMap((q) => [0, 0.6, Math.PI].map((turn) => ({ tex: hide(q), turn, pose: {} }))));
}
// For the preview: the parts somebody does not have are clear
function hide(q) { const px = texture(q); for (const b of BONES) if (PARTS.includes(b.name) && !q.parts?.includes(b.name)) for (const c of b.cubes) for (const [u, v, w, h] of Object.values(faces(c))) for (let y = 0; y < Math.ceil(h); y++) for (let x = 0; x < Math.ceil(w); x++) px[((v + y) * S + u + x) * 4 + 3] = 0; return px; }
