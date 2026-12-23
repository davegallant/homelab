import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "./build.mjs";
import { rotate, toOps } from "./canvas.mjs";
import { trackCells } from "./rides.mjs";
import { ARCHES } from "../pack/scripts/arches.js";
import * as data from "../pack/scripts/data.js";

const canvas = build(), turned = rotate(canvas);
test("ops place every cell exactly once with the right block", () => {
  const { palette, stages } = toOps(turned), seen = new Map();
  for (const st of stages) for (const [x1, y1, z1, x2, y2, z2, b] of st)
    for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) {
      const k = turned.key(x, y, z); assert(!seen.has(k)); seen.set(k, palette[b]);
    }
  const want = [...turned.cells].filter(([, c]) => c.block !== "air" || c.y < 0);
  assert.equal(seen.size, want.length);
  for (const [k, c] of want) assert.equal(seen.get(k), c.block);
});
test("coaster is one closed loop that never crosses itself", () => {
  const t = trackCells(); assert.equal(new Set(t.map(String)).size, t.length);
  t.forEach((a, i) => { const b = t[(i + 1) % t.length]; assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]), 1); assert(Math.abs(a[1] - b[1]) <= 1); });
});
test("nothing blocks the coaster: rail, support and headroom survive", () => {
  for (const [x, y, z] of trackCells()) {
    assert.match(canvas.get(x, y, z) ?? "", /rail/, `rail at ${x},${y},${z}`);
    assert(canvas.solid(x, y - 1, z), `support at ${x},${y},${z}`);
    for (const h of [1, 2]) assert(!canvas.solid(x, y + h, z), `headroom at ${x},${y + h},${z}: ${canvas.get(x, y + h, z)}`);
  }
});
test("committed data is current", () => {
  assert.deepEqual(data.OPS, toOps(turned).stages.map((s) => s.flat()));
  assert(readFileSync(new URL("../pack/structures/pimp/launcher.mcstructure", import.meta.url)).length > 1000);
});
test("four turns bring the design back to where it started", () => {
  const back = rotate(rotate(rotate(turned)));
  assert.equal(back.cells.size, canvas.cells.size);
  for (const [k, q] of canvas.cells) assert.equal(back.cells.get(k).block, q.block);
});
test("the village arches are out of the design, and clearing them touches nothing else", () => {
  for (const { from: [x1, y1, z1], to: [x2, y2, z2] } of ARCHES) for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) assert.equal(canvas.get(x, y, z), undefined, `${x},${y},${z}`);
  assert.equal(data.PORTALS, undefined);
});
