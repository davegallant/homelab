// Draws the people who live at the landmarks: one model, a texture each, and the parts only some of them wear. Looks go into pack/, behaviour
// into ../pack/entities/. After a change raise the version of the resource pack, as for the guards.
//   node make-guides.mjs [preview.png]
import { mkdirSync, writeFileSync } from "node:fs";
import { faces, png, preview } from "./model.mjs";
import { PEOPLE } from "../pack/scripts/guides.js";
const S = 128, box = (origin, size, uv, part, inflate) => ({ origin, size, uv, part, inflate });
const BONES = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 24, 0], cubes: [box([-4, 12, -2], [8, 12, 4], [0, 40], "top")] },
  { name: "robe", parent: "body", pivot: [0, 12, 0], cubes: [box([-4, 3, -2], [8, 10, 4], [32, 80], "robe", 0.5)] },
  { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [box([-4, 24, -4], [8, 8, 8], [0, 0], "head")] },
  { name: "brim", parent: "head", pivot: [0, 24, 0], cubes: [box([-7, 31, -7], [14, 1, 14], [0, 60], "hat"), box([-4, 32, -4], [8, 4, 8], [0, 80], "band", 0.3)] },
  { name: "helmet", parent: "head", pivot: [0, 24, 0], cubes: [box([-4, 29.5, -4], [8, 5, 8], [32, 0], "helmet", 0.6), box([-0.5, 35, -0.5], [1, 6, 1], [0, 96], "plume")] },
  { name: "turban", parent: "head", pivot: [0, 24, 0], cubes: [box([-4, 29, -4], [8, 4, 8], [64, 0], "turban", 0.9)] },
  { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [box([-8, 12, -2], [4, 12, 4], [24, 40], "arm")] },
  { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [box([4, 12, -2], [4, 12, 4], [40, 40], "arm")] },
  { name: "spear", parent: "body", pivot: [-6, 14, -4], cubes: [box([-6.5, 1, -7], [1, 34, 1], [100, 0], "wood"), box([-7, 35, -7.5], [2, 5, 2], [108, 0], "blade")] },
  { name: "rightLeg", parent: "root", pivot: [-2, 12, 0], cubes: [box([-4, 0, -2], [4, 12, 4], [56, 40], "leg")] },
  { name: "leftLeg", parent: "root", pivot: [2, 12, 0], cubes: [box([0, 0, -2], [4, 12, 4], [72, 40], "leg")] },
];
const WEAR = ["robe", "brim", "helmet", "turban", "spear"], GOLD = [232, 186, 70], STEEL = [150, 156, 166], WOOD = [104, 68, 38];
// top, trim, legs, shoes, hat; wear: the extra parts
const LOOKS = {
  guide: { skin: [158, 106, 72], hair: [30, 22, 18], top: [250, 244, 228], trim: [214, 96, 38], legs: [250, 244, 228], shoe: [120, 70, 40], hat: [222, 84, 40], wear: ["robe", "turban"], beard: true },
  soldier: { skin: [226, 180, 138], hair: [24, 20, 20], top: [170, 30, 34], trim: GOLD, legs: [52, 44, 50], shoe: [24, 22, 26], hat: STEEL, wear: ["robe", "helmet", "spear"], scales: true },
  tourist: { skin: [240, 196, 160], hair: [176, 110, 48], top: [66, 160, 206], trim: [250, 220, 80], legs: [198, 176, 130], shoe: [236, 236, 236], hat: [236, 222, 180], wear: ["brim"], shorts: true },
  samurai: { skin: [230, 186, 146], hair: [20, 18, 22], top: [36, 48, 92], trim: [200, 40, 44], legs: [44, 44, 56], shoe: [30, 26, 28], hat: [34, 36, 46], wear: ["robe", "helmet", "spear"], scales: true },
  farmer: { skin: [172, 116, 78], hair: [26, 20, 18], top: [196, 44, 52], trim: [250, 200, 60], legs: [40, 60, 110], shoe: [110, 74, 44], hat: [206, 60, 70], wear: ["robe", "brim"], stripes: true },
  ranger: { skin: [124, 82, 58], hair: [28, 20, 18], top: [168, 164, 140], trim: GOLD, legs: [60, 76, 52], shoe: [70, 46, 30], hat: [138, 106, 62], wear: ["brim"] },
  lifeguard: { skin: [206, 150, 108], hair: [58, 38, 26], top: [252, 214, 48], trim: [214, 34, 40], legs: [214, 34, 40], shoe: [240, 240, 236], hat: [214, 34, 40], wear: ["brim"], shorts: true },
  lifeguardess: { skin: [242, 200, 168], hair: [214, 164, 84], top: [252, 214, 48], trim: [214, 34, 40], legs: [214, 34, 40], shoe: [240, 240, 236], hat: [214, 34, 40], wear: [], shorts: true, long: true },
};
const IDS = Object.keys(LOOKS); if (IDS.join() !== [...new Set(PEOPLE.map((p) => p.look))].sort((a, b) => IDS.indexOf(a) - IDS.indexOf(b)).join()) throw new Error("guides.js and the looks differ");
function texture(id) {
  const L = LOOKS[id], px = new Uint8Array(S * S * 4), dim = (c, k) => c.map((q) => Math.round(q * k)), grain = (x, y) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return 0.96 + 0.08 * (q - Math.floor(q)); };
  const cloth = (x, y) => (L.scales && y > 2 ? ((x + (y >> 1)) % 2 && y % 2 ? dim(L.top, 0.72) : L.top) : L.stripes && y % 4 === 1 ? L.trim : L.stripes && y % 4 === 3 ? dim(L.top, 0.6) : L.top);
  const DRAW = {
    top: (f, x, y) => (f === "top" ? L.trim : y === 11 ? L.trim : f === "front" && (x === 3 || x === 4) && y < 3 ? L.skin : f === "front" && !L.scales && !L.stripes && (x === 3 || x === 4) ? dim(L.top, 0.86) : cloth(x, y)),
    robe: (f, x, y, w, h) => (y >= h - 2 ? L.trim : f === "front" && (x === 3 || x === 4) ? dim(L.top, 0.8) : cloth(x, y + 3)),
    head: (f, x, y) => { if (f === "bottom") return L.skin; if (f === "top") return L.hair; if (f !== "front") return y < (L.long ? 8 : f === "back" ? 7 : 4) ? L.hair : L.skin; if (y < 2) return L.hair;
      if (y === 4 && (x === 1 || x === 6)) return [250, 250, 250]; if (y === 4 && (x === 2 || x === 5)) return [46, 34, 28]; if (y === 3 && [1, 2, 5, 6].includes(x)) return L.hair; if (L.beard && (y === 7 || (y === 6 && (x < 2 || x > 5)))) return L.hair; if (y === 6 && x > 1 && x < 6) return [186, 78, 72]; return L.skin; },
    hat: () => L.hat, band: (f, x, y) => (y === 3 && f !== "top" ? L.trim : L.hat), helmet: (f, x, y) => (y === 4 && f !== "top" ? L.trim : f === "front" && (x === 3 || x === 4) && y > 1 ? L.trim : L.hat), plume: () => L.trim, turban: (f, x, y) => (f === "front" && (x === 3 || x === 4) && y < 2 ? GOLD : (x + y) % 3 ? L.hat : dim(L.hat, 0.82)),
    arm: (f, x, y) => (f === "bottom" || y > 9 ? L.skin : y === 9 ? L.trim : L.shorts && y > 4 ? L.skin : cloth(x, y)), leg: (f, x, y) => (f === "bottom" || y > 9 ? L.shoe : L.shorts && y > 5 ? L.skin : L.legs), wood: () => WOOD, blade: () => STEEL,
  };
  for (const b of BONES) for (const c of b.cubes ?? []) for (const [f, [u, v, w, h]] of Object.entries(faces(c))) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = DRAW[c.part](f, x, y, w, h), k = grain(u + x, v + y); px.set([...q.map((n) => Math.min(255, Math.round(n * k))), 255], ((v + y) * S + u + x) * 4); }
  return px;
}
const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); };
mkdirSync(new URL("pack/textures/entity/guides/", import.meta.url), { recursive: true }); for (const id of IDS) writeFileSync(new URL(`pack/textures/entity/guides/${id}.png`, import.meta.url), png(texture(id), S, S));
json("pack/models/entity/guide.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.guide", texture_width: S, texture_height: S, visible_bounds_width: 3, visible_bounds_height: 4, visible_bounds_offset: [0, 1.5, 0] }, bones: BONES.map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.map(({ origin, size, uv, inflate }) => ({ origin, size, uv, ...(inflate && { inflate }) })) }) })) }] });
const is = "q.property('pimp:look')", worn = (w) => IDS.map((id, i) => [id, i]).filter(([id]) => LOOKS[id].wear.includes(w)).map(([, i]) => `${is} == ${i}`).join(" || ");
json("pack/render_controllers/guide.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.guide": { arrays: { textures: { "Array.looks": IDS.map((id) => `Texture.${id}`) } }, geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: [`Array.looks[${is}]`], part_visibility: [{ "*": true }, ...WEAR.map((w) => ({ [w]: worn(w) }))] } } });
json("pack/animations/guide.animation.json", { format_version: "1.8.0", animations: {
  "animation.pimp.guide.rest": { loop: true, animation_length: 4, bones: { rightArm: { rotation: ["math.sin(q.anim_time * 90) * 1.5", 0, 0] }, leftArm: { rotation: ["math.sin(q.anim_time * 90) * -1.5", 0, 0] } } },
  "animation.pimp.guide.hold": { loop: true, bones: { rightArm: { rotation: [-32, 0, 0] } } }, // the spear
  "animation.pimp.guide.push": { loop: true, animation_length: 4, bones: { rightArm: { rotation: ["-100 + math.sin(q.anim_time * 180) * 4", 0, 0] }, leftArm: { rotation: ["-100 + math.sin(q.anim_time * 180) * 4", 0, 0] }, rightLeg: { rotation: [18, 0, 0] }, leftLeg: { rotation: [-12, 0, 0] } } },
  "animation.pimp.guide.walk": { loop: true, animation_length: 0.8, bones: { root: { position: [0, "math.abs(math.sin(q.anim_time * 450)) * 0.5", 0] }, rightLeg: { rotation: ["math.cos(q.anim_time * 450) * 26", 0, 0] }, leftLeg: { rotation: ["math.cos(q.anim_time * 450) * -26", 0, 0] }, leftArm: { rotation: ["math.cos(q.anim_time * 450) * 26", 0, 0] } } },
  "animation.pimp.guide.look": { loop: true, bones: { head: { rotation: ["q.target_x_rotation", "math.clamp(q.target_y_rotation, -45, 45)", 0] } } } } });
