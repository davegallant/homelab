// node preview-pyramid.mjs out.png <yaw> <pitch> [west x]   A west x cuts away everything west of it, to look inside
import { writeFileSync } from "node:fs";
import { pyramid } from "./pyramid.mjs";
import { render, color } from "./render.mjs";
const [, , out, yaw = 150, pitch = 20, west] = process.argv, { grid, names, size: [W, H, D] } = pyramid(), X0 = -(W - 1) / 2;
const OWN = { sandstone: [216, 200, 150], smooth_sandstone: [226, 212, 168], cut_sandstone: [205, 188, 138], sand: [222, 208, 160], polished_granite: [150, 100, 82], granite: [120, 70, 60], iron_bars: [120, 120, 120] };
const pal = names.map((n) => OWN[n] ?? color(n)), g = grid.map((v, i) => (v === 1 || (west !== undefined && (i % W) + X0 < +west) ? 0 : v));
writeFileSync(out, render(g, [W, H, D], pal, { yaw: +yaw, pitch: +pitch, tx: W / 2, ty: 90, tz: D / 2, rad: 175 }));
