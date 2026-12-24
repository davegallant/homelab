// node preview-liberty.mjs out.png <yaw> <pitch> [radius] [height of the middle] [cut z]   A cut takes away everything south of it
import { writeFileSync } from "node:fs";
import { liberty } from "./liberty.mjs";
import { render, color } from "./render.mjs";
const [, , out, yaw = 0, pitch = 12, rad = 110, mid = 70, cut] = process.argv, { grid, names, size: [W, H, D] } = liberty(), SKIP = 30, h = H - SKIP;
const OWN = { waxed_oxidized_copper: [88, 168, 140], waxed_oxidized_cut_copper: [66, 138, 114], waxed_oxidized_chiseled_copper: [104, 186, 156], waxed_oxidized_copper_grate: [70, 140, 118], smooth_sandstone: [222, 208, 166], cut_sandstone: [205, 188, 140], sandstone: [214, 200, 152], gold_block: [250, 208, 60], dirt: [115, 85, 60] };
const pal = names.map((n) => OWN[n] ?? color(n)), g = grid.slice(SKIP * W * D).map((v, i) => (v === 1 || (cut !== undefined && (Math.floor(i / W) % D) - 84 > +cut) ? 0 : v)); const water = pal.length; pal.push([60, 110, 200]); for (let i = 0; i < W * D * 3; i++) if (!g[i]) g[i] = water;
writeFileSync(out, render(g, [W, h, D], pal, { yaw: +yaw, pitch: +pitch, tx: W / 2, ty: +mid + 4, tz: D / 2, rad: +rad }));
