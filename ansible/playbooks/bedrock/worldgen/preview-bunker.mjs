// node preview-bunker.mjs out.png <yaw> <pitch>   The bunker and its two platforms with the ceilings off
import { writeFileSync } from "node:fs";
import { everything } from "./bunker.mjs";
import { render, color } from "./render.mjs";
const [, , out, yaw = 0, pitch = 60] = process.argv, X = -110, Z = -127, Y0 = 9, W = 80, D = 58, H = 8, g = new Uint8Array(W * D * H), pal = [[0, 0, 0]], ids = new Map();
for (const [k, b] of everything()) { const [x, y, z] = k.split(",").map(Number), u = x - X, v = z - Z, h = y - Y0; if (b === "air" || u < 0 || v < 0 || u >= W || v >= D || h < 0 || h >= H) continue; if (!ids.has(b)) { ids.set(b, pal.length); pal.push(color(b)); } g[(h * D + v) * W + u] = ids.get(b); }
writeFileSync(out, render(g, [W, H, D], pal, { yaw: +yaw, pitch: +pitch, tx: W / 2, ty: H / 2, tz: D / 2, rad: 42 }));
