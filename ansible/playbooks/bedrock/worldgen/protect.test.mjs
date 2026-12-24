import test from "node:test";
import assert from "node:assert/strict";
import { ZONES, zoneAt } from "../pack/scripts/zones.js";
import { mayUse, beside } from "../pack/scripts/protect.js";
import { PEOPLE, LOOKS, HERDS, TALK, beat } from "../pack/scripts/guides.js";
import { ORIGIN as O, SIZE } from "../pack/scripts/data.js";
import { at } from "../pack/scripts/shinkansen.js";
import { zones } from "./zones.mjs";
import { gridcells, finished, plan, fills } from "./repair.mjs";

const castle = (x, z, y = 0) => ({ x: O.x + z, y: O.y + y, z: O.z + SIZE - 1 - x });
test("the zones are the designs' own bounds: print them again with node worldgen/zones.mjs", () => assert.deepEqual(ZONES, zones()));
test("the castle is protected, and the village, plots, coaster and everything outside stay free", () => {
  for (const [x, z] of [[81, 80], [106, 80], [124, 80], [66, 28], [150, 130]]) assert.equal(zoneAt(castle(x, z))?.id, "castle", `${x} ${z}`);
  for (const px of [72, 96, 120]) for (let x = px; x < px + 18; x++) for (let z = 8; z <= 21; z++) for (const y of [-1, 0, 30]) assert.equal(zoneAt(castle(x, z, y)), undefined, `plot ${x} ${z}`);
  for (const [x, z] of [[24, 80], [38, 80], [50, 137], [10, 50], [-1, 80], [160, 80]]) assert.equal(zoneAt(castle(x, z)), undefined, `${x} ${z}`);
});
test("the tunnel to the pyramid is protected, and the ground beside, above and below it is free", () => {
  const cell = (a, p, y = 13) => { const q = at(a, p); return { x: Math.floor(q.x), y, z: Math.floor(q.z) }; };
  for (const a of [400, 2000, 3500]) { for (const p of [0, 4]) assert.equal(zoneAt(cell(a, p))?.id, "stations"); assert.equal(zoneAt(cell(a, 9)), undefined); assert.equal(zoneAt(cell(a, 0, 30)), undefined); assert.equal(zoneAt(cell(a, 0, 5)), undefined); }
});
test("switching one off frees only that one", () => { const q = { x: -930, y: 70, z: -198 }; assert.equal(zoneAt(q).id, "tajmahal"); assert.equal(zoneAt(q, ["tajmahal"]), undefined); assert.equal(zoneAt(q, ["pisa"]).id, "tajmahal"); });
test("what may be used inside a landmark", () => {
  const isBlock = (i) => /stone|planks|torch|wool|tnt|scaffolding|chest$/.test(i), ask = (block, item, more = {}) => mayUse({ block, item, sneaking: false, isBlock, at: true, next: true, ...more });
  for (const b of ["wooden_door", "stone_button", "polished_blackstone_button", "lever", "bed", "chest", "barrel", "iron_trapdoor", "jukebox", "stone"]) assert(ask(b, undefined), b);
  for (const b of ["wooden_door", "spruce_button", "lever", "chest"]) { assert(ask(b, "stone"), b); assert(!ask(b, "stone", { sneaking: true }), b); }
  for (const i of ["stone", "torch", "tnt", "water_bucket", "lava_bucket", "flint_and_steel", "wooden_hoe", "iron_shovel", "diamond_axe", "painting", "oak_sign", "bone_meal", "redstone", "wooden_door", "red_dye"]) assert(!ask("stone", i), i);
  for (const i of ["nether_star", "minecart", "oak_boat", "firework_rocket", "cookie", "snowball", "llama_spawn_egg", "lead", "bread", "diamond_sword", "music_disc_cat"]) assert(ask("stone", i), i);
  assert(ask("farmland", "wheat_seeds")); assert(!ask("grass_block", "stone", { next: false }) === false); // from the edge outward
  assert(!ask("grass_block", "stone", { at: false })); assert(ask("grass_block", "iron_shovel", { at: false })); assert(!ask("short_grass", "stone", { next: false }));
  assert.deepEqual(beside({ x: 1, y: 2, z: 3 }, "West"), { x: 0, y: 2, z: 3 }); assert.deepEqual(beside({ x: 1, y: 2, z: 3 }, "Up"), { x: 1, y: 3, z: 3 });
});
test("everybody stands on a floor with room to stand, also all along a soldier's beat, and has something to say", () => {
  const solid = (b) => b && !/^(air|lantern|.*carpet|water|.*leaves|.*_wall|.*fence)/.test(b); assert.deepEqual([...LOOKS.filter((l) => !PEOPLE.some((p) => p.look === l)), ...PEOPLE.filter((p) => !TALK[p.talk ?? p.look]).map((p) => p.id)], []); assert.equal(new Set(PEOPLE.map((p) => p.id)).size, PEOPLE.length);
  for (const [i, p] of PEOPLE.entries()) { const get = gridcells(p.site), seen = new Set(); let yaws = new Set();
    for (let t = 0; t < 700; t += 5) { const q = beat(p, t, i), [x, y, z] = [q.x, q.y, q.z].map(Math.floor); yaws.add(q.yaw); if (seen.has(`${x},${z}`)) continue; seen.add(`${x},${z}`); assert(solid(get(x, y - 1, z)), `${p.id}: no floor at ${x} ${y} ${z}: ${get(x, y - 1, z)}`); for (const h of [0, 1]) assert.equal(get(x, y + h, z) || "air", "air", `${p.id} ${x} ${y + h} ${z}`); }
    assert(p.to ? seen.size > 5 && yaws.size === 3 : seen.size === 1); assert(zoneAt({ x: Math.floor(p.at[0]), y: p.at[1], z: Math.floor(p.at[2]) })?.id === p.site); }
});
test("herds are small and start in the open", () => { for (const h of HERDS) { assert(h.n <= 6); if (h.kind === "dolphin") continue; const get = gridcells(h.site), [x, y, z] = h.at.map(Math.floor); for (const i of [-1, 0, 1]) { assert(solidish(get(x + i, y - 1, z)), `${h.id}: ${get(x + i, y - 1, z)}`); assert.equal(get(x + i, y, z) || "air", "air", h.id); } } });
const solidish = (b) => b && !/^(air|water|lantern)/.test(b);
test("a repair names what it replaces, and leaves chests, weather and neighbours alone", () => {
  const want = finished("pisa"), all = [...want.entries()].map(([k, b]) => [k.split(",").map(Number), b]).filter(([[, y]]) => y > 75), some = (f) => all.find(([, b]) => f(b)), [a, block] = some((b) => !/air|water|grass|dirt/.test(b)), [g] = some((b) => b === "air");
  const r = plan("pisa", [[...a, "air"]]); assert.equal(r.todo.length, 1); const [f] = fills(r.todo); assert.match(f, new RegExp(`^fill ${a.join(" ")} ${a.join(" ")} ${block.split("|")[0]}.* replace air$`));
  assert.deepEqual(plan("pisa", [[...a, "chest"]]), { todo: [], kept: [[...a, "chest"]] }); assert.equal(plan("pisa", [[...a, "tnt"]]).todo.length, 1); assert.equal(plan("pisa", [[...a, "tnt"]], { missing: true }).todo.length, 0);
  assert.equal(plan("pisa", [[...g, "snow_layer"]]).todo.length, 0); assert.equal(plan("pisa", [[...g, "tnt"]]).todo.length, 1);
  assert.deepEqual(fills([[1, 2, 3, "air", "oak_stairs|weirdo_direction=2,upside_down_bit=true,minecraft:vertical_half=top"]]), ['fill 1 2 3 1 2 3 oak_stairs ["weirdo_direction"=2,"upside_down_bit"=true,"minecraft:vertical_half"="top"] replace air']);
  const order = fills([[0, 0, 0, "air", "torch"], [1, 0, 0, "air", "water"], [2, 0, 0, "air", "stone"]]).map((q) => q.split(" ")[7]); assert.deepEqual(order, ["stone", "torch", "water"]);
});
test("a repair of Pisa leaves the Taj Mahal's garden beside it", () => {
  const taj = finished("tajmahal"), pisa = finished("pisa"), k = [...pisa.keys()].find((q) => taj.has(q) && !/^(air|water)/.test(pisa.get(q)));
  if (k) assert.equal(plan("pisa", [[...k.split(",").map(Number), "tnt"]]).todo.length, 0);
});
