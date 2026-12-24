import test from "node:test";
import assert from "node:assert/strict";
import { pyramid, climb, half, COURSES, ROOMS } from "./pyramid.mjs";
import { GROUND as G, ORIGIN as O, inPyramid } from "../pack/scripts/pyramid.js";

const { grid, names, size: [W, H, D], from: [FX, FY, FZ], boxes, get, bounds, view } = pyramid(), LOW = FY - G, X0 = FX - O.x, Z0 = FZ - O.z;
const place = (i) => [names[grid[i]], X0 + (i % W), Math.floor(i / W / D) + LOW, Z0 + (Math.floor(i / W) % D)].join(" ");
const open = (b) => /^(air|lantern)/.test(b), low = (b) => /slab/.test(b), step = (b) => /stairs/.test(b);
// Walk on foot, without jumping: up or down half a block at a time. A stair counts as half a block when stepped onto.
const feet = (x, z, near) => { const out = []; for (let f = Math.floor(near) - 2; f <= near + 1.5; f++) { const b = get(x, f - 1, z); if (!b || open(b) || /wall|bars/.test(b)) continue; const top = low(b) || step(b) ? f - 0.5 : f; if ([0, 1].every((k) => open(get(x, f + k, z)))) out.push(top); } return out; };
const start = [11, 1, -140], seen = new Map([[start.join(), start]]), queue = [start];
while (queue.length) { const [x, f, z] = queue.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const h of feet(x + i, z + j, f)) { const up = h - f, k = [x + i, h, z + j].join(); if (seen.has(k) || up < -1 || up > (step(get(x + i, Math.ceil(h) - 1, z + j)) ? 1 : 0.5)) continue; seen.set(k, [x + i, h, z + j]); queue.push([x + i, h, z + j]); } }

test("every chamber and the summit can be reached on foot, without jumping", () => {
  for (const [name, [x1, x2, f, z1, z2]] of Object.entries(ROOMS)) { let n = 0; for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) if (seen.has([x, f, z].join())) n++; assert(n > 25, `${name}: ${n}`); }
  assert(seen.has([3, COURSES + 1, 3].join()), `highest ${Math.max(...[...seen.values()].map((q) => q[1]))}`);
});
test("the way up turns the corners and ends at the top", () => { const { steps, corners } = climb(); assert.equal(steps.length, COURSES); assert.equal(corners.length, 2); for (const [[x, z], , k] of steps) assert.equal(Math.max(Math.abs(x), Math.abs(z)), half(k)); });
test("nothing floats", () => {
  const hit = new Uint8Array(grid.length), q = [], ok = (i) => grid[i] > 1 && !names[grid[i]].startsWith("lantern"), top = (-LOW + 1) * W * D;
  for (let i = 0; i < grid.length; i++) if (ok(i) && (i < top || (grid[i - W * D] === 0))) { hit[i] = 1; q.push(i); } // the land rests on natural ground
  while (q.length) { const i = q.pop(); for (const n of [i + 1, i - 1, i + W, i - W, i + W * D, i - W * D]) if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } }
  const loose = []; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) loose.push(place(i)); assert.deepEqual([loose.length, loose.slice(0, 12)], [0, []]);
});
test("sand rests on stone, and lanterns, slabs and stairs have something to hold them", () => {
  const bad = []; grid.forEach((b, i) => { if (b < 2) return; const n = names[b], under = names[grid[i - W * D]] ?? ""; if (n === "sand" && under !== "sandstone") bad.push(place(i)); if (n === "lantern|hanging=true" ? !names[grid[i + W * D]] || open(names[grid[i + W * D]]) || low(names[grid[i + W * D]]) : /^(lantern|sandstone_slab|sandstone_stairs)/.test(n) && (open(under) || !under)) bad.push(`${place(i)} on ${under}`); });
  assert.deepEqual([bad.length, bad.slice(0, 12)], [0, []]);
});
test("the passages below ground are walled off from natural caves", () => { for (const [x, f, z] of seen.values()) if (f < 0 && Math.abs(x) < 30 && Math.abs(z) < 100) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.notEqual(get(x + i, Math.ceil(f), z + j), "", `${x} ${f} ${z}`); });
test("boxes rebuild every block within the fill limit", () => { const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) { assert((x - a + 1) * (y - b + 1) * (z - c + 1) <= 32768); for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) got.fill(id.get(m), ((q - FY) * D + w - FZ) * W + a - FX, ((q - FY) * D + w - FZ) * W + x - FX + 1); } assert(Buffer.from(got).equals(Buffer.from(grid))); });
test("stays in the desert, off the natural temple and ruined portal next to it", () => { assert(bounds.max[0] < -3000 && bounds.max[1] < 320); for (let x = -3250; x <= -3226; x++) for (let z = 2734; z <= 2760; z++) for (let f = -5; f < 20; f++) assert.equal(get(x - O.x, f, z - O.z) || "", "", `${x} ${z}`); for (let x = -3149; x <= -3130; x++) for (let z = 2742; z <= 2754; z++) assert.equal(get(x - O.x, 3, z - O.z) || "", "", `${x} ${z}`); assert(inPyramid({ x: view[0], y: view[1], z: view[2] })); });
