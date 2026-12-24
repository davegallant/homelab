import test from "node:test";
import assert from "node:assert/strict";
import { build } from "./build.mjs";
import { ORIGIN as O, SIZE } from "../pack/scripts/data.js";
import { PADS, flight, spot, push, off, on, path, step, WAIT } from "../pack/scripts/pads.js";
import { padCells } from "./tricks.mjs";

const castle = build(), block = ({ x, y, z }) => castle.get(SIZE - 1 - (z - O.z), y - O.y, x - O.x) ?? (y < O.y ? "ground" : "air"), feet = (q) => ({ x: q.x + 0.5, y: q.y, z: q.z + 0.5 });
const reach = (q, r) => { const o = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) o.push([a, b]); return o.map(([a, b]) => ({ x: q.x + a, y: q.y, z: q.z + b })); };
test("four pairs, each with a way back", () => {
  assert.equal(PADS.length, 8); assert.equal(new Set(PADS.map((p) => p.id)).size, 8);
  for (const p of PADS) { const back = PADS.find((q) => q.id !== p.id && q.id.split("-")[0] === p.id.split("-")[0]); assert.deepEqual(back.to, p.land); assert.deepEqual(p.to, back.land); assert.notEqual(p.goal, p.name); }
});
test("room to stand on every pad and landing, on solid ground", () => { for (const p of PADS) for (const q of [p.pad, p.land]) for (const c of reach(q, 1)) { for (const h of [0, 1, 2]) assert.equal(block({ ...c, y: c.y + h }), "air", `${p.id} ${JSON.stringify(c)}`); assert.notEqual(block({ ...c, y: c.y - 1 }), "air", p.id); } });
test("no arc touches the castle, wherever on the pad it starts", () => {
  for (const p of PADS) for (const dx of [-0.7, 0.7, 0]) for (const dz of [-0.7, 0.7, 0]) { const m = feet(p.pad), hit = path(flight({ x: m.x + dx, y: m.y, z: m.z + dz }, p)).find((q) => block(q) !== "air"); assert.equal(hit, undefined, `${p.id} hits ${hit && block(hit)}`); }
});
test("nobody lands on a pad", () => { for (const p of PADS) for (const q of PADS) assert.ok(!on(q, feet(p.to)) && Math.hypot(p.to.x - q.pad.x, p.to.z - q.pad.z) >= 4, `${p.id} lands on ${q.id}`); });
test("the pushes carry somebody along the arc, with the game's gravity and drag, and a late start", () => {
  for (const p of PADS) for (const lag of [0, 6]) { const f = flight(feet(p.pad), p), l = { ...f.a }; let v = { x: 0, y: 0, z: 0 }, worst = 0;
    for (let t = 0; t < f.ticks; t++) { if (t % 2 === 0 && t >= lag) v = push(f, t, l); for (const k of "xyz") l[k] += v[k]; v = { x: v.x * 0.91, y: (v.y - 0.08) * 0.98, z: v.z * 0.91 }; worst = Math.max(worst, off(f, t + 1, l)); assert.ok(Math.abs(v.y) < 5); }
    assert.ok(off(f, f.ticks, l) < 1.5, `${p.id}: ${off(f, f.ticks, l)}`); assert.ok(worst < (lag ? 25 : 1.5), `${p.id}: ${worst}`); }
  const f = flight(feet(PADS[0].pad), PADS[0]); assert.deepEqual(spot(f, 0), f.a); assert.ok(Math.abs(spot(f, 1e9).x - f.b.x) < 1e-9);
});
test("who is thrown", () => {
  const q = { standing: true, ground: true, flying: false, sneaking: false, armed: true, since: 0, now: WAIT };
  assert.deepEqual(step(q), { armed: false, go: true });
  assert.equal(step({ ...q, armed: false }).go, false); // still there since the last throw
  assert.equal(step({ ...q, now: WAIT - 1 }).go, false); // just landed
  for (const k of ["flying", "sneaking"]) assert.equal(step({ ...q, [k]: true }).go, false);
  assert.equal(step({ ...q, ground: false }).go, false); assert.equal(step({ ...q, ground: false }).armed, true); // jumped on: thrown as they touch it
  assert.equal(step({ ...q, standing: false, armed: false }).armed, true);
});
test("the design is only the floors", () => { const c = padCells(); assert.equal(c.size, 72); for (const k of c.keys()) { const [x, y, z] = k.split(",").map(Number); assert.ok(PADS.some((p) => p.pad.y - 1 === y && Math.abs(p.pad.x - x) <= 1 && Math.abs(p.pad.z - z) <= 1)); } });
