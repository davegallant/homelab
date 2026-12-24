import test from "node:test";
import assert from "node:assert/strict";
import { REACH, TIRED, toss, choose, sits, run, next } from "../pack/scripts/fetch.js";

const dog = (o) => ({ id: "a", owner: undefined, tamed: true, sitting: false, busy: false, leashed: false, far: 5, ...o });
test("your own dog runs, never somebody else's", () => {
  assert.equal(choose([dog({ id: "a", far: 2 }), dog({ id: "b", owner: "me", far: 9 }), dog({ id: "c", owner: "you", far: 1 })], "me").id, "b");
  assert.equal(choose([dog({ id: "a", far: 7 }), dog({ id: "b", far: 3 })], "me").id, "b");
  for (const no of [{ owner: "you" }, { tamed: false }, { sitting: true }, { busy: true }, { leashed: true }, { far: REACH + 1 }]) assert.equal(choose([dog(no)], "me"), undefined, JSON.stringify(no));
});
test("a dog sits after its owner's touch, until the next one or until it walks", () => {
  assert.equal(sits(false, { touch: true, item: "minecraft:stick", moved: 0 }), true); assert.equal(sits(true, { touch: true, moved: 0 }), false);
  for (const item of ["minecraft:beef", "minecraft:red_dye", "minecraft:lead"]) assert.equal(sits(false, { touch: true, item, moved: 0 }), false, item);
  assert.equal(sits(true, { moved: 1 }), false); assert.equal(sits(true, { moved: 0 }), true); assert.equal(sits(false, { moved: 0 }), false);
});
test("the stick lands in front of the thrower, near enough for a dog to stay", () => {
  for (const pitch of [-90, -60, -20, 0, 20, 60, 90]) { const a = (pitch * Math.PI) / 180, v = toss({ x: Math.cos(a), y: -Math.sin(a), z: 0 }), l = { x: 0, y: 1.6 }; assert.ok(v.x > 0.2 && Math.abs(v.y) < 0.5); let n = 0;
    for (; l.y > 0 && n < 200; n++) { l.x += v.x; l.y += v.y; v.x *= 0.98; v.y = (v.y - 0.04) * 0.98; } assert.ok(l.x > 3 && l.x < 12, `pitch ${pitch}: ${l.x}`); }
});
test("the dog runs to the target and slows down there", () => {
  const l = { x: 0, y: 0, z: 0 }, v = { x: 0, z: 0 }, to = { x: 6, y: 0, z: -8 }; let n = 0;
  for (; n < 200 && Math.hypot(to.x - l.x, to.z - l.z) > 1; n++) { const r = run(l, v, to, { ground: true, still: 0 }); assert.equal(r.push.y, 0); v.x += r.push.x; v.z += r.push.z; l.x += v.x; l.z += v.z; v.x *= 0.546; v.z *= 0.546; }
  assert.ok(n < 60, n); const r = run({ x: 0, y: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, y: 0, z: 5 }, { ground: true, still: 5 }); assert.ok(r.push.y > 0.4 && r.yaw === 0 && r.dir.z === 1);
});
test("every game ends", () => {
  const q = { leg: "out", far: 9, stick: true, owner: true, dog: true, ticks: 20, stuck: false };
  assert.equal(next(q), "run"); assert.equal(next({ ...q, far: 1 }), "pick"); assert.equal(next({ ...q, far: 1, ticks: 3 }), "run"); // it watches the stick fly, also when it stands at the hand that throws
  assert.equal(next({ ...q, leg: "back", far: 2 }), "home"); assert.equal(next({ ...q, stick: false }), "lost");
  for (const o of [{ stuck: true }, { ticks: TIRED.out + 1 }, { owner: false }, { dog: false }, { leg: "back", ticks: TIRED.back + 1 }]) assert.equal(next({ ...q, ...o }), "tired", JSON.stringify(o));
});
