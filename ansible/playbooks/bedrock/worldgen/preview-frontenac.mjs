// node preview-frontenac.mjs out.png <yaw> <pitch> [top f]   A top cuts the building open at that height
import { writeFileSync } from "node:fs";
import { frontenac } from "./frontenac.mjs";
import { render, color } from "./render.mjs";
const [, , out, yaw = 70, pitch = 25, top] = process.argv, { grid, names, size: [W, H, D] } = frontenac(), SKIP = 30, h = H - SKIP;
const OWN = { brick_block: [176, 104, 78], waxed_oxidized_cut_copper: [92, 158, 134], waxed_weathered_copper: [100, 140, 110], stone_bricks: [150, 150, 146], smooth_stone: [185, 185, 180], packed_ice: [160, 200, 250] };
const pal = names.map((n) => OWN[n] ?? color(n)), g = grid.slice(SKIP * W * D).map((v, i) => (v === 1 || /^light_block/.test(names[v]) || (top !== undefined && Math.floor(i / W / D) + SKIP - 50 > +top) ? 0 : v));
writeFileSync(out, render(g, [W, h, D], pal, { yaw: +yaw, pitch: +pitch, tx: W / 2, ty: 45, tz: D / 2, rad: 112 }));
