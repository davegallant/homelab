// node preview-site.mjs <liberty|machupicchu|pisa|...> out.png <yaw> <pitch> <radius> <x y z of the middle> [cut z]
// World coordinates. The natural ground around the design is drawn too; a cut takes away everything south of it
import { readFileSync, writeFileSync } from "node:fs";
import { render, color } from "./render.mjs";
const [, , name, out, yaw = 0, pitch = 30, rad = 130, x, y, z, cut] = process.argv, { grid, names, size: [W, H, D], from: [X, Y, Z] } = (await import(`./${name}.mjs`))[name]();
const OWN = { grass_block: [104, 148, 62], cobblestone: [128, 126, 122], mossy_cobblestone: [112, 124, 96], stone: [122, 122, 122], andesite: [138, 138, 136], tuff: [104, 106, 98], hay_block: [196, 160, 60], packed_mud: [142, 106, 80], polished_andesite: [160, 164, 162], polished_diorite: [206, 206, 208], moss_block: [90, 116, 48], jungle_leaves: [50, 110, 30], gravel: [140, 134, 130], dirt: [115, 85, 60], andesite_slab: [150, 150, 146], smooth_quartz: [238, 234, 226], quartz_pillar: [250, 248, 240], light_gray_concrete: [168, 170, 166], iron_bars: [150, 150, 150], brick_block: [160, 90, 74] };
const pal = names.map((n) => OWN[n.split("|")[0]] ?? (/copper/.test(n) ? [82, 162, 132] : color(n))), g = grid.map((v) => (v === 1 ? 0 : v)), wild = pal.length; pal.push([92, 122, 70], [90, 130, 200]);
for (const [x1, q, row] of JSON.parse(readFileSync(new URL(`${name}.json`, import.meta.url), "utf8"))) row.split(";").forEach((v, i) => { const a = x1 + i - X, b = q - Z, h = parseInt(v.replace("~", "")); if (a < 0 || a >= W || b < 0 || b >= D) return; for (let k = 0; k <= h - Y; k++) { const n = (k * D + b) * W + a; if (!grid[n]) g[n] = v[0] === "~" ? wild + 1 : wild; } });
if (cut !== undefined) for (let i = 0; i < g.length; i++) if ((Math.floor(i / W) % D) + Z > +cut) g[i] = 0;
writeFileSync(out, render(g, [W, H, D], pal, { yaw: +yaw, pitch: +pitch, tx: x - X, ty: y - Y, tz: z - Z, rad: +rad }));
