// Orthographic preview: node preview.mjs out.png <yaw> <pitch> [x y z radius]
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { build } from "./build.mjs";
import { SIZE, MIN_Y, MAX_Y } from "./canvas.mjs";
const C = [[/water/, 60, 110, 220], [/lapis/, 38, 70, 160], [/light_blue/, 140, 200, 235], [/blue/, 45, 60, 165], [/gold|yellow|hay/, 245, 200, 60], [/lantern|glowstone|campfire|candle/, 255, 235, 170], [/red_sand|orange/, 200, 110, 40], [/brick_block|mangrove/, 150, 70, 55], [/redstone|red_|poppy/, 190, 35, 35], [/leaves|green|lime|azalea|grass/, 70, 130, 55], [/sand/, 220, 205, 155], [/polished_blackstone|deepslate/, 55, 55, 62], [/magenta|purp|pink|allium/, 185, 90, 190], [/dark_oak/, 70, 45, 25], [/spruce|barrel|book|crafting|ladder|birch/, 125, 90, 55], [/stone_brick|andesite|cobble|gravel|smooth_stone/, 130, 130, 132], [/diamond|emerald/, 90, 220, 200], [/rail|iron|dispenser|piston/, 150, 140, 130], [/quartz|white|diorite/, 238, 235, 228], [/glass/, 190, 220, 230]];
const color = (b) => (C.find(([r]) => r.test(b)) ?? [0, 128, 128, 128]).slice(1);
const c = build(), H = MAX_Y - MIN_Y + 1, grid = new Uint16Array(SIZE * SIZE * H), pal = [[0, 0, 0]], ids = new Map();
for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) for (let y = MIN_Y; y < 0; y++) grid[c.key(x, y, z)] = 1;
pal.push([95, 145, 70]);
for (const q of c.cells.values()) { if (q.block === "air") { grid[c.key(q.x, q.y, q.z)] = 0; continue; } if (!ids.has(q.block)) { ids.set(q.block, pal.length); pal.push(color(q.block)); } grid[c.key(q.x, q.y, q.z)] = ids.get(q.block); }
const [, , out, yaw = 60, pitch = 25, tx = 80, ty = 30, tz = 80, rad = 95] = process.argv.map((v, i) => (i > 2 ? +v : v));
const Y = (yaw * Math.PI) / 180, P = (pitch * Math.PI) / 180, W = 1000, HH = 760;
const f = [Math.sin(Y) * Math.cos(P), -Math.sin(P), -Math.cos(Y) * Math.cos(P)], r = [Math.cos(Y), 0, Math.sin(Y)];
const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
const raw = Buffer.alloc((W * 3 + 1) * HH);
for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
  const a = ((i - W / 2) / (W / 2)) * rad, b = (-(j - HH / 2) / (W / 2)) * rad;
  const p = [tx, ty - MIN_Y, tz].map((t, k) => t + r[k] * a - u[k] * b * -1 * (u[1] > 0 ? 1 : -1) - f[k] * 260);
  const lim = [SIZE, H, SIZE]; let t0 = 0, t1 = 999;
  for (let k = 0; k < 3; k++) { if (Math.abs(f[k]) < 1e-9) { if (p[k] < 0 || p[k] >= lim[k]) t1 = -1; continue; } const q = [(0 - p[k]) / f[k], (lim[k] - p[k]) / f[k]].sort((m, n) => m - n); t0 = Math.max(t0, q[0]); t1 = Math.min(t1, q[1]); }
  let col = [150, 190, 230];
  if (t0 < t1) {
    const s = p.map((v, k) => v + f[k] * (t0 + 1e-4)), v = s.map(Math.floor), st = f.map(Math.sign), d = f.map((q) => Math.abs(1 / q)), m = s.map((q, k) => (st[k] > 0 ? v[k] + 1 - q : q - v[k]) * d[k]); let ax = 1;
    while (v.every((q, k) => q >= 0 && q < lim[k])) { const g = grid[(v[1] * SIZE + v[2]) * SIZE + v[0]]; if (g) { const sh = [0.8, 1, 0.62][ax]; col = pal[g].map((q) => q * sh); break; } ax = m[0] < m[1] ? (m[0] < m[2] ? 0 : 2) : m[1] < m[2] ? 1 : 2; v[ax] += st[ax]; m[ax] += d[ax]; }
  }
  for (let k = 0; k < 3; k++) raw[j * (W * 3 + 1) + 1 + i * 3 + k] = col[k];
}
const crc = (b) => { let x = ~0; for (const q of b) { x ^= q; for (let k = 0; k < 8; k++) x = (x >>> 1) ^ (x & 1 ? 0xedb88320 : 0); } return ~x >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(HH, 4); h[8] = 8; h[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", h), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
