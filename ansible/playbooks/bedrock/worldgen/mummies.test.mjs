import test from "node:test";
import assert from "node:assert/strict";
import { COFFINS, Mummy, SPEED, REACH, floor, inRoom, bed } from "../pack/scripts/mummies.js";
import { ROOMS } from "../pack/scripts/pyramid.js";
import { pyramid, coffins } from "./pyramid.mjs";
const { get } = pyramid(), crew = () => { const all = COFFINS.map((c) => new Mummy({ ...c })); for (const m of all) m.beds = all.filter((q) => q.coffin.room === m.coffin.room).map((q) => q.coffin); return all; };
const mates = (all, m) => all.filter((q) => q.coffin.room === m.coffin.room);
test("coffins fit their chambers, apart from each other, with room to walk around them", () => {
  for (const c of COFFINS) { const [x1, x2, f, z1, z2] = ROOMS[c.room]; assert(c.x - 1 >= x1 && c.x + 1 <= x2 && c.z >= z1 && c.z + 3 <= z2); assert.equal(get(c.x - 1, f, c.z), c.rim); assert.equal(get(c.x, f, c.z + 1), "air"); assert.match(get(c.x, f + 1, c.z + 1), /slab/); assert.equal(get(c.x, f + 2, c.z + 1), "air"); }
  for (const c of COFFINS) for (const d of COFFINS) if (c !== d && c.room === d.room) assert(Math.abs(c.x - d.x) >= 4); assert.equal(coffins().boxes.length, COFFINS.length * 3);
});
test("a mummy sleeps until someone comes close, then wakes, follows without touching, and goes back to bed", () => {
  for (const [i] of COFFINS.entries()) {
    const all = crew(), m = all[i], [x1, x2, , z1, z2] = ROOMS[m.coffin.room], states = []; let last = m.at;
    const run = (n, people) => { for (let t = 0; t < n; t++) for (const q of mates(all, m)) { q.tick(people, mates(all, m)); if (q !== m) continue; if (states.at(-1) !== m.state) states.push(m.state); const d = Math.hypot(m.at.x - last.x, m.at.z - last.z); assert(d <= SPEED * 1.6, `jumps ${d}`); assert(Math.abs(m.at.y - last.y) <= 0.21, `drops ${m.at.y - last.y}`); assert(inRoom(m.coffin.room, m.at, 0.3)); last = m.at; } };
    run(200, []); assert.equal(m.state, "asleep"); assert.equal(m.coffin.lidNow, 0);
    const at = bed(m.coffin); run(100, [{ x: at.x, z: at.z }]); assert.equal(m.state, "awake"); assert.equal(m.coffin.lidNow, 2);
    // Far corners in turn: it comes near each one, unless another mummy got there first
    for (const p of [{ x: x2 + 0.5, z: z2 + 0.5 }, { x: x1 + 0.5, z: z1 + 0.5 }, { x: x2 + 0.5, z: z1 + 0.5 }]) { run(500, [p]); assert(mates(all, m).some((q) => Math.hypot(q.at.x - p.x, q.at.z - p.z) <= REACH + 0.1), `nobody came to ${p.x},${p.z}`); }
    run(1500, []); assert.equal(m.state, "asleep"); assert.deepEqual(m.at, bed(m.coffin)); assert.equal(m.coffin.lidNow, 0);
    assert.deepEqual(states, ["asleep", "opening", "rising", "awake", "back", "lying", "closing", "asleep"]);
  }
});
test("the lid never closes on a visitor who steps in", () => {
  const m = new Mummy({ ...COFFINS[0] }), at = bed(m.coffin), run = (until, people) => { for (let t = 0; t < 3000 && m.state !== until; t++) m.tick(people, [m]); assert.equal(m.state, until); };
  run("awake", [at]); run("closing", []); for (let t = 0; t < 10; t++) m.tick([], [m]); m.tick([at], [m]); assert.equal(m.state, "opening"); run("awake", [at]); assert.equal(m.coffin.lidNow, 2);
});
test("mummies stand on the floor, the coffin's edge or its lid", () => { const c = { ...COFFINS[0], lidNow: 2 }; assert.equal(floor([c], c.x + 5, c.z), 0); assert.equal(floor([c], c.x + 1.5, c.z + 1.5), 1); assert.equal(floor([c], c.x - 0.5, c.z + 1.5), 1.5); assert.equal(floor([c], c.x + 0.5, c.z + 1.5), 0.05); });
