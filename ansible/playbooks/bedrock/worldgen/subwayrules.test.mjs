import test from "node:test";
import assert from "node:assert/strict";
import { press, idle, hatch, stalled, sortRiders } from "../pack/scripts/subwayrules.js";

test("the platform button", () => {
  assert.equal(press({ carts: [], now: 100, last: 0 }), "spawn");
  assert.equal(press({ carts: [{ ridden: false }], now: 100, last: 0 }), "wait");
  assert.equal(press({ carts: [{ ridden: true }], now: 100, last: 0 }), "launch");
  assert.equal(press({ carts: [], now: 100, last: 95 }), "wait"); // second press within 20 ticks
  assert.equal(press({ carts: [{ ridden: false }, { ridden: true }], now: 100, last: 0 }), "launch");
  assert.equal(press({ carts: [], now: 100, last: undefined }), "spawn");
});
test("empty carts go after ten seconds", () => {
  assert.equal(idle({ ridden: false, emptySince: 0, now: 199 }), false);
  assert.equal(idle({ ridden: false, emptySince: 0, now: 200 }), true);
  assert.equal(idle({ ridden: true, emptySince: 0, now: 900 }), false);
});
test("the hatch", () => {
  const q = { open: false, until: 0, now: 5, occupied: false, pressed: false, inLift: false };
  assert.equal(hatch(q), "keep"); assert.equal(hatch({ ...q, pressed: true }), "open"); assert.equal(hatch({ ...q, inLift: true }), "open");
  const o = { ...q, open: true, until: 80, now: 80 };
  assert.equal(hatch(o), "close"); assert.equal(hatch({ ...o, occupied: true }), "keep"); assert.equal(hatch({ ...o, now: 79 }), "keep");
  assert.equal(hatch({ ...o, inLift: true }), "open"); // someone still on the way up: stay open longer
  assert.equal(hatch({ ...o, until: 0 }), "close"); // left open by a restart
});
test("a rider who stalls between stations is sent on after three seconds", () => {
  assert.equal(stalled({ still: 59, atStop: false }), false); assert.equal(stalled({ still: 60, atStop: false }), true); assert.equal(stalled({ still: 900, atStop: true }), false);
});
test("only people count as riders; animals are put out", () => {
  const kid = { typeId: "minecraft:player" }, wolf = { typeId: "minecraft:wolf" };
  assert.deepEqual(sortRiders([kid, wolf]), { people: [kid], others: [wolf] }); assert.deepEqual(sortRiders([undefined, wolf]), { people: [], others: [wolf] });
});