const spear = IDS.map((id, i) => [id, i]).filter(([id]) => LOOKS[id].wear.includes("spear")).map(([, i]) => `${is} == ${i}`).join(" || "), pushes = `${is} == ${IDS.indexOf("tourist")}`;
json("pack/entity/guide.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:guide", materials: { default: "entity_alphatest" }, textures: Object.fromEntries(IDS.map((id) => [id, `textures/entity/guides/${id}`])), geometry: { default: "geometry.pimp.guide" }, animations: Object.fromEntries(["rest", "hold", "push", "walk", "look"].map((a) => [a, `animation.pimp.guide.${a}`])),
  scripts: { animate: ["look", { rest: `!(${spear}) && !(${pushes})` }, { hold: spear }, { push: pushes }, { walk: "q.property('pimp:walk')" }] }, render_controllers: ["controller.render.pimp.guide"] } } });
json("../pack/entities/guide.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:guide", is_spawnable: false, is_summonable: true, properties: { "pimp:look": { type: "int", range: [0, IDS.length - 1], default: 0, client_sync: true }, "pimp:walk": { type: "bool", default: false, client_sync: true } } }, components: {
  "minecraft:type_family": { family: ["guide"] }, "minecraft:collision_box": { width: 0.6, height: 1.9 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] }, "minecraft:knockback_resistance": { value: 1 }, "minecraft:movement": { value: 0 }, "minecraft:movement.basic": {}, "minecraft:jump.static": {}, "minecraft:navigation.walk": {}, "minecraft:physics": {}, "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {},
  "minecraft:interact": { interactions: [{ on_interact: { event: "pimp:talk", target: "self" }, interact_text: "Talk", swing: true }] }, "minecraft:behavior.look_at_player": { priority: 1, look_distance: 8, probability: 0.05, angle_of_view_horizontal: 120 } }, events: { "pimp:talk": {} } } });
if (process.argv[2]) {
  const shown = (id) => BONES.filter((b) => !WEAR.includes(b.name) || LOOKS[id].wear.includes(b.name)); // one picture a look, as each wears other parts
  for (const id of IDS) preview(process.argv[2].replace(".png", `-${id}.png`), shown(id), S, [0, 0.6, Math.PI].map((turn) => ({ tex: texture(id), turn, pose: id === "tourist" ? { rightArm: -100, leftArm: -100 } : LOOKS[id].wear.includes("spear") ? { rightArm: -32 } : {} })));
}
