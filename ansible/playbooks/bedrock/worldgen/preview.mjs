// Orthographic preview: node preview.mjs out.png <yaw> <pitch> [x y z radius]
import { writeFileSync } from "node:fs";
import { build } from "./build.mjs";
import { SIZE, MIN_Y, MAX_Y } from "./canvas.mjs";
import { render, color } from "./render.mjs";
const c = build(), H = MAX_Y - MIN_Y + 1, grid = new Uint16Array(SIZE * SIZE * H), pal = [[0, 0, 0]], ids = new Map();
for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) for (let y = MIN_Y; y < 0; y++) grid[c.key(x, y, z)] = 1;
pal.push([95, 145, 70]);
for (const q of c.cells.values()) { if (q.block === "air") { grid[c.key(q.x, q.y, q.z)] = 0; continue; } if (!ids.has(q.block)) { ids.set(q.block, pal.length); pal.push(color(q.block)); } grid[c.key(q.x, q.y, q.z)] = ids.get(q.block); }
const [, , out, yaw = 60, pitch = 25, tx = 80, ty = 30, tz = 80, rad = 95] = process.argv.map((v, i) => (i > 2 ? +v : v));
writeFileSync(out, render(grid, [SIZE, H, SIZE], pal, { yaw, pitch, tx, ty: ty - MIN_Y, tz, rad }));
