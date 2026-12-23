// node preview-fuji.mjs out.png <yaw> <pitch> [x y z radius] in world coordinates
import { writeFileSync } from "node:fs";
import { REGION as R, column, weight, STRUCTURES, TREES, treeCells, BASE } from "../pack/scripts/fuji.js";
import { render, color } from "./render.mjs";
const Y0 = 50, H = 240, g = new Uint8Array(R.w * R.d * H), pal = [[0, 0, 0]], ids = new Map();
const id = (b) => { if (b === "air") return 0; if (!ids.has(b)) { ids.set(b, pal.length); pal.push(b === "grass_block" ? [95, 145, 70] : color(b)); } return ids.get(b); };
const put = (x, y, z, b) => { if (x >= R.x && z >= R.z && x < R.x + R.w && z < R.z + R.d && y >= Y0 && y < Y0 + H) g[((y - Y0) * R.d + z - R.z) * R.w + x - R.x] = id(b); };
for (let z = R.z; z < R.z + R.d; z++) for (let x = R.x; x < R.x + R.w; x++) {
  const c = column(x, z), w = weight(x, z), y = Math.round(BASE + (c.y - BASE) * w);
  for (let q = Y0; q < y; q++) put(x, q, z, c.under); put(x, y, z, w < 1 ? "grass_block" : c.top); if (w === 1) { for (let q = c.y + 1; q <= (c.water ?? 0); q++) put(x, q, z, "water"); if (c.deck) put(x, Math.floor(c.deck), z, "spruce_planks"); }
}
for (const t of TREES) for (const [x, y, z, b] of treeCells(t)) put(x, y, z, b);
for (const [k, b] of STRUCTURES) put(...k.split(",").map(Number), b);
const [, , out, yaw = 0, pitch = 20, tx = -96, ty = 130, tz = -420, rad = 240] = process.argv.map((v, i) => (i > 2 ? +v : v));
writeFileSync(out, render(g, [R.w, H, R.d], pal, { yaw, pitch, tx: tx - R.x, ty: ty - Y0, tz: tz - R.z, rad }));
