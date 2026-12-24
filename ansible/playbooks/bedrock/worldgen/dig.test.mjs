import test from "node:test";
import assert from "node:assert/strict";
import { UNDER } from "./bunker.mjs";
import { design } from "./designs.mjs";
import { HATCHES, FLOOR } from "../pack/scripts/hatches.js";
import { open } from "./underground.mjs";
import { STATIONS } from "../pack/scripts/shinkansen.js";

const { bunker: rooms, ...exits } = UNDER, ORDER = ["bunker", ...Object.keys(STATIONS).map((s) => `express-${s}`), ...Object.keys(exits)];
// Plays every fill in the order it is sent. Whenever a cell opens, no side may be raw ground: water and gravel would come in.
test("walls go in before anything is dug, across all sections in order", () => {
  const w = new Map(), leaks = [], sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];
  for (const id of ORDER) for (const [x1, y1, z1, x2, y2, z2, b] of design(id).boxes) {
    for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) w.set(`${x},${y},${z}`, b);
    if (!open(b) || y1 >= 48 || /_button/.test(b)) continue; // higher up is the landmarks' own ground
    for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) for (const [i, j, l] of sides) if (!w.has(`${x + i},${y + j},${z + l}`)) leaks.push(`${id}: ${x},${y},${z} ${b}`);
  }
  assert.deepEqual(leaks.slice(0, 5), []);
});
test("the finished blocks are the designed ones", async () => {
  const { everything } = await import("./bunker.mjs"), w = new Map();
  for (const id of ORDER) for (const [x1, y1, z1, x2, y2, z2, b] of design(id).boxes) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) w.set(`${x},${y},${z}`, b);
  const want = everything(); assert.equal(w.size, want.size); for (const [k, b] of want) assert.equal(w.get(k), b, k);
});
test("the signs that hold back a lift's water hang on solid walls", () => {
  for (const [id, { lift: l, side }] of Object.entries(HATCHES)) { const c = new Map(UNDER[`exit-${id}`]()); for (const y of [FLOOR + 1, FLOOR + 2]) { assert.equal(c.get(`${l.x},${y},${l.z + side}`), "wall_sign|facing_direction=5"); assert.equal(c.get(`${l.x - 1},${y},${l.z + side}`), "polished_deepslate", id); } }
});
test("farmland goes in after the air above it, and crops after that", () => {
  const list = design("bunker").boxes, first = (r) => list.findIndex((q) => r.test(q[6])), last = (r) => list.findLastIndex((q) => r.test(q[6]));
  assert(first(/^farmland/) > last(/^air/)); assert(first(/^farmland/) > last(/^water/)); assert(first(/^(wheat|carrots)/) > last(/^farmland/));
});
test("a drop's pool pushes people back up", () => { for (const [id, { drop: d }] of Object.entries(HATCHES)) assert.equal(new Map(UNDER[`exit-${id}`]()).get(`${d.x},${FLOOR - 3},${d.z}`), "soul_sand"); });
test("nothing that can hold water is placed before its spot is filled in: in a lake it would leak", () => {
  for (const id of ORDER) { const done = new Set(); for (const [x1, y1, z1, x2, y2, z2, b] of design(id).boxes) for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const k = `${x},${y},${z}`; if (y < 48 && /sign|stairs|slab|fence|button|carpet/.test(b)) assert(done.has(k), `${id}: ${b} at ${k}`); done.add(k); } }
});
