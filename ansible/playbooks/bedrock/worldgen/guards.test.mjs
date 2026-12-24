import test from "node:test";
import assert from "node:assert/strict";
import { COUNT, SPEED, place } from "../pack/scripts/guards.js";
import { palace } from "./palace.mjs";
test("the guards march smoothly, on clear paving, without walking through each other", () => {
  const { cells } = palace(), at = (x, f, z) => cells.get(`${Math.floor(x)},${70 + f},${Math.floor(z)}`), soft = (b) => !b || b === "air"; let last, moved = 0;
  for (let t = 0; t < 6000; t++) { const now = Array.from({ length: COUNT }, (_, i) => place(i, t));
    now.forEach((p, i) => { assert(!soft(at(p.x, 0, p.z)) && soft(at(p.x, 1, p.z)) && soft(at(p.x, 2, p.z)), `guard ${i} at ${p.x},${p.z}, tick ${t}`); if (last) { const d = Math.hypot(p.x - last[i].x, p.z - last[i].z); assert(d < SPEED * 3 , `guard ${i} jumps ${d} at ${t}`); if (d > 0.01) moved++; }
      for (let j = 0; j < i; j++) assert(Math.hypot(p.x - now[j].x, p.z - now[j].z) > 0.7, `${i} and ${j} at ${t}`); }); last = now; }
  assert(moved > 6000 * COUNT * 0.5);
});
