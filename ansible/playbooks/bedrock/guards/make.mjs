// Draws the King's Guard: his model and his three textures, into pack/. Run it after a change, and raise the version in
// pack/manifest.json and ../files/world_resource_packs.json so players download the new one.
//   node make.mjs [preview.png]
import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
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
const faces = ({ uv: [u, v], size: [w, h, d] }) => ({ top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + 2 * d + w, v + d, w, h] });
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
function png(px, w, h) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); }
const json = (p, v) => writeFileSync(out(p), JSON.stringify(v, null, 2) + "\n");

for (const n of [0, 1, 2]) writeFileSync(out(`textures/entity/guard${n}.png`), png(texture(n), S, S));
json("models/entity/guard.geo.json", { format_version: "1.12.0", "minecraft:geometry": [{ description: { identifier: "geometry.pimp.guard", texture_width: S, texture_height: S, visible_bounds_width: 2, visible_bounds_height: 3.5, visible_bounds_offset: [0, 1.5, 0] }, bones: BONES.map(({ name, parent, pivot, cubes }) => ({ name, ...(parent && { parent }), pivot, ...(cubes && { cubes: cubes.map(({ origin, size, uv, inflate }) => ({ origin, size, uv, ...(inflate && { inflate }) })) }) })) }] });

// Preview: a small orthographic ray caster, front and back, with the pose of the marching animation
if (process.argv[2]) {
  const views = [[0, 0, false], [0, 0.6, true], [1, 0, true], [2, Math.PI, false], [1, Math.PI / 2, true]], W = 150, H = 300, img = new Uint8Array(W * views.length * H * 4).fill(255), K = 7;
  views.forEach(([n, turn, marching], vi) => { const tex = texture(n), swing = { rightLeg: 28, leftLeg: -28, leftArm: 25, rightArm: -32 };
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const sx = (px - W / 2) / K, sy = (H - 8 - py) / K, cos = Math.cos(turn), sin = Math.sin(turn); let best = 1e9, colour;
      for (const b of BONES) { const a = ((marching ? swing[b.name] ?? 0 : b.name === "rightArm" ? -32 : 0) * Math.PI) / 180, ca = Math.cos(-a), sa = Math.sin(-a), [, oy, oz] = b.pivot;
        const rot = ([x, y, z], pivot = true) => { const q = [x * cos - z * sin, y, x * sin + z * cos], Y = q[1] - (pivot ? oy : 0), Z = q[2] - (pivot ? oz : 0); return [q[0], Y * ca - Z * sa + (pivot ? oy : 0), Y * sa + Z * ca + (pivot ? oz : 0)]; };
        const o = rot([-sx, sy, -60]), d = rot([0, 0, 1], false);
        for (const c of b.cubes ?? []) { const g = c.inflate ?? 0, lo = c.origin.map((q) => q - g), hi = c.origin.map((q, i) => q + c.size[i] + g); let t0 = -1e9, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) t1 = -1e9; continue; } let a0 = (lo[i] - o[i]) / d[i], a1 = (hi[i] - o[i]) / d[i]; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) { t0 = a0; ax = i; } t1 = Math.min(t1, a1); }
          if (t0 > t1 || t0 >= best) continue; const p = o.map((q, i) => (q + d[i] * t0 - lo[i]) / (hi[i] - lo[i])), face = ax === 0 ? (d[0] > 0 ? "right" : "left") : ax === 1 ? (d[1] > 0 ? "bottom" : "top") : d[2] > 0 ? "front" : "back", [u, v, w, h] = faces(c)[face];
          const fu = { front: p[0], back: 1 - p[0], right: 1 - p[2], left: p[2], top: p[0], bottom: p[0] }[face], fv = ax === 1 ? 1 - p[2] : 1 - p[1], i = (Math.floor(v + Math.min(0.999, fv) * h) * S + Math.floor(u + Math.min(0.999, fu) * w)) * 4; if (!tex[i + 3]) continue; best = t0; const l = [0.82, 1, 0.94][ax]; colour = [tex[i] * l, tex[i + 1] * l, tex[i + 2] * l]; } }
      img.set(colour ? [...colour, 255] : [150, 190, 220, 255], (py * W * views.length + vi * W + px) * 4); } });
  writeFileSync(process.argv[2], png(img, W * views.length, H));
}
