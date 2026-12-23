import test from "node:test";
import assert from "node:assert/strict";
import { colosseum, SEATS, AISLE } from "./colosseum.mjs";
import { CENTER as C, GROUND as G, DOORS, GATES, SEAT, onSand, inColosseum } from "../pack/scripts/colosseum.js";
import { REGION } from "../pack/scripts/fuji.js";
import { ORIGIN } from "./canvas.mjs";
import { areas } from "./designs.mjs";

const { grid, names, size: [W, H, D], boxes, bounds: { min, max }, cells, view } = colosseum(), at = (x, y, z) => cells.get(`${x},${y},${z}`);
const passes = (b) => b === undefined || /^(air|lantern|light_block|.*_carpet)/.test(b), tall = (b) => /wall$|iron_bars/.test(b ?? "");
// Everywhere a person can walk, climbing one block at most and never dropping further than they can climb back
function walk([x, y, z], barred = false) {
  const seen = new Set([`${x},${y},${z}`]), q = [[x, y, z]], gate = (a, b, c) => barred && GATES.some(({ from: f, to: t }) => a >= f.x && a <= t.x && b >= f.y && b <= t.y && c === f.z), free = (a, b, c) => passes(at(a, b, c)) && !gate(a, b, c);
  while (q.length) { const [a, b, c] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const h of [b, b + 1, b - 1]) {
    const k = `${a + i},${h},${c + j}`, floor = at(a + i, h - 1, c + j); if (seen.has(k) || passes(floor) || tall(floor) || !free(a + i, h, c + j) || !free(a + i, h + 1, c + j) || (h > b && !free(a, b + 2, c)) || (h < b && !free(a + i, b + 1, c + j))) continue;
    seen.add(k); q.push([a + i, h, c + j]);
  } } return seen;
}
const street = walk(view.map(Math.floor)), reach = (u, f, v) => street.has(`${C.x + u},${G + f},${C.z + v}`), somewhere = (f, dmin, dmax) => [...street].filter((k) => { const [x, y, z] = k.split(",").map(Number), r = Math.hypot(x - C.x, z - C.z); return y === G + f && r >= dmin && r <= dmax; }).length;
test("every part can be reached on foot from the road", () => {
  assert(reach(0, 1, 0), "the sand"); assert(reach(0, -6, 0), "the hypogeum"); assert(reach(-27, 5, 9), "the front row"); assert(reach(29, 5, 2), "the emperor's box");
  for (const [f, count, what] of [[13, 1500, "first walk and lower arches"], [25, 1200, "second walk and upper arches"], [32, 1500, "the gallery"]]) assert(somewhere(f, 30, 100) > count, `${what}: ${somewhere(f, 30, 100)}`);
});
test("all seats can be reached", () => {
  let all = 0, got = 0; for (let v = -95; v <= 95; v++) for (let u = -78; u <= 78; u++) for (let f = 5; f <= 32; f++) { const k = [C.x + u, G + f, C.z + v]; if (/quartz|planks|cut_sandstone/.test(at(k[0], k[1] - 1, k[2]) ?? "") && passes(at(...k)) && passes(at(k[0], k[1] + 1, k[2])) && Math.hypot(u, v * 0.8) < 68 && Math.hypot(u, v * 0.7) > 32) { all++; if (street.has(String(k))) got++; } }
  assert(got / all > 0.97, `${got} of ${all}`);
});
test("with the gates barred nobody can walk off the sand", () => { for (const k of walk([C.x, G + 1, C.z], true)) { const [x, y, z] = k.split(",").map(Number); assert(onSand({ x: x + 0.5, y, z: z + 0.5 }) && y === G + 1, k); } });
test("mobs come out on clear sand, and the front row is safe to stand on", () => {
  assert.equal(new Set(DOORS.map((d) => `${d.x},${d.z}`)).size, 12);
  for (const p of [...DOORS, SEAT]) { const [x, y, z] = [p.x, p.y, p.z].map(Math.floor); for (const a of p === SEAT ? [0] : [-1, 0, 1]) for (const b of [0, 1]) assert(passes(at(x + a, y + b, z)), `${x + a},${y + b},${z}`); assert(!passes(at(x, y - 1, z))); assert(inColosseum(p)); }
  assert(DOORS.every(onSand)); assert(!onSand(SEAT));
});
test("aisles never climb more than a block, and passages have headroom", () => { AISLE.forEach((f, d) => { if (d) assert(f - AISLE[d - 1] <= 1 && f >= AISLE[d - 1]); }); assert.equal(AISLE.at(-1), SEATS.at(-1)); });
test("nothing floats", () => {
  const ok = (i) => grid[i] > 1 && !/^(lantern|light_block)/.test(names[grid[i]]), seen = new Uint8Array(grid.length), q = []; for (let i = 0; i < W * D * 13; i++) if (ok(i)) { seen[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(); for (const n of [i + 1, i - 1, i + W, i - W, i + W * D, i - W * D]) if (n >= 0 && n < grid.length && !seen[n] && ok(n)) { seen[n] = 1; q.push(n); } }
  let loose = 0; for (let i = 0; i < grid.length; i++) if (ok(i) && !seen[i]) loose++; assert.equal(loose, 0);
});
test("lanterns hang from or stand on something", () => { grid.forEach((b, i) => { const n = names[b]; if (/^lantern/.test(n)) assert(grid[i + (/true/.test(n) ? W * D : -W * D)] > 1, `${n} ${i}`); }); });
test("boxes rebuild every block within the fill limit, west of the castle and Fuji", () => {
  const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) { assert((x - a + 1) * (y - b + 1) * (z - c + 1) <= 32768); for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) for (let u = a; u <= x; u++) got[((q - G + 12) * D + w - C.z + 108) * W + u - C.x + 98] = id.get(m); }
  assert(Buffer.from(got).equals(Buffer.from(grid))); assert(max[0] < Math.min(ORIGIN.x, REGION.x)); assert(max[1] - min[1] < H);
});
test("loads all of its land, 100 chunks at a time", () => {
  const list = areas({ min, max }); for (const [a, b, c, d] of list) assert(((c >> 4) - (a >> 4) + 1) * ((d >> 4) - (b >> 4) + 1) <= 100);
  for (let x = min[0]; x <= max[0]; x += 5) for (let z = min[2]; z <= max[2]; z += 5) assert(list.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d));
});
