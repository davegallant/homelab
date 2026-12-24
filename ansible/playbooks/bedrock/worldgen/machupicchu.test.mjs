import test from "node:test";
import assert from "node:assert/strict";
import { machupicchu, SITE, PEAK, SUNDIAL, HUT, DOORS, WEST, PLAZA, EAST } from "./machupicchu.mjs";
import { HATCHES } from "../pack/scripts/subway.js";
const { grid, names, size: [W, H, D], from: [FX, FY, FZ], boxes, get, bounds, view, feet } = machupicchu();
const open = (b) => /^(air|lantern|short_grass|poppy|dandelion|allium)/.test(b), solid = (b) => b && !open(b) && !/water|wall$|leaves/.test(b);
// On foot, up half a block at a time or a whole one with a jump, and down three
const reach = (jump) => { const start = [Math.floor(view[0]), view[1], Math.floor(view[2])], seen = new Set([start.join()]), queue = [start];
  while (queue.length) { const [x, f, z] = queue.pop(), y = Math.floor(f); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = y - 3; q <= y + 2; q++) { const u = x + i, w = z + j, b = get(u, q - 1, w); if (!solid(b) || !(open(get(u, q, w)) || (/slab/.test(get(u, q, w)) && 0)) || !open(get(u, q + 1, w))) continue; const top = /slab/.test(b) ? q - 0.5 : q, up = top - f; if (up > jump || up < -3) continue; const n = [u, top, w], k = n.join(); if (!seen.has(k)) { seen.add(k); queue.push(n); } } }
  return seen; };
const easy = reach(0.5), near = (set, x, y, z, d = 2) => { for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) for (let q = -4; q <= 4; q++) if (set.has([x + i, y + q / 2, z + j].join())) return true; return false; };
test("without a jump from the guardhouse to the city, its temples and the top of Huayna Picchu", () => {
  for (const [what, x, y, z, d] of [["the storehouse", HUT.x, HUT.y + 1, HUT.z], ["the royal palace", 537, WEST + 1, -750], ["the sacred plaza", 545, WEST + 1, -787], ["the sundial", SUNDIAL.x, SUNDIAL.top + 1, SUNDIAL.z + 3], ["the temple of the sun", 551, WEST + 1, -751], ["the main plaza", 575, PLAZA + 1, -780], ["the east side", 606, EAST + 1, -770, 3], ["the sacred rock", 578, PLAZA + 1, -846], ["the summit", PEAK.x, PEAK.top + 1, PEAK.z]]) assert(near(easy, x, y, z, d ?? 2), what);
});
test("every house can be entered", () => { const all = reach(1); for (const [x, z] of DOORS) assert([0, 1, -1].some((q) => all.has([x, WEST + q, z].join())) || Array.from({ length: 40 }, (_, q) => q + 115).some((y) => all.has([x, y, z].join())), `door ${x} ${z}`); });
test("nothing floats", () => {
  const hit = new Uint8Array(grid.length), q = [], ok = (i) => grid[i] > 1; for (let i = 0; i < grid.length; i++) if (ok(i) && grid[i - W * D] === 0) { hit[i] = 1; q.push(i); } // on untouched ground
  while (q.length) { const i = q.pop(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const n = i + a + b * W + c * W * D; if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } } }
  const loose = []; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) loose.push(`${names[grid[i]]} ${FX + (i % W)} ${Math.floor(i / W / D) + FY} ${FZ + (Math.floor(i / W) % D)}`); assert.deepEqual([loose.length, loose.slice(0, 8)], [0, []]);
});
test("lanterns, flowers and slabs stand on something, and water stays in its basins", () => { const bad = []; grid.forEach((b, i) => { if (b < 2) return; const n = names[b], x = FX + (i % W), y = Math.floor(i / W / D) + FY, z = FZ + (Math.floor(i / W) % D), under = get(x, y - 1, z);
  if (/^(lantern|.*slab|short_grass|poppy|dandelion|allium|cobblestone_wall)/.test(n) && !solid(under) && !/wall$/.test(under)) bad.push(`${n} ${x} ${y} ${z}`); if (/^(short_grass|poppy|dandelion|allium)/.test(n) && under !== "grass_block") bad.push(`${n} on ${under}`); if (n === "water") for (const [i2, q, j] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (!solid(get(x + i2, y + q, z + j))) bad.push(`water ${x} ${y} ${z}`); }); assert.deepEqual(bad.slice(0, 8), []); });
test("the way to the station is hidden in the storehouse floor", () => { const { lift, drop, floor, button } = HATCHES.machupicchu; for (const q of [lift, drop]) { assert.equal(get(q.x, q.y, q.z), floor); for (const h of [1, 2]) assert.equal(get(q.x, q.y + h, q.z), "air"); } assert.equal(get(button.x, button.y, button.z), "air"); assert(solid(get(button.x, button.y - 1, button.z))); assert(near(easy, lift.x, lift.y + 1, lift.z, 0)); });
test("the viewing spot looks out over the city", () => { const [x, y, z] = view.map(Math.floor); for (const q of [0, 1]) assert.equal(get(x, y + q, z), "air"); assert(solid(get(x, y - 1, z))); assert(feet(x, z) === y); });
test("fits the site and the server", () => { assert(bounds.min[0] >= SITE.x1 && bounds.max[0] <= SITE.x2 && bounds.max[1] < 300 && boxes.length < 32000, boxes.length); });
test("boxes rebuild every block", () => { const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) got.fill(id.get(m), ((q - FY) * D + w - FZ) * W + a - FX, ((q - FY) * D + w - FZ) * W + x - FX + 1); assert(Buffer.from(got).equals(Buffer.from(grid))); });
