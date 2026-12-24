import test from "node:test";
import assert from "node:assert/strict";
import { PLAN, PATHS, path, kept } from "./paths.mjs";
import { ground } from "./roads.mjs";
import { SPOTS } from "../pack/scripts/spots.js";
const soft = (b) => b === undefined || /^(air|lantern)/.test(b), tall = (b) => /fence|_wall$/.test(b);
for (const n of Object.keys(PLAN)) test(`path ${n}: no gap, no wall and no step that needs a jump`, () => {
  const { cells, pts, h } = path(n), bad = []; let last;
  pts.forEach(([x, z], i) => {
    const a = Math.round(x), b = Math.round(z), g = ground(a, b); assert(g, `no survey at ${a} ${b}`); if (kept(g.built)) { last = undefined; return; } const at = (y) => cells.get(`${a},${y},${b}`) ?? (y <= g.y ? "ground" : undefined), y = Math.floor(h[i]);
    const top = [y + 1, y, y - 1].find((q) => !soft(at(q))); if (top === undefined || tall(at(top)) || !soft(at(top + 1)) || !soft(at(top + 2))) return bad.push(`${a} ${y} ${b}: ${at(top)} ${at(top + 1)} ${at(top + 2)}`);
    const feet = /_slab/.test(at(top)) ? top + 0.5 : top + 1; if (last !== undefined && Math.abs(feet - last) > 1) bad.push(`step ${last} -> ${feet} at ${a} ${b}`); last = feet;
  }); assert.deepEqual(bad.slice(0, 5), []);
});
test("every landmark in this part of the world lies on a path, a road or the shore", () => {
  const all = Object.keys(PLAN).flatMap((n) => path(n).pts), far = ({ at }) => Math.min(...all.map(([x, z]) => Math.hypot(x - at.x, z - at.z)));
  for (const id of ["pisa", "tajmahal", "himeji", "bigben", "eiffel", "northpole", "machupicchu", "liberty", "kruger", "lodge"]) assert(far(SPOTS[id]) < 30, `${id}: ${far(SPOTS[id])}`); assert(far(SPOTS.niagara) < 120, "at Table Rock, across the bridge from the promenade");
});
test("each path loads ten areas at most, and nobody drowns under a fill", () => { for (const [n, f] of Object.entries(PATHS)) { const { areas, boxes } = f(); assert(areas.length <= 8, n); for (const [x1, y1, z1, x2, y2, z2] of areas.length ? boxes : []) assert(x1 <= x2 && y1 <= y2 && z1 <= z2 && areas.some(([a, b, c, d]) => x1 >= a && x1 <= c && z1 >= b && z1 <= d), n); } });
