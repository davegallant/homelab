// Draws the crowd of the concert (pimp:fan): the group's model with a light stick, everyday clothes and a texture for each look. They
// dance to the same animations as the group, so they keep the beat. Run it after make-idols.mjs. Raise the version of the resource pack.
//   node make-fans.mjs
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { png } from "./model.mjs";
import { BONES, texture } from "./make-idols.mjs";
import { SONGS, MOVES, FANS, FAN_LOOKS, FAN_MOVES } from "../pack/scripts/concert.js";
const S = 128, SKINS = [[246, 210, 184], [224, 176, 140], [188, 134, 96], [140, 94, 64], [98, 64, 44]], HAIRS = [[34, 28, 26], [92, 58, 34], [214, 170, 92], [150, 66, 36], [60, 44, 40], [190, 80, 150]];
const TOPS = [[58, 128, 226], [246, 190, 60], [255, 96, 160], [44, 190, 120], [150, 96, 220], [240, 240, 244]], LEGS = [[46, 66, 110], [40, 40, 48], [120, 104, 84], [96, 120, 160]], SHOES = [[240, 240, 240], [40, 36, 40], [200, 60, 60]];
const HEADS = [["bob"], ["spikes"], ["long"], ["cap"], ["twintails", "bob"], ["spikes"], ["bob", "bow"], ["cap", "bob"]], PARTS = ["bob", "twintails", "long", "bow", "spikes", "cap", "skirt", "jacket", "shoulders"];
// Neighbouring numbers differ in everything
export const LOOKS = Array.from({ length: FAN_LOOKS }, (_, i) => ({ skin: SKINS[(i * 3) % 5], hair: HAIRS[(i * 5 + (i >> 2)) % 6], eyes: [60, 50, 44], top: TOPS[i % 6], trim: TOPS[(i + 2 + (i >> 3)) % 6], legs: LEGS[(i * 3 + (i >> 1)) % 4], boots: SHOES[i % 3], parts: HEADS[i % HEADS.length] }));
// The stick is held up from the hand, and glows: its texture lies in a corner nobody else uses
const STICK = { name: "stick", parent: "rightArm", pivot: [-5.5, 13, 0], cubes: [{ origin: [-6, 6.5, -0.5], size: [1, 6, 1], uv: [120, 120] }] };
const json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); }, WHO = "q.property('pimp:who')";
if (process.argv[1] === new URL(import.meta.url).pathname) {
  LOOKS.forEach((q, i) => { const px = texture(q); for (let y = 120; y < 128; y++) for (let x = 120; x < 128; x++) { if (px[(y * S + x) * 4 + 3]) throw new Error("the stick's corner is taken"); px.set([...q.top.map((v) => Math.min(255, v + 70)), 255], (y * S + x) * 4); } const f = new URL(`pack/textures/entity/fans/fan${i}.png`, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, png(px, S, S)); });
  json("pack/models/entity/fan.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.fan", texture_width: S, texture_height: S, visible_bounds_width: 3, visible_bounds_height: 4, visible_bounds_offset: [0, 1.5, 0] }, bones: [...BONES, STICK].map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.filter((c) => c.part !== "mic").map(({ part, ...c }) => c) }) })) }] });
  const all = SONGS.flatMap((_, k) => FAN_MOVES.map((m) => `animation.pimp.idol.${m}.${k}`));
  json("pack/animation_controllers/fan.animation_controllers.json", { format_version: "1.10.0", animation_controllers: { "controller.animation.pimp.fan": { initial_state: "s0", states: Object.fromEntries(all.map((_, i) => [`s${i}`, { animations: [`d${i}`], transitions: all.flatMap((_1, j) => (j === i ? [] : [{ [`s${j}`]: `q.property('pimp:move') == ${j}` }])), blend_transition: 0.25 }])) } } });
  json("pack/entity/fan.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:fan", materials: { default: "entity_alphatest" }, textures: Object.fromEntries(LOOKS.map((_, i) => [`fan${i}`, `textures/entity/fans/fan${i}`])), geometry: { default: "geometry.pimp.fan" }, animations: { dance: "controller.animation.pimp.fan", ...Object.fromEntries(all.map((n, i) => [`d${i}`, n])) },
    scripts: { pre_animation: [`variable.tall = 0.82 + math.mod(${WHO} * 5, 7) * 0.03;`], scale: "variable.tall", animate: ["dance"] }, render_controllers: ["controller.render.pimp.fan"] } } });
  const ids = (part) => LOOKS.flatMap((q, i) => (q.parts.includes(part) ? [`${WHO} == ${i}`] : [])).join(" || ") || "0";
  json("pack/render_controllers/fan.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.fan": { arrays: { textures: { "Array.fans": LOOKS.map((_, i) => `Texture.fan${i}`) } }, geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: [`Array.fans[${WHO}]`], part_visibility: [{ "*": true }, ...PARTS.map((p) => ({ [p]: ids(p) }))] } } });
  // No behaviour at all, so that forty of them cost the server next to nothing
  json("../pack/entities/fan.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:fan", is_spawnable: false, is_summonable: true, properties: { "pimp:who": { type: "int", range: [0, FAN_LOOKS - 1], default: 0, client_sync: true }, "pimp:move": { type: "int", range: [0, all.length - 1], default: 0, client_sync: true } } }, components: {
    "minecraft:type_family": { family: ["fan"] }, "minecraft:collision_box": { width: 0.6, height: 1.8 }, "minecraft:health": { value: 20, max: 20, min: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] }, "minecraft:knockback_resistance": { value: 1 }, "minecraft:movement": { value: 0 }, "minecraft:physics": {}, "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {} } } });
  const lang = new URL("pack/texts/en_US.lang", import.meta.url), text = readFileSync(lang, "utf8"); if (!text.includes("pimp:fan.")) writeFileSync(lang, `${text.trimEnd()}\nentity.pimp:fan.name=Fan\n`);
  console.log(`${FANS.length} fans, ${LOOKS.length} looks`); void MOVES;
}
