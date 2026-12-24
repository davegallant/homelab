// Draws the Great Pyramid's mummies: the model, two textures and how they move, into pack/. After a change, raise the version in
// pack/manifest.json and ../files/world_resource_packs.json so players download the new one.
//   node make-mummy.mjs [preview.png]
import { mkdirSync, writeFileSync } from "node:fs";
import { faces, png, preview } from "./model.mjs";
const S = 128, ID = "pimp.mummy";
const BONES = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 12, 0], cubes: [{ origin: [-4, 12, -2], size: [8, 12, 4], uv: [0, 40] }] },
  { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0], part: "head" }] },
  // Only the king wears these: the striped cloth, the cobra on his brow and the beard
  { name: "nemes", parent: "head", pivot: [0, 24, 0], cubes: [{ origin: [-4.5, 28, -4.5], size: [9, 5, 9], uv: [32, 0], part: "cloth" }, { origin: [-6, 21, -1], size: [2, 10, 4], uv: [72, 0], part: "cloth" }, { origin: [4, 21, -1], size: [2, 10, 4], uv: [88, 0], part: "cloth" }, { origin: [-0.5, 31, -5.5], size: [1, 3, 1], uv: [104, 0], part: "gold" }, { origin: [-0.5, 20, -4.5], size: [1, 4, 1], uv: [110, 0], part: "gold" }] },
  { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [{ origin: [-8, 12, -2], size: [4, 12, 4], uv: [24, 40] }] },
  { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [{ origin: [4, 12, -2], size: [4, 12, 4], uv: [40, 40] }, { origin: [7.6, 6, -1], size: [0, 7, 2], uv: [60, 20], part: "rag" }] },
  { name: "rightLeg", parent: "root", pivot: [-2, 12, 0], cubes: [{ origin: [-4, 0, -2], size: [4, 12, 4], uv: [56, 40] }] },
  { name: "leftLeg", parent: "root", pivot: [2, 12, 0], cubes: [{ origin: [0, 0, -2], size: [4, 12, 4], uv: [72, 40] }] },
];
const noise = (x, y) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };
function texture(king) {
  const px = new Uint8Array(S * S * 4), linen = king ? [222, 206, 164] : [206, 194, 164], GOLD = [240, 192, 62], BLUE = [36, 62, 150], DARK = [44, 34, 28], EYE = king ? [255, 220, 90] : [150, 255, 130];
  for (const b of BONES) for (const c of b.cubes ?? []) for (const [face, [u, v, w, h]] of Object.entries(faces(c))) for (let y = 0; y < Math.ceil(h); y++) for (let x = 0; x < Math.ceil(w); x++) {
    // Bandages: slanted strips three pixels wide with a dark edge, a few of them torn
    const strip = (y + Math.floor((x + (face === "back" || face === "left" ? 2 : 0)) / 3)) % 3, torn = noise(u + (x >> 1), v + Math.floor(y / 3)) > 0.93; let q = (torn ? DARK : linen).map((k) => k * (strip === 0 ? 0.7 : strip === 1 ? 1 : 0.93));
    if (c.part === "head" && face === "front") { if (y === 3 || y === 4) q = x === 0 || x === 7 ? q : DARK; if (y === 4 && (x === 2 || x === 5)) q = EYE; if (y === 6 && x > 2 && x < 5) q = DARK; }
    if (c.part === "cloth") q = (face === "top" ? x : y) % 2 ? BLUE : GOLD; if (c.part === "gold") q = GOLD;
    if (king && !c.part && b.name === "body" && face === "front" && y < 3) q = y % 2 ? BLUE : GOLD; // his collar
    const s = 1 + (noise(u + x, v + y) - 0.5) * 0.12; px.set([...q.map((k) => Math.max(0, Math.min(255, Math.round(k * s)))), 255], (Math.floor(v + y) * S + Math.floor(u + x)) * 4);
  }
  return px;
}
const json = (p, v) => { const f = new URL(`pack/${p}`, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); };
["mummy", "mummy_king"].forEach((n, i) => writeFileSync(new URL(`pack/textures/entity/${n}.png`, import.meta.url), png(texture(!!i), S, S)));
json("models/entity/mummy.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: `geometry.${ID}`, texture_width: S, texture_height: S, visible_bounds_width: 5, visible_bounds_height: 4, visible_bounds_offset: [0, 1, 0] }, bones: BONES.map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.map(({ origin, size, uv }) => ({ origin, size, uv })) }) })) }] });
json("entity/mummy.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:mummy", materials: { default: "entity_alphatest" }, textures: { plain: "textures/entity/mummy", king: "textures/entity/mummy_king" }, geometry: { default: `geometry.${ID}` }, animations: { lie: `animation.${ID}.lie`, stand: `animation.${ID}.stand`, walk: `animation.${ID}.walk`, wake: `controller.animation.${ID}.wake` }, scripts: { animate: ["wake"] }, render_controllers: [`controller.render.${ID}`] } } });
json("render_controllers/mummy.render_controllers.json", { format_version: "1.8.0", render_controllers: { [`controller.render.${ID}`]: { geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: ["q.property('pimp:king') ? Texture.king : Texture.plain"], part_visibility: [{ "*": true }, { nemes: "q.property('pimp:king')" }] } } });
// Getting up and lying down are the blend between the two poses: two seconds, as long as RISE in ../pack/scripts/mummies.js
json("animation_controllers/mummy.animation_controllers.json", { format_version: "1.10.0", animation_controllers: { [`controller.animation.${ID}.wake`]: { initial_state: "asleep", states: {
  asleep: { animations: ["lie"], transitions: [{ awake: "q.property('pimp:up')" }], blend_transition: 2 },
  awake: { animations: ["stand", { walk: "q.property('pimp:walk')" }], transitions: [{ asleep: "!q.property('pimp:up')" }], blend_transition: 2 },
} } } });
json("animations/mummy.animation.json", { format_version: "1.8.0", animations: {
  [`animation.${ID}.lie`]: { loop: true, bones: { root: { rotation: [-90, 0, 0], position: [0, 4, 0] }, rightArm: { rotation: [-50, -40, 0] }, leftArm: { rotation: [-50, 40, 0] } } },
  [`animation.${ID}.stand`]: { loop: true, animation_length: 4, bones: { rightArm: { rotation: ["-82 + math.sin(q.anim_time * 90) * 4", 0, 0] }, leftArm: { rotation: ["-74 - math.sin(q.anim_time * 90) * 4", 0, 0] }, head: { rotation: [6, 0, "math.sin(q.anim_time * 90) * 6"] } } },
  [`animation.${ID}.walk`]: { loop: true, animation_length: 1.6, bones: { root: { rotation: [0, 0, "math.sin(q.anim_time * 225) * 4"] }, rightLeg: { rotation: ["math.cos(q.anim_time * 225) * 24", 0, 0] }, leftLeg: { rotation: ["math.cos(q.anim_time * 225) * -24", 0, 0] } } },
} });
if (process.argv[2]) { const plain = BONES.filter((b) => b.name !== "nemes"), arms = { rightArm: -82, leftArm: -74 }, walk = { ...arms, rightLeg: 24, leftLeg: -24 }; preview(process.argv[2], plain, S, [{ tex: texture(false), turn: 0.4, pose: arms }, { tex: texture(false), turn: Math.PI / 2, pose: walk }]); preview(process.argv[2].replace(".png", "-king.png"), BONES, S, [{ tex: texture(true), turn: 0, pose: arms }, { tex: texture(true), turn: 0.6, pose: walk }, { tex: texture(true), turn: Math.PI, pose: arms }]); }
