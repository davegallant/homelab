import test from "node:test";
import assert from "node:assert/strict";
import { each, floating, nearby, onFoot, rebuilds } from "./gridcheck.mjs";
import { petra, SITE, F, X, FRONT, SIQ, THEATRE, TOMBS } from "./petra.mjs";
import { HATCHES } from "../pack/scripts/hatches.js";
const design = petra(), { boxes, get, bounds, view, ground } = design;
const open = (b) => /^(air|.*carpet)/.test(b), solid = (b) => b && !open(b) && !/water|wall$|fence|lantern|pot$/.test(b);
const seen = onFoot(get, [X, F + 1, 3086], { open, solid }), near = nearby(seen);
test("on foot, without a jump, through the Siq to the Treasury", () => {
  for (const [x, z] of SIQ) assert(near(x, F + 1, z, 2), `the Siq at ${x} ${z}`); assert(near(X, F + 1, 3160), "the court"); assert(near(X, F + 2, FRONT + 2), "the porch");
  for (const [what, x, z] of [["hall", X, FRONT + 14], ["back room", X, FRONT + 23], ["west room", X - 10, FRONT + 14], ["east room", X + 10, FRONT + 14]]) assert(near(x, F + 2, z, 0), what);
});
test("the Siq is the only way in, and it hides the Treasury until its end", () => {
  const shut = onFoot((x, y, z) => (z === 3125 && y > F ? "granite" : get(x, y, z)), [X, F + 1, 3086], { open, solid }); assert(!nearby(shut)(X, F + 1, 3160, 2));
  const sees = (x, z) => { for (let k = 0; k <= 400; k++) { const t = k / 400, b = get(Math.floor(x + (X - x) * t), Math.floor(F + 2.6 + 8 * t), Math.floor(z + (FRONT - 1 - z) * t)); if (b !== "air") return false; } return true; };
  for (const [x, z] of SIQ.slice(0, 7)) assert(!sees(x, z), `seen from ${x} ${z}`); assert(sees(X + 0.5, 3152.5));
});
test("into every tomb and up the theatre", () => {
  for (const { x } of TOMBS) assert(near(x, F + 1, 3149, 0), `tomb ${x}`); assert(near(-2610, F + 1, 3162, 0), "the court's tomb");
  for (const n of [1, 5, 9]) assert(near(THEATRE.x, F + n + 1, THEATRE.z + THEATRE.inner + n - 1), `row ${n}`);
});
test("nothing floats", () => assert.deepEqual(floating(design), []));
test("lanterns, slabs and carpets are held, the mouldings of the gable by the wall behind", () => { const bad = []; each(design, (n, x, y, z) => { const hangs = /hanging=true/.test(n), by = get(x, y + (hangs ? 1 : -1), z); if (/_slab/.test(n) && z < FRONT && solid(get(x, y, z + 1))) return; if (/^lantern|_slab|carpet|_wall$|pot$/.test(n) && (!by || (hangs ? open(by) || !solid(by) : open(by) || /lantern|fence/.test(by)))) bad.push(`${n} ${x} ${y} ${z} on ${by}`); }); assert.deepEqual(bad.slice(0, 9), []); });
test("nobody falls out of the city", () => { for (const k of seen) { const [x, , z] = k.split(",").map(Number); assert(x > SITE.x1 && x < SITE.x2 && z > SITE.z1 && z < SITE.z2, k); } });
test("sand lies on something firm", () => { const bad = []; each(design, (n, x, y, z) => { if (n === "red_sand") { const b = get(x, y - 1, z); if (b ? !solid(b) : y - 1 > ground(x, z)) bad.push(`${x} ${y} ${z} on ${b}`); } }); assert.deepEqual(bad.slice(0, 9), []); });
test("the way to the station is hidden in the middle tomb", () => { const { lift, drop, floor, button } = HATCHES.petra; for (const q of [lift, drop]) { assert.equal(get(q.x, q.y, q.z), floor); for (const h of [1, 2]) assert.equal(get(q.x, q.y + h, q.z), "air"); assert(near(q.x, q.y + 1, q.z, 0)); assert(Math.abs(q.x - TOMBS[1].x) <= 3); } assert.equal(get(button.x, button.y, button.z), "air"); });
test("the viewing spot is free and firm", () => { const [x, y, z] = view.map(Math.floor); for (const q of [0, 1]) assert.equal(get(x, y + q, z), "air"); assert(solid(get(x, y - 1, z))); });
test("fits the site and the server", () => assert(bounds.min[0] >= SITE.x1 && bounds.max[0] <= SITE.x2 && bounds.min[2] >= SITE.z1 && bounds.max[2] <= SITE.z2 && boxes.length < 32000, boxes.length));
test("boxes rebuild every block", () => assert(rebuilds(design)));
