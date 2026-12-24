// Draws the King's Guard: his model and his three textures, into pack/. Run it after a change, and raise the version in
// pack/manifest.json and ../files/world_resource_packs.json so players download the new one.
//   node make.mjs [preview.png]
import { writeFileSync } from "node:fs";
import { faces, png, preview } from "./model.mjs";
const S = 128, out = (p) => new URL(`pack/${p}`, import.meta.url);
// name, pivot, parent, cubes: origin, size, uv, inflate
const BONES = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "body", parent: "root", pivot: [0, 24, 0], cubes: [{ origin: [-4, 12, -2], size: [8, 12, 4], uv: [0, 40] }, { origin: [-4, 8, -2], size: [8, 4, 4], uv: [0, 56], inflate: 0.35, part: "skirt" }, { origin: [-4, 12, -2], size: [8, 2, 4], uv: [24, 56], inflate: 0.3, part: "belt" }] },
  { name: "head", parent: "body", pivot: [0, 24, 0], cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0], part: "head" }, { origin: [-4.5, 29.5, -4.5], size: [9, 9, 9], uv: [32, 0], part: "bearskin" }, { origin: [-3.5, 38, -3.5], size: [7, 2, 7], uv: [68, 0], part: "bearskin" }] },
  { name: "rightArm", parent: "body", pivot: [-5, 22, 0], cubes: [{ origin: [-8, 12, -2], size: [4, 12, 4], uv: [24, 40], part: "arm" }] },
  { name: "leftArm", parent: "body", pivot: [5, 22, 0], cubes: [{ origin: [4, 12, -2], size: [4, 12, 4], uv: [40, 40], part: "arm" }] },
  { name: "rifle", parent: "body", pivot: [-6, 14, -4], cubes: [{ origin: [-6.5, 11, -4.5], size: [1, 6, 2], uv: [60, 20], part: "wood" }, { origin: [-6.5, 17, -4], size: [1, 15, 1], uv: [68, 20], part: "metal" }, { origin: [-6.5, 32, -4], size: [1, 5, 1], uv: [74, 20], part: "blade", inflate: -0.2 }] },
  { name: "rightLeg", parent: "root", pivot: [-2, 12, 0], cubes: [{ origin: [-4, 0, -2], size: [4, 12, 4], uv: [56, 40], part: "leg" }] },
  { name: "leftLeg", parent: "root", pivot: [2, 12, 0], cubes: [{ origin: [0, 0, -2], size: [4, 12, 4], uv: [72, 40], part: "leg" }] },
];
const SKINS = [[232, 184, 148], [150, 98, 66], [203, 150, 112]], HAIRS = [[92, 58, 34], [28, 20, 18], [48, 34, 26]];
const RED = [186, 22, 28], DARK = [140, 14, 22], GOLD = [238, 190, 66], WHITE = [240, 238, 230], NAVY = [24, 26, 42], BLACK = [16, 16, 20], BOOT = [10, 10, 12];
function texture(n) {
  const px = new Uint8Array(S * S * 4), noise = (x, y) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };
  const paint = (cube, f) => { for (const [face, [u, v, w, h]] of Object.entries(faces(cube))) for (let y = 0; y < Math.ceil(h); y++) for (let x = 0; x < Math.ceil(w); x++) { const c = f(face, x, y, w, h); if (!c) continue; const s = 1 + (noise(u + x, v + y) - 0.5) * (c === BLACK ? 0.9 : 0.09); px.set([...c.map((q) => Math.max(0, Math.min(255, Math.round(q * s)))), 255], (Math.floor(v + y) * S + Math.floor(u + x)) * 4); } };
  const skin = SKINS[n], hair = HAIRS[n], shade = (c, k) => c.map((q) => Math.round(q * k));
  for (const b of BONES) for (const c of b.cubes ?? []) paint(c, {
    undefined: (face, x, y, w) => { // tunic: brass buttons in pairs, white piping, navy collar with gold
      if (face === "top") return NAVY; if (y === 0) return face === "front" && (x === 3 || x === 4) ? GOLD : NAVY; if (face === "front") { if (x === 4) return y % 2 ? WHITE : shade(WHITE, 0.9); if (x === 3 && (y === 2 || y === 3 || y === 6 || y === 7 || y === 10)) return GOLD; if (x === 3) return DARK; } if (face === "back" && (x === 3 || x === 4) && y > 8) return DARK; return RED; },
    skirt: (face, x, y) => (y === 3 && face !== "top" ? WHITE : face === "front" && x === 4 ? WHITE : RED),
    belt: (face, x) => (face === "front" && (x === 3 || x === 4) ? GOLD : WHITE),
    head: (face, x, y) => { if (face === "bottom") return skin; if (face !== "front") return y > 5 || face === "top" ? (face === "back" ? shade(skin, 0.9) : skin) : hair;
      if (y === 4 && (x === 1 || x === 6)) return WHITE; if (y === 4 && (x === 2 || x === 5)) return n === 0 ? [58, 98, 160] : [52, 34, 24]; if (y === 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return hair; if (y === 5 && (x === 3 || x === 4)) return shade(skin, 0.86); if (y === 7 && x > 0 && x < 7) return GOLD; /* the chin chain */ if ((x === 0 || x === 7) && y > 3) return shade(GOLD, 0.85); if (y === 6 && x > 2 && x < 5) return shade(skin, 0.66); return skin; },
    bearskin: () => BLACK,
    arm: (face, x, y) => (face === "top" ? NAVY : face === "bottom" ? WHITE : y === 0 ? NAVY : y === 1 && x % 2 ? GOLD : y > 9 ? WHITE : y === 9 ? GOLD : y === 8 ? NAVY : RED),
    leg: (face, x, y) => (face === "bottom" ? BOOT : y > 8 ? BOOT : (face === "right" || face === "left") && (x === 1 || x === 2) ? RED : NAVY),
    wood: () => [98, 60, 34], metal: (f, x, y) => (y > 6 ? [98, 60, 34] : [70, 72, 78]), blade: () => [206, 210, 216],
  }[c.part]);
  return px;
}
const json = (p, v) => writeFileSync(out(p), JSON.stringify(v, null, 2) + "\n");

for (const n of [0, 1, 2]) writeFileSync(out(`textures/entity/guard${n}.png`), png(texture(n), S, S));
json("models/entity/guard.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.guard", texture_width: S, texture_height: S, visible_bounds_width: 2, visible_bounds_height: 3.5, visible_bounds_offset: [0, 1.5, 0] }, bones: BONES.map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.map(({ origin, size, uv, inflate }) => ({ origin, size, uv, ...(inflate && { inflate }) })) }) })) }] });

if (process.argv[2]) {
  const MARCH = { rightLeg: 28, leftLeg: -28, leftArm: 25 };
  preview(process.argv[2], BONES, S, [[0, 0, {}], [0, 0.6, MARCH], [1, 0, MARCH], [2, Math.PI, {}], [1, Math.PI / 2, MARCH]].map(([n, turn, pose]) => ({ tex: texture(n), turn, pose: { rightArm: -32, ...pose } })));
}
