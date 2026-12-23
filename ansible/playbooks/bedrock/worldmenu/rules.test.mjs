import test from "node:test";
import assert from "node:assert/strict";
import { frame, frameBlock, inside, Doorman, placeName, others } from "./pack/scripts/rules.js";

const PORTALS = [{ x: 10, y: 70, z: 16, axis: "x" }, { x: 14, y: 70, z: 20, axis: "z" }];
test("a portal is 14 blocks around a doorway of 6, level with the ground", () => {
  for (const p of PORTALS) {
    const { edge, hole } = frame(p), flat = p.axis === "x" ? "z" : "x";
    assert.equal(hole.length, 6); assert.equal(edge.length, 14); assert([...edge, ...hole].every((c) => c[flat] === p[flat]));
    assert.equal(new Set([...edge, ...hole].map((c) => `${c.x},${c.y},${c.z}`)).size, 20);
    assert.deepEqual([Math.min(...edge.map((c) => c.y)), Math.min(...hole.map((c) => c.y))], [69, 70]);
  }
});
test("standing in the hole counts, beside the frame does not", () => {
  const p = PORTALS[0], h = frame(p).hole[0];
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
  for (const p of PORTALS) { const b = frame(p).edge.map((c) => frameBlock(p, c, "pink"));
    assert.equal(b.filter((t) => t === "minecraft:sea_lantern").length, 4); assert.equal(b.filter((t) => t === "minecraft:pink_concrete").length, 10); }
});
