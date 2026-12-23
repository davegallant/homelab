// node preview-landmark.mjs <landmark> out.png <yaw> <pitch>
import { writeFileSync } from "node:fs";
import { LANDMARKS, bounds } from "./landmarks.mjs";
import { render, color } from "./render.mjs";
const [, , name, out, yaw = 270, pitch = 12] = process.argv, { cells } = LANDMARKS[name], { min, max } = bounds(cells), PAD = 8;
const Y0 = 56, W = max[0] - min[0] + 1 + 2 * PAD, D = max[2] - min[2] + 1 + 2 * PAD, H = max[1] - Y0 + 3, g = new Uint8Array(W * D * H), pal = [[0, 0, 0]], ids = new Map();
const OWN = { yellow_concrete: [240, 175, 21], black_concrete: [12, 14, 18], light_gray_concrete: [160, 160, 152], sea_lantern: [200, 225, 220], red_concrete: [175, 42, 36] };
const put = (x, y, z, b) => { if (y < Y0) return; if (!ids.has(b)) { ids.set(b, pal.length); pal.push(OWN[b] ?? color(b)); } g[((y - Y0) * D + z - min[2] + PAD) * W + x - min[0] + PAD] = b === "air" ? 0 : ids.get(b); };
for (let z = -PAD; z < D - PAD; z++) for (let x = -PAD; x < W - PAD; x++) for (let y = Y0; y <= 62; y++) put(x + min[0], y, z + min[2], "water");
for (const [k, b] of cells) put(...k.split(",").map(Number), b);
writeFileSync(out, render(g, [W, H, D], pal, { yaw: +yaw, pitch: +pitch, tx: W / 2, ty: (H + 6) / 2, tz: D / 2, rad: Math.max(W, D, H * 1.3) * 0.62 }));
