import test from "node:test";
import assert from "node:assert/strict";
import { greatwall, SITE } from "./greatwall.mjs";
import { HATCHES } from "../pack/scripts/subway.js";
const { grid, names, size: [W, H, D], from: [FX, FY, FZ], boxes, get, bounds, view, towers, pts, ground } = greatwall();
const open = (b) => /^(air|lantern)/.test(b), solid = (b) => b && !open(b) && !/fence|wall$|campfire/.test(b), step = (b) => /stairs/.test(b);
// On foot without a jump, half a block at a time
const seen = new Set(), queue = [view.map(Math.floor)]; if (view[1] % 1) queue[0][1] += 0.5; seen.add(queue[0].join());
while (queue.length) { const [x, f, z] = queue.pop(), y = Math.floor(f); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = y - 2; q <= y + 2; q++) { const u = x + i, w = z + j, b = get(u, q - 1, w); if (!solid(b) || !open(get(u, q, w)) || !open(get(u, q + 1, w))) continue; const top = /slab/.test(b) ? q - 0.5 : q, up = top - f; if (up < -1 || up > (step(b) ? 1 : 0.5)) continue; const k = [u, top, w].join(); if (!seen.has(k)) { seen.add(k); queue.push([u, top, w]); } } }
const near = (x, f, z, d = 1) => { for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) for (const q of [0, 0.5, -0.5]) if (seen.has([x + i, f + q, z + j].join())) return true; return false; };
test("from the meadow in the west along the whole wall without a jump", () => { for (const p of pts) if (p.x > SITE.x1 + 1 && p.x < towers.at(-1).x) assert(near(Math.floor(p.x), p.h + 1, Math.floor(p.z)), `${p.x} ${p.h} ${p.z}`); const p = pts[0]; assert(p.h - ground(Math.floor(p.x), Math.floor(p.z)) <= 0.5, "the ramp starts on the ground"); });
test("into every guardroom and up to every roof", () => { towers.forEach(({ x, y, z }, n) => { assert(near(x, y + 1, z), `room ${n}`); assert(near(x + 4, y + 7, z + 4), `roof ${n}`); if (n % 2) assert(near(x, y + 7, z - 1), `guardhouse ${n}`); }); });
test("too high for whoever comes from the north", () => { for (const p of pts) if (p.x > towers[0].x + 8 && p.x < towers.at(-1).x - 8) assert(p.h - ground(Math.floor(p.x), Math.floor(p.z)) >= 5, `${p.x}`); });
test("nothing floats", () => {
  const hit = new Uint8Array(grid.length), q = [], ok = (i) => grid[i] > 1; for (let i = 0; i < grid.length; i++) if (ok(i) && !grid[i - W * D]) { hit[i] = 1; q.push(i); } // on untouched ground
  while (q.length) { const i = q.pop(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const n = i + a + b * W + c * W * D; if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } } }
  const loose = []; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) loose.push(`${names[grid[i]]} ${FX + (i % W)} ${Math.floor(i / W / D) + FY} ${FZ + (Math.floor(i / W) % D)}`); assert.deepEqual([loose.length, loose.slice(0, 8)], [0, []]);
});
test("lanterns and slabs have something to hold them", () => { const bad = []; grid.forEach((b, i) => { if (b < 2) return; const n = names[b], x = FX + (i % W), y = Math.floor(i / W / D) + FY, z = FZ + (Math.floor(i / W) % D); if (/hanging=true/.test(n) && !solid(get(x, y + 1, z))) bad.push(`${n} ${x} ${y} ${z}`); if (/hanging=false|slab|campfire/.test(n) && !solid(get(x, y - 1, z))) bad.push(`${n} ${x} ${y} ${z}`); }); assert.deepEqual(bad.slice(0, 8), []); });
test("the way to the station is hidden in the fourth tower's floor", () => { const { lift, drop, floor, button } = HATCHES.greatwall; assert.equal(lift.y, towers[3].y); for (const q of [lift, drop]) { assert.equal(get(q.x, q.y, q.z), floor); assert(near(q.x, q.y + 1, q.z, 0)); } assert.equal(get(button.x, button.y, button.z), "air"); });
test("the viewing spot is on the wall", () => { const [x, y, z] = view.map(Math.floor); for (const q of [0, 1]) assert.equal(get(x, y + q + (view[1] % 1 ? 1 : 0), z), "air"); assert(solid(get(x, y - (view[1] % 1 ? 0 : 1), z))); });
test("fits the site", () => { assert(bounds.min[0] >= SITE.x1 && bounds.max[2] <= SITE.z2 && boxes.length < 20000); });
test("boxes rebuild every block", () => { const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) got.fill(id.get(m), ((q - FY) * D + w - FZ) * W + a - FX, ((q - FY) * D + w - FZ) * W + x - FX + 1); assert(Buffer.from(got).equals(Buffer.from(grid))); });
