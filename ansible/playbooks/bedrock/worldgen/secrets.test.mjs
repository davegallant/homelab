import test from "node:test";
import assert from "node:assert/strict";
import { build } from "./build.mjs";
import { ORIGIN as O, SIZE } from "../pack/scripts/data.js";
import { DOORS, NOTE, fits, inRoom, inDoor, wantsOut } from "../pack/scripts/secrets.js";
import { secretCells } from "./tricks.mjs";
import { walk, dark } from "./underground.mjs";

const castle = build(), old = (x, y, z) => castle.get(SIZE - 1 - (z - O.z), y - O.y, x - O.x), key = (q) => `${q.x},${q.y},${q.z}`, feet = (q) => ({ x: q.x + 0.5, y: q.y, z: q.z + 0.5 });
const cells = secretCells(), all = Object.values(DOORS), SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
test("the rooms are dug in solid wall, and only the riddles hang outside", () => {
  for (const [k] of cells) { const [x, y, z] = k.split(",").map(Number), d = all.find((q) => key(q.sign) === k), was = old(x, y, z) ?? (y < O.y ? "ground" : "air"); if (d) assert.equal(was, "air", k); else assert.match(was, /^(brick_block|stone_bricks|ground)$/, k); }
});
test("nothing of a room shows from outside: every open cell has a wall behind it", () => {
  for (const d of all) for (let x = d.room.min.x; x <= d.room.max.x; x++) for (let y = d.room.min.y; y <= d.room.max.y; y++) for (let z = d.room.min.z; z <= d.room.max.z; z++) for (const [i, j, l] of SIDES) { const k = `${x + i},${y + j},${z + l}`; if (!cells.has(k)) assert.notEqual(old(x + i, y + j, z + l) ?? (y + j < O.y ? "ground" : "air"), "air", `${d.id} ${k}`); }
});
test("a closed door is the wall itself, and its lock and riddle can be reached", () => {
  for (const d of all) { for (const q of d.door) { assert.equal(cells.get(key(q)), d.wall); assert.equal(old(q.x, q.y, q.z), d.wall); }
    assert.equal(cells.get(key(d.lock)), d.stone); assert.notEqual(d.stone, d.wall); assert.ok(Math.hypot(d.lock.x - d.door[1].x, d.lock.z - d.door[1].z) === 1 && Math.hypot(d.sign.x - d.door[1].x, d.sign.z - d.door[1].z) < 3); }
});
test("through the open door people walk into the room, which has light", () => {
  for (const d of all) { const c = new Map(cells);
    for (const q of d.door) c.set(key(q), "air"); c.set(`${d.door[0].x},${d.door[0].y - 1},${d.door[0].z}`, "stone"); for (let x = d.room.min.x; x <= d.room.max.x; x++) for (let z = d.room.min.z; z <= d.room.max.z; z++) { const k = `${x},${d.room.min.y - 1},${z}`; if (!c.has(k)) c.set(k, "stone"); }
    const seen = [...walk(c, [d.door[0].x, d.door[0].y, d.door[0].z])]; assert.ok(seen.length >= 9, `${d.id}: ${seen.length}`); assert.deepEqual(dark(c), []); }
});
test("the right thing opens each door", () => {
  const { guardroom: g, den: w, burrow: b } = DOORS; assert.ok(fits(g, "minecraft:wooden_sword") && fits(w, "minecraft:book") && fits(b, "minecraft:carrot"));
  for (const d of all) for (const i of ["minecraft:stick", "minecraft:bookshelf", undefined]) assert.ok(!fits(d, i)); assert.ok(!fits(g, "minecraft:book"));
});
test("from inside the door opens for anybody, from outside for nobody", () => {
  for (const d of all) { const m = feet(d.door[0]), inner = { x: (d.room.min.x + d.room.max.x + 1) / 2, z: (d.room.min.z + d.room.max.z + 1) / 2 }, s = Math.abs(inner.x - m.x) > Math.abs(inner.z - m.z) ? [Math.sign(inner.x - m.x), 0] : [0, Math.sign(inner.z - m.z)], go = (n) => ({ x: m.x + s[0] * n, y: m.y, z: m.z + s[1] * n });
    assert.ok(wantsOut(d, go(1)) && inRoom(d, go(1))); assert.ok(wantsOut(d, go(0)), "in the doorway: never shut in the wall"); assert.ok(!wantsOut(d, go(-0.85)) && !wantsOut(d, go(-1)), "close to the outside"); assert.ok(!wantsOut(d, go(3)));
    for (const n of [0, 0.7, -0.7]) assert.ok(inDoor(d, go(n))); assert.ok(!inDoor(d, go(1)) && !inDoor(d, go(-1))); }
});
test("riddles fit on a sign", () => { for (const t of [NOTE, ...all.map((d) => d.riddle)]) { const l = t.split("\n"); assert.ok(l.length <= 4 && l.every((q) => q.length <= 17), t); } });
