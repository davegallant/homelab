import test from "node:test";
import assert from "node:assert/strict";
import { portalAhead, frame, frameBlock, inside, Doorman, placeName, others } from "./pack/scripts/rules.js";

const DIRS = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const stand = ([dx, dz]) => portalAhead({ x: 10.5, y: 70, z: 20.5 }, { x: dx, y: 0, z: dz });

for (const [name, [dx, dz]] of Object.entries(DIRS)) test(`facing ${name}: the portal stands ahead, across the way`, () => {
  const p = stand([dx, dz]), { edge, hole } = frame(p);
  assert.equal(hole.length, 6); assert.equal(edge.length, 14);
  for (const c of [...edge, ...hole]) assert.equal((c.x - 10) * dx + (c.z - 20) * dz, 4);
  assert.equal(new Set([...edge, ...hole].map((c) => `${c.x},${c.y},${c.z}`)).size, 20);
  assert.deepEqual([Math.min(...edge.map((c) => c.y)), Math.min(...hole.map((c) => c.y))], [69, 70], "level with the ground, so nobody has to jump");
});
test("standing in the hole counts, beside the frame does not", () => {
  const p = stand(DIRS.north), h = frame(p).hole[0];
  assert(inside(p, { x: h.x + 0.5, y: h.y, z: h.z + 0.5 }));
  assert(!inside(p, { x: h.x + 0.5, y: h.y, z: h.z + 2.5 })); assert(!inside(p, { x: h.x + 0.5, y: h.y + 6, z: h.z + 0.5 }));
});
test("arriving inside a portal does not send you straight back", () => {
  const d = new Doorman();
  assert.equal(d.enters("a", true), false); assert.equal(d.enters("a", true), false);
  assert.equal(d.enters("a", false), false); assert.equal(d.enters("a", true), true);
  assert.equal(d.enters("a", true), false, "only once per visit");
  d.forget("a"); assert.equal(d.enters("a", true), false);
});
test("place names are trimmed, plain and short", () => {
  assert.equal(placeName("  My   base "), "My base"); assert.equal(placeName("§4red§r"), "red");
  assert.equal(placeName("   "), undefined); assert.equal(placeName(undefined), undefined); assert.equal(placeName("x".repeat(50)).length, 24);
});
test("a world never offers a trip to itself", () => assert.deepEqual(others([{ id: "a" }, { id: "b" }], "a"), [{ id: "b" }]));
test("the frame has lit corners and the other world's colour", () => {
  for (const d of Object.values(DIRS)) { const p = stand(d), b = frame(p).edge.map((c) => frameBlock(p, c, "pink"));
    assert.equal(b.filter((t) => t === "minecraft:sea_lantern").length, 4); assert.equal(b.filter((t) => t === "minecraft:pink_concrete").length, 10); }
});
