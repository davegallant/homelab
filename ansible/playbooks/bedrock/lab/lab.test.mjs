import test from "node:test";
import assert from "node:assert/strict";
import { withExperiment } from "./leveldat.mjs";
import { rank, tilesFor } from "./flat.mjs";
const t = (type, name, v = []) => [type, name.length, 0, ...Buffer.from(name), ...v], dat = (body) => { const b = Buffer.from([10, 0, 0, 10, ...[]].slice(0, 3).concat(body, 0)), h = Buffer.alloc(8); h.writeUInt32LE(10, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); };
const flag = (n, v) => Buffer.from(t(1, n, [v]));
test("switches the experiment on and keeps other settings", () => {
  const out = withExperiment(dat([...t(10, "experiments", [...t(1, "experiments_ever_used", [0]), ...t(1, "other", [1]), 0]), ...t(1, "after", [7])]), "gametest");
  assert(out.includes(flag("gametest", 1))); assert(out.includes(flag("other", 1))); assert(out.includes(flag("after", 7))); assert(out.includes(flag("experiments_ever_used", 1))); assert(!out.includes(flag("experiments_ever_used", 0))); assert.equal(out.readUInt32LE(4), out.length - 8);
});
test("adds experiments to a world that has none", () => { const out = withExperiment(dat(t(1, "after", [7])), "gametest"); assert(out.includes(flag("gametest", 1))); assert(out.includes(flag("after", 7))); assert.equal(out.readUInt32LE(4), out.length - 8); });
const rows = (f) => Array.from({ length: 40 }, (_, j) => [0, j * 4, Array.from({ length: 40 }, (_, i) => f(i * 4, j * 4))]);
test("prefers level, dry ground and never a built site", () => {
  const best = rank(rows((x, z) => (x < 60 ? 64 : x < 100 ? "w" : z < 80 ? 70 + ((x + z) % 9) : "b")), 40, 40)[0]; assert(best.x + best.w <= 60); assert.equal(best.y, 64); assert.equal(best.wet, 0);
  assert.deepEqual(rank(rows(() => "b"), 40, 40), []);
});
test("tiles are whole chunks, 100 at most, and cover the area", () => { const all = tilesFor([-5, 10, 200, 20]); for (const [a, b, c, d] of all) { assert.equal(((a % 16) + 16) % 16, 0); assert(((c - a + 1) / 16) * ((d - b + 1) / 16) <= 100); } assert(all.some(([a, , c]) => a <= -5 && c >= -5)); assert(all.some(([a, , c]) => a <= 200 && c >= 200)); });
