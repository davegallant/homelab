import test from "node:test";
import assert from "node:assert/strict";
import { Grid } from "./grid.mjs";
import { place, placeAt } from "./place.mjs";
import { encode, chunks } from "./wire.mjs";
import { decode, checksum } from "./pack/scripts/wire.js";

const DIRS = { north: [0, -1], west: [-1, 0], south: [0, 1], east: [1, 0] };
const player = ([dx, dz]) => ({ x: 0.5, y: 70, z: 0.5, dx, dz });
const grid = (...cells) => { const g = new Grid(); for (const c of cells) g.set(...c); return g; };
const find = (built, block) => built.cells.find((c) => c.block.startsWith(block));
const unpack = (text, from) => {
  const { palette, boxes } = decode(text), out = [];
  for (const [x1, y1, z1, x2, y2, z2, b] of boxes)
    for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++)
      out.push(`${from.x + x},${from.y + y},${from.z + z} ${palette[b]}`);
  return out;
};
function statue() {
  const g = new Grid();
  g.box(-5, 0, 0, 5, 3, 8, "stone"); g.ball(0, 12, 4, 6, "red_wool"); g.box(-2, 1, 0, 2, 2, 0, "air");
  g.set(6, 1, 2, "torch|torch_facing_direction=west"); g.set(0, 4, 0, "oak_stairs|weirdo_direction=3,upside_down_bit=false");
  g.set(0, 5, 0, "furnace|minecraft:cardinal_direction=south");
  return g;
}

test("decode(encode(cells)) covers every cell once", () => {
  const b = place(statue(), player(DIRS.east)), got = unpack(encode(b), b.from);
  assert.equal(new Set(got).size, got.length);
  assert.deepEqual(got.sort(), b.cells.map((c) => `${c.x},${c.y},${c.z} ${c.block}`).sort());
});
test("boxes rise from the ground, with attached blocks after everything they hang on", () => {
  const g = statue(); g.set(0, 20, 0, "stone"); g.set(1, 1, 9, "torch|torch_facing_direction=top");
  const { palette, boxes } = decode(encode(place(g, player(DIRS.north))));
  const torch = boxes.map((b) => palette[b[6]].startsWith("torch")), first = torch.indexOf(true);
  assert.equal(torch.slice(first).every(Boolean), true);
  for (const part of [boxes.slice(0, first), boxes.slice(first)])
    part.reduce((y, b) => { assert(b[1] >= y); return b[1]; }, -Infinity);
});
test("wire text is safe to send", () => assert.match(encode(place(statue(), player(DIRS.west))), /^[a-z0-9_|=,;#.:-]*$/));
test("chunks join back and respect the size", () => {
  const text = encode(place(statue(), player(DIRS.north))), c = chunks(text, 100);
  assert.equal(c.join(""), text); assert(c.every((s) => s.length <= 100)); assert(c.length > 1);
});
test("checksum notices one changed character", () => assert.notEqual(checksum("abc"), checksum("abd")));

for (const [name, dir] of Object.entries(DIRS)) {
  test(`facing ${name}: stands 3 blocks ahead, centred, front towards the player`, () => {
    const g = new Grid(); g.box(-2, 0, 0, 2, 0, 6, "stone"); g.box(-2, 0, 0, 2, 0, 0, "gold_block"); g.set(2, 1, 3, "emerald_block");
    const b = place(g, player(dir)), ahead = (c) => c.x * dir[0] + c.z * dir[1], side = (c) => c.x * -dir[1] + c.z * dir[0];
    assert.equal(Math.min(...b.cells.map(ahead)), 4);
    assert(b.cells.filter((c) => c.block === "gold_block").every((c) => ahead(c) === 4));
    assert.deepEqual([Math.min(...b.cells.map(side)), Math.max(...b.cells.map(side))], [-2, 2]);
    assert.equal(side(find(b, "emerald")), 2, "x is the player's right");
    assert.equal(b.from.y, 70);
  });
}
test("blocks turn with the build", () => {
  const seen = Object.values(DIRS).map((d) => find(place(statue(), player(d)), "furnace").block.split("=")[1]);
  assert.deepEqual(seen, ["south", "east", "north", "west"], "always looks at the player");
  const stairs = Object.values(DIRS).map((d) => find(place(statue(), player(d)), "oak_stairs").block);
  assert.equal(new Set(stairs).size, 4);
});
test("diagonal view uses the nearest direction", () => {
  assert.deepEqual(place(statue(), player([0.8, 0.6])).anchor, place(statue(), player(DIRS.east)).anchor);
});
test("follow-up lands on the first build", () => {
  for (const d of Object.values(DIRS)) {
    const first = place(statue(), player(d)), second = placeAt(grid([6, 1, 2, "gold_block"], [30, 2, 2, "stone"]), first.anchor);
    const { x, y, z } = find(first, "torch"), gold = find(second, "gold_block");
    assert.deepEqual([gold.x, gold.y, gold.z], [x, y, z]);
  }
});
test("too big is refused", () => {
  assert.throws(() => place(grid([0, 0, 0, "stone"], [64, 0, 0, "stone"]), player(DIRS.north)), /64/);
  place(grid([0, 0, 0, "stone"], [63, 0, 0, "stone"]), player(DIRS.north));
});
test("outside the world is refused", () => {
  assert.throws(() => placeAt(grid([0, 0, 0, "stone"]), { x: 0, y: 320, z: 0, turns: 0 }), /world/);
  assert.throws(() => placeAt(grid([0, -1, 0, "stone"]), { x: 0, y: -64, z: 0, turns: 0 }), /world/);
});
test("empty design is refused", () => assert.throws(() => place(new Grid(), player(DIRS.north)), /empty/));
test("designs that would misbehave are refused", () => {
  assert.throws(() => grid([0, 0, 0, "Stone Bricks"]), /block/);
  assert.throws(() => grid([0, 0, 0, "fire"]), /spreads/);
  assert.throws(() => grid([0, 0, 0, "oak_trapdoor|direction=1"]), /turn/);
  assert.throws(() => place(grid([0, 0, 0, "stone"], [0, 5, 0, "sand"]), player(DIRS.north)), /fall/);
});
