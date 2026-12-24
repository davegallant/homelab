// Shared by make.mjs and make-mummy.mjs: where a cube's sides lie on its texture, PNG files, and a preview
import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
export const faces = ({ uv: [u, v], size: [w, h, d] }) => ({ top: [u + d, v, w, d], bottom: [u + d + w, v, w, d], right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + 2 * d + w, v + d, w, h] });
export function png(px, w, h) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]); }
// A small orthographic ray caster. views: { tex, turn in radians, pose: degrees each bone leans back or forward }
export function preview(file, BONES, S, views) {
  const W = 150, H = 300, img = new Uint8Array(W * views.length * H * 4).fill(255), K = 7;
  views.forEach(({ tex, turn, pose }, vi) => {
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const sx = (px - W / 2) / K, sy = (H - 8 - py) / K, cos = Math.cos(turn), sin = Math.sin(turn); let best = 1e9, colour;
      for (const b of BONES) { const a = ((pose[b.name] ?? 0) * Math.PI) / 180, ca = Math.cos(-a), sa = Math.sin(-a), [, oy, oz] = b.pivot;
        const rot = ([x, y, z], pivot = true) => { const q = [x * cos - z * sin, y, x * sin + z * cos], Y = q[1] - (pivot ? oy : 0), Z = q[2] - (pivot ? oz : 0); return [q[0], Y * ca - Z * sa + (pivot ? oy : 0), Y * sa + Z * ca + (pivot ? oz : 0)]; };
        const o = rot([-sx, sy, -60]), d = rot([0, 0, 1], false);
        for (const c of b.cubes ?? []) { const g = c.inflate ?? 0, lo = c.origin.map((q) => q - g), hi = c.origin.map((q, i) => q + c.size[i] + g); let t0 = -1e9, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) t1 = -1e9; continue; } let a0 = (lo[i] - o[i]) / d[i], a1 = (hi[i] - o[i]) / d[i]; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) { t0 = a0; ax = i; } t1 = Math.min(t1, a1); }
          if (t0 > t1 || t0 >= best) continue; const p = o.map((q, i) => (q + d[i] * t0 - lo[i]) / (hi[i] - lo[i])), face = ax === 0 ? (d[0] > 0 ? "right" : "left") : ax === 1 ? (d[1] > 0 ? "bottom" : "top") : d[2] > 0 ? "front" : "back", [u, v, w, h] = faces(c)[face];
          const fu = { front: p[0], back: 1 - p[0], right: 1 - p[2], left: p[2], top: p[0], bottom: p[0] }[face], fv = ax === 1 ? 1 - p[2] : 1 - p[1], i = (Math.floor(v + Math.min(0.999, fv) * h) * S + Math.floor(u + Math.min(0.999, fu) * w)) * 4; if (!tex[i + 3]) continue; best = t0; const l = [0.82, 1, 0.94][ax]; colour = [tex[i] * l, tex[i + 1] * l, tex[i + 2] * l]; } }
      img.set(colour ? [...colour, 255] : [150, 190, 220, 255], (py * W * views.length + vi * W + px) * 4); } });
  writeFileSync(file, png(img, W * views.length, H));
}
