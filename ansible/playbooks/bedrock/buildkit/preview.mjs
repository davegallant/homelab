// Picture of a design as the player would see it: node preview.mjs designs/<name>.mjs out.png [yaw] [pitch]
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Grid } from "./grid.mjs";
import { render, color } from "../worldgen/render.mjs";
const [, , design, out, yaw = 25, pitch = 20] = process.argv, g = new Grid();
(await import(pathToFileURL(design))).default(g);
const { min, max } = g.bounds(), PAD = 4, base = Math.min(min.y, 0) - 1;
const SX = max.x - min.x + 1 + PAD * 2, SZ = max.z - min.z + 1 + PAD * 2, H = max.y - base + 1;
const pal = [[0, 0, 0], [95, 145, 70]], ids = new Map(), cells = new Uint16Array(SX * SZ * H);
const at = (x, y, z) => ((y - base) * SZ + (max.z + PAD - z)) * SX + (x - min.x + PAD);
for (let y = base; y < 0; y++) cells.fill(1, (y - base) * SZ * SX, (y - base + 1) * SZ * SX);
for (const c of g.cells.values()) {
  if (!ids.has(c.block)) { ids.set(c.block, c.block === "air" ? 0 : pal.length); if (c.block !== "air") pal.push(color(c.block)); }
  cells[at(c.x, c.y, c.z)] = ids.get(c.block);
}
writeFileSync(out, render(cells, [SX, H, SZ], pal, { yaw: +yaw, pitch: +pitch, tx: SX / 2, ty: H / 2, tz: SZ / 2, rad: Math.max(SX, SZ, H) * 0.75 }));
console.log(`${g.cells.size} blocks, ${SX - PAD * 2} wide, ${max.y - min.y + 1} tall, ${SZ - PAD * 2} deep`);
