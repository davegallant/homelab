import test from "node:test";
import assert from "node:assert/strict";
import * as F from "../pack/scripts/fuji.js";

const solid = (b) => b !== undefined && !/^(air|lantern|ladder|campfire)/.test(b);
// Heights a player can stand on in a column, structures included
function stand(x, z) {
  const c = F.column(x, z), out = [], s = (y) => F.STRUCTURES.get(`${x},${y},${z}`);
  const base = c.deck ? c.deck + 1 : c.y + 1 + (c.slab ? 0.5 : 0);
  const is = (y) => { const b = s(y); return b !== undefined ? solid(b) : y <= c.y || (c.slab && y === c.y + 1) || (c.deck && y <= Math.ceil(c.deck) && y >= Math.floor(c.deck)); };
  for (let y = c.y - 2; y < c.y + 9; y++) if (is(y) && !is(y + 1) && !is(y + 2) && !(c.water >= y + 1)) out.push(s(y) === undefined && Math.floor(base) - 1 <= y && y <= base ? base : y + 1);
  return out;
}
test("the whole trail can be walked without jumping", () => {
  const [x0, z0] = F.TRAIL[1].map(Math.round), start = [x0, z0, stand(x0, z0)[0]], seen = new Set([start.join()]), q = [start];
  let far = 0;
  while (q.length) {
    const [x, z, h] = q.pop(), t = F.trailMap.get(F.key(x, z)); far = Math.max(far, t.i);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = F.trailMap.get(F.key(x + a, z + b)); if (!n || n.d > 2.1) continue;
      for (const g of stand(x + a, z + b)) { const k = [x + a, z + b, g].join(); if (g - h <= 0.5 && h - g <= 1 && !seen.has(k)) { seen.add(k); q.push([x + a, z + b, g]); } }
    }
  }
  assert(far >= F.TRAIL.length - 2, `stuck at point ${far} of ${F.TRAIL.length}: ${F.TRAIL[far]}`);
});
test("trail length, summit and region are as designed", () => {
  assert(F.TRAIL.length >= 1300 && F.TRAIL.length <= 1700, `${F.TRAIL.length}`);
  for (const k of F.STRUCTURES.keys()) { const [x, y, z] = k.split(",").map(Number); assert(y >= 40 && y < 300); assert(z >= F.REGION.z && z < -156 && x >= F.REGION.x && x < F.REGION.x + F.REGION.w, k); }
});
test("trees stay off the trail, water and structures", () => {
  for (const t of F.TREES) for (const [x, y, z] of F.treeCells(t)) { assert(!F.STRUCTURES.has(`${x},${y},${z}`), `${x},${y},${z}`); const p = F.trailMap.get(F.key(x, z)); assert(!(p && p.d <= 2.1), `trail ${x},${y},${z}`); }
});
test("water never sits above its neighbours", () => {
  let bad = 0; for (let z = -330; z < -190; z++) for (let x = -130; x < -10; x++) { const c = F.column(x, z); if (c.water === undefined) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = F.column(x + a, z + b); if (Math.max(n.y, n.water ?? 0) < c.water && n.water === undefined) bad++; } }
  assert.equal(bad, 0);
});
test("animals start in the right place", () => { for (const [type, x, y, z] of F.ANIMALS) { const c = F.column(x, z); if (type === "salmon") assert(y <= c.water && y > c.y, type); else if (type !== "cat") assert(y > c.y && y > (c.water ?? 0), `${type} ${x},${y},${z} ground ${c.y}`); } });
