// Draws the Shinkansen's line map, one picture for each station with a mark where you are, and the panel it hangs on. After a change
// raise the version of the resource pack, as for the looks.
//   nix shell nixpkgs#librsvg -c node make-map.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { STATIONS, MAP } from "../pack/scripts/shinkansen.js";
const W = 1024, H = 512, INK = "#14233c", json = (p, v) => { const f = new URL(p, import.meta.url); mkdirSync(new URL(".", f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 2) + "\n"); };
// Where each station is on the map: roughly true, north up. The label goes above (-1) or below (1), to the right (0) or left (4), or below to the right (3)
const AT = { bunker: [470, 270, 3], claw: [470, 104, 4], fuji: [470, 184, 4], machupicchu: [820, 118, 1], cntower: [640, 270, -1], ranch: [790, 270, 1], chateau: [888, 270, -1], palace: [592, 392, 0], eiffel: [662, 462, 4], kruger: [830, 462, 0], lodge: [900, 397, 1],
  colosseum: [350, 270, -1], greatwall: [262, 270, 1], tajmahal: [176, 270, -1], pisa: [104, 270, 1], himeji: [366, 374, 1], pyramid: [110, 426, 1],
  bigben: [470, 432, 0], petra: [240, 426, 1], niagara: [760, 345, 0] };
const LINES = [["#0e9aa7", "bunker", [545, 345], "niagara", [790, 375], [870, 375], "lodge"], ["#6b4fa0", "bunker", "bigben"], ["#d8232a", "claw", "fuji", "bunker", "palace", "eiffel", "kruger"], ["#2b9348", "bunker", [622, 118], "machupicchu"], ["#1c5fb8", "bunker", "cntower", "ranch", "chateau"], ["#ef7d00", "bunker", "colosseum", "greatwall", "tajmahal", "pisa"], ["#e0559a", "bunker", "himeji"], ["#c79a1b", "bunker", [390, 350], [186, 350], "pyramid"], ["#c79a1b", "bunker", [390, 350], [240, 350], "petra"]];
if (Object.keys(STATIONS).some((id) => !AT[id])) throw new Error("A station has no place on the map");
const xy = (q) => (Array.isArray(q) ? q : AT[q]).slice(0, 2).join(" "), esc = (s) => s.replace("&", "&amp;");
function svg(here) {
  const [hx, hy, hl] = AT[here], stops = Object.entries(AT).map(([id, [x, y, l]]) => {
    const big = id === "bunker" ? 15 : 11, name = STATIONS[id].name.replace("Leaning Tower of Pisa", "Tower of Pisa").replace("Great Wall of China", "Great Wall").replace("Kruger National Park", "Kruger Park"), t = l === 0 ? [x + 32, y + 9, "start"] : l === 4 ? [x - 32, y + 9, "end"] : l === 3 ? [x + 34, y + 42, "start"] : [x, l < 0 ? y - 26 : y + 44, "middle"];
    return `<circle cx="${x}" cy="${y}" r="${big}" fill="#fff" stroke="${INK}" stroke-width="6"/><text x="${t[0]}" y="${t[1]}" text-anchor="${t[2]}" font-size="25" stroke="#f6f3ea" stroke-width="7" stroke-linejoin="round" paint-order="stroke" ${id === here ? 'fill="#c8102e"' : ""}>${esc(name)}</text>`; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Noto Sans" font-weight="bold" fill="${INK}"><rect width="${W}" height="${H}" fill="${INK}"/><rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="#f6f3ea"/><rect x="8" y="8" width="${W - 16}" height="48" fill="#12469f"/>
<text x="30" y="42" font-size="30" fill="#fff">Shinkansen</text><text x="${W - 30}" y="41" font-size="24" fill="#fff" text-anchor="end">Every train goes straight to the station you pick</text>
${LINES.map(([c, ...q]) => `<polyline points="${q.map(xy).join(" ")}" fill="none" stroke="${c}" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>`).join("")}${stops.join("")}
<circle cx="${hx}" cy="${hy}" r="24" fill="none" stroke="#c8102e" stroke-width="7"/><circle cx="${hx}" cy="${hy}" r="8" fill="#c8102e"/>
<circle cx="790" cy="190" r="15" fill="none" stroke="#c8102e" stroke-width="6"/><circle cx="790" cy="190" r="5" fill="#c8102e"/><text x="816" y="199" font-size="25" fill="#c8102e">You are here</text></svg>`;
}
const IDS = Object.keys(STATIONS), dir = new URL("pack/textures/entity/linemap/", import.meta.url); mkdirSync(dir, { recursive: true });
for (const id of IDS) writeFileSync(new URL(`${id}.png`, dir), execFileSync("rsvg-convert", ["-"], { input: svg(id), maxBuffer: 1 << 26 }));
const w = MAP.wide * 16, h = MAP.high * 16, edge = { uv: [2, 2], uv_size: [2, 2] };
json("pack/models/entity/linemap.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.linemap", texture_width: W, texture_height: H, visible_bounds_width: MAP.wide + 2, visible_bounds_height: MAP.high + 2, visible_bounds_offset: [0, MAP.high / 2, 0] },
  bones: [{ name: "map", pivot: [0, 0, 0], cubes: [{ origin: [-w / 2, 0, -0.5], size: [w, h, 1], uv: { north: { uv: [0, 0], uv_size: [W, H] }, ...Object.fromEntries(["south", "east", "west", "up", "down"].map((f) => [f, edge])) } }] }] }] });
json("pack/entity/linemap.entity.json", { format_version: "1.10.0", "minecraft:client_entity": { description: { identifier: "pimp:linemap", materials: { default: "entity_alphatest" }, textures: Object.fromEntries(IDS.map((id) => [id, `textures/entity/linemap/${id}`])), geometry: { default: "geometry.pimp.linemap" }, render_controllers: ["controller.render.pimp.linemap"] } } });
json("pack/render_controllers/linemap.render_controllers.json", { format_version: "1.8.0", render_controllers: { "controller.render.pimp.linemap": { arrays: { textures: { "Array.maps": IDS.map((id) => `Texture.${id}`) } }, geometry: "Geometry.default", materials: [{ "*": "Material.default" }], textures: ["Array.maps[q.property('pimp:station')]"] } } });
json("../pack/entities/linemap.json", { format_version: "1.21.0", "minecraft:entity": { description: { identifier: "pimp:linemap", is_spawnable: false, is_summonable: true, properties: { "pimp:station": { type: "int", range: [0, IDS.length - 1], default: 0, client_sync: true } } }, components: {
  "minecraft:type_family": { family: ["map"] }, "minecraft:collision_box": { width: 0.1, height: 0.1 }, "minecraft:health": { value: 1, max: 1 }, "minecraft:damage_sensor": { triggers: [{ cause: "all", deals_damage: "no" }] }, "minecraft:knockback_resistance": { value: 1 },
  "minecraft:physics": { has_gravity: false, has_collision: false }, "minecraft:pushable": { is_pushable: false, is_pushable_by_piston: false }, "minecraft:persistent": {} } } });
