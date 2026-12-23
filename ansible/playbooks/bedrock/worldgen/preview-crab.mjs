// node preview-crab.mjs out.png <yaw> <pitch> [x y z radius] in world coordinates
import { writeFileSync } from "node:fs";
import { AREA as A, BOXES, CELLS, CLAW } from "../pack/scripts/crab.js";
import { render, color } from "./render.mjs";
const X0 = A.x - 6, Z0 = A.z - 6, W = A.x2 - A.x + 13, D = A.z2 - A.z + 13, Y0 = 50, H = 85, g = new Uint8Array(W * D * H), pal = [[0, 0, 0]], ids = new Map();
const OWN = { orange_concrete: [224, 97, 0], smooth_sandstone: [224, 214, 170], gravel: [130, 126, 124], sea_lantern: [200, 225, 220] };
const id = (b) => { if (b === "air") return 0; if (!ids.has(b)) { ids.set(b, pal.length); pal.push(OWN[b] ?? color(b)); } return ids.get(b); };
const put = (x, y, z, b) => { if (y >= Y0 && y < Y0 + H) g[((y - Y0) * D + z - Z0) * W + x - X0] = id(b); };
for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let y = Y0; y < 63; y++) put(X0 + x, y, Z0 + z, X0 + x < -119 ? "water" : "sand");
for (const [x1, y1, z1, x2, y2, z2, b] of BOXES) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) put(x, y, z, b);
for (const [k, b] of CELLS) put(...k.split(",").map(Number), b);
const [, , out, yaw = 270, pitch = 8, tx = CLAW.x, ty = CLAW.y + 26, tz = CLAW.z, rad = 42] = process.argv.map((v, i) => (i > 2 ? +v : v));
writeFileSync(out, render(g, [W, H, D], pal, { yaw, pitch, tx: tx - X0, ty: ty - Y0, tz: tz - Z0, rad }));
