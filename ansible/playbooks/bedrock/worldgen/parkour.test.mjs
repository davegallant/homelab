import test from "node:test";
import assert from "node:assert/strict";
import { build } from "./build.mjs";
import { PARKOUR } from "./rides.mjs";

const { x, z, steps, path } = PARKOUR, level = (y) => path.filter((p) => p[1] === y);
const gap = (p, q) => Math.hypot(Math.max(0, Math.abs(p[0] - q[0]) - 1), Math.max(0, Math.abs(p[2] - q[2]) - 1));
const closest = (a, b) => Math.min(...a.flatMap((p) => b.map((q) => gap(p, q))));
test("every parkour hop is short enough to make without sprinting", () => {
  for (let y = 1; y < steps; y++) assert(closest(level(y - 1), level(y)) <= 1, `step ${y}`);
  const c = build(), top = []; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (c.get(x + a, steps, z + b) === "gold_block" && !c.solid(x + a, steps + 1, z + b)) top.push([a, steps, b]);
  assert(closest(level(steps - 1), top) <= 1, "gold platform");
});
test("steps keep headroom and leave the start plate alone", () => {
  const c = build();
  for (const [a, y, b, m] of path) assert.equal(c.get(x + a, y, z + b), m);
  for (let y = 0; y < steps; y++) assert(level(y).some(([a, , b]) => [1, 2, 3].every((h) => !c.solid(x + a, y + h, z + b))), `no headroom at step ${y}`);
  assert.equal(c.get(x + 9, 0, z - 4), "heavy_weighted_pressure_plate");
});
