import test from "node:test";
import assert from "node:assert/strict";
import { LANDMARKS, boxes, bounds } from "./landmarks.mjs";
import { BOXES } from "../pack/scripts/crab.js";
import { weight } from "../pack/scripts/fuji.js";

const solid = (b) => b && !/^(air|lantern)/.test(b), list = Object.entries(LANDMARKS);
for (const [id, { cells, view }] of list) {
  test(`${id}: nothing floats`, () => {
    const all = new Set([...cells].filter(([, b]) => solid(b)).map(([k]) => k)), low = bounds(cells).min[1], seen = new Set([...all].filter((k) => +k.split(",")[1] === low)), q = [...seen];
    while (q.length) { const [x, y, z] = q.pop().split(",").map(Number); for (const n of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]].map(String)) if (all.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
    assert.equal(all.size - seen.size, 0);
  });
  test(`${id}: stays off Mount Fuji, the crab claw and the other landmarks`, () => {
    const crab = (x, z) => BOXES.some(([x1, , z1, x2, , z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);
    for (const k of cells.keys()) { const [x, , z] = k.split(",").map(Number); assert.equal(weight(x, z), 0, k); assert(!crab(x, z), k); for (const [o, l] of list) if (o !== id) assert(!l.cells.has(k), `${k} ${o}`); }
  });
  test(`${id}: boxes rebuild every block within the fill and ticking area limits`, () => {
    const got = new Map(); for (const [x1, y1, z1, x2, y2, z2, b] of boxes(cells)) { assert((x2 - x1 + 1) * (y2 - y1 + 1) * (z2 - z1 + 1) <= 32768); for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) got.set(`${x},${y},${z}`, b); }
    assert.equal(got.size, cells.size); for (const [k, b] of cells) assert.equal(got.get(k), b);
    const { min, max } = bounds(cells), ch = (i) => Math.floor(max[i] / 16) - Math.floor(min[i] / 16) + 1; assert(ch(0) * ch(2) <= 100);
  });
  test(`${id}: the viewing spot is clear`, () => { const [x, y, z] = view.map(Math.floor); for (const h of [0, 1]) assert(!solid(cells.get(`${x},${y + h},${z}`))); });
}
