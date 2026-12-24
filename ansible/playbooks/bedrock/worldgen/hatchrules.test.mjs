import test from "node:test";
import assert from "node:assert/strict";
import { hatch } from "../pack/scripts/hatchrules.js";

test("the hatch", () => {
  const q = { open: false, until: 0, now: 5, occupied: false, pressed: false, inLift: false };
  assert.equal(hatch(q), "keep"); assert.equal(hatch({ ...q, pressed: true }), "open"); assert.equal(hatch({ ...q, inLift: true }), "open");
  const o = { ...q, open: true, until: 80, now: 80 };
  assert.equal(hatch(o), "close"); assert.equal(hatch({ ...o, occupied: true }), "keep"); assert.equal(hatch({ ...o, now: 79 }), "keep");
  assert.equal(hatch({ ...o, inLift: true }), "open"); // someone still on the way up: stay open longer
  assert.equal(hatch({ ...o, until: 0 }), "close"); // left open by a restart
});
