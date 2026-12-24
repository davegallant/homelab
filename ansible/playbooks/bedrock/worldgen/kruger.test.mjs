import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { each, floating, nearby, onFoot, rebuilds } from "./gridcheck.mjs";
import { survey } from "./grid.mjs";
import { kruger, SITE, CAMP, HOLE, HIDE, PANIC, BRIDGE, GATE, KOPPIE, RONDAVELS, RECEPTION, LOWBRIDGE } from "./kruger.mjs";
import { data } from "./kruger-data.mjs";
import * as stored from "../pack/scripts/krugerdata.js";
import { HERDS, KINDS, FIVE, SIGNS, PAD, LENGTH, RIDE, where, pace, side, spotsOf, tally, checklist, looksAt } from "../pack/scripts/kruger.js";
import { HATCHES } from "../pack/scripts/hatches.js";
import { SPOTS } from "../pack/scripts/spots.js";
const design = kruger(), { get, bounds, boxes, land, wet, view } = design, { ground, wet: wetBefore } = survey("kruger");
// The design leaves most of the savanna alone: what it says nothing about is the land as surveyed
const block = (x, y, z) => { const b = get(x, y, z); if (b) return b; const g = ground(x, z); return y <= g ? "grass_block" : wetBefore(x, z) && y <= 62 ? "water" : "air"; };
const open = (b) => /^(air|.*carpet|.*dry_grass|reeds)/.test(b), solid = (b) => b && !open(b) && !/water|_wall$|fence|lantern|pane|iron_bars|pot$|sign|campfire/.test(b);
const seen = onFoot(block, [570, 64, 1034], { open, solid, up: () => 1 }), near = nearby(seen);
test("on foot from the gate to everything there is to see", () => {
  for (const [what, x, y, z, d = 1] of [["the camp's gate", 616, 64, 997], ["the pool", 604, 64, 967], ["the restaurant", 605, 64, 949], ["reception", 602, 64, 990], ["the waiting room", 608, 64, 991, 0], ["the game drive", PAD.x, PAD.y + 1, PAD.z], ["the train hotel's walk", 652, 72, 940], ["the first coach", 655, 73, 930], ["the second coach", 655, 73, 954], ["the pool deck", 660, 72, 942], ["the engine's cab", 655, 73, 971], ["the plains", 670, 64, 926, 2], ["the low bridge", 688, 64, 938], ["the hide", HIDE.x - 1, land(HIDE.x, HIDE.z) + 1, HIDE.z, 1], ["Lake Panic's hide", PANIC.x, 64, PANIC.z - 3, 1], ["the lookout", KOPPIE.x, 86, KOPPIE.z + 3], ["the gate lodge", GATE.x, 64, GATE.z + 7, 0], ["the waterhole's shore", HOLE.x + 13, 65, HOLE.z, 3]]) assert(near(x, y, z, d), what);
  for (const [x, z] of RONDAVELS) assert(near(x + 1, 64, z + 2, 1), `the rondavel at ${x} ${z}`);
});
test("the way up the koppie needs no jump", () => { const calm = nearby(onFoot(block, [KOPPIE.x, 86, KOPPIE.z + 3], { open, solid })); assert(calm(664, 73, 1036, 9), "down to its foot"); });
test("the drive keeps to the road, and nothing stands in the car's way", () => {
  for (let s = 0; s < LENGTH; s += 1) { const q = where(s), x = Math.floor(q.x), z = Math.floor(q.z); assert(Math.abs(q.y - 1 - land(x, z)) <= 1.1 || (Math.abs(x - LOWBRIDGE.x) < 4 && q.y === 64), `${s}: ${q.y} over ${land(x, z)} at ${x} ${z}`); for (let y = Math.ceil(q.y + 0.6); y < q.y + 3.6; y++) for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) assert(open(block(x + i, y, z + j)), `${block(x + i, y, z + j)} over the road at ${x + i} ${y} ${z + j}`); }
  let steep = 0; for (let s = 0; s < LENGTH; s++) steep = Math.max(steep, Math.abs(where(s + 1).y - where(s).y)); assert(steep < 0.45, steep); assert(RIDE > 90 * 20 && RIDE < 180 * 20, RIDE); assert(pace(LENGTH / 2) > 0.1); });
test("the ranger tells left from right", () => { const q = where(40), a = where(39), b = where(41), l = Math.hypot(b.x - a.x, b.z - a.z), right = { x: q.x - ((b.z - a.z) / l) * 9, z: q.z + ((b.x - a.x) / l) * 9 }, left = { x: 2 * q.x - right.x, z: 2 * q.z - right.z }; assert.equal(side(40, right), "on your right"); assert.equal(side(40, left), "on your left"); assert.equal(side(40, where(52)), "ahead of us"); });
test("krugerdata.js is what the design gives: print it again with kruger-data.mjs", () => { const d = JSON.parse(JSON.stringify(data())); for (const k of Object.keys(d)) assert.deepEqual(stored[k], d[k], k); });
test("every animal has a place that suits it", () => {
  for (const h of HERDS) { assert(KINDS[h.kind], h.kind); const q = spotsOf(h); assert.equal(q.length >= h.forms.length, true, h.id); for (const [x, y, z] of q) { if (h.place === "sky") { assert(y > 95); continue; } const b = block(x, y, z); if (h.place === "water") { assert.equal(b, "water", h.id); assert(wet(x, z)); continue; } assert(open(b), `${h.id} in ${b} at ${x} ${y} ${z}`); assert(solid(block(x, y - 1, z)) || /leaves|pale_oak/.test(block(x, y - 1, z)), `${h.id} on ${block(x, y - 1, z)} at ${x} ${y} ${z}`); } }
  assert.deepEqual(Object.keys(KINDS).filter((k) => !HERDS.some((h) => h.kind === k)), []); for (const k of Object.keys(KINDS)) JSON.parse(readFileSync(new URL(`../pack/entities/${k}.json`, import.meta.url)));
});
test("no hole is left to fall into", () => { const deep = []; for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) if (!wet(x, z) && land(x, z) < 60) deep.push([x, land(x, z), z]); assert.deepEqual(deep, []); });
test("nothing floats", () => assert.deepEqual(floating(design).filter((s) => !/leaves/.test(s)), []));
test("lanterns, slabs and carpets are held", () => { const bad = []; each(design, (n, x, y, z) => { if (!/^lantern|carpet|^campfire|_door|dry_grass|reeds/.test(n)) return; const hangs = /hanging=true/.test(n), by = block(x, y + (hangs ? 1 : -1), z); if (by === "air" || by === "water" || (/dry_grass/.test(n) && !/dirt|grass_block|podzol|sand|clay|terracotta|mud/.test(by))) bad.push(`${n} ${x} ${y} ${z} by ${by}`); }); assert.deepEqual(bad.slice(0, 9), []); });
test("sand and gravel lie on something, and water is held", () => { const bad = []; each(design, (n, x, y, z) => { if (/^(sand|gravel)$/.test(n) && /^(air|water)$/.test(block(x, y - 1, z)) && y > 58) bad.push(`${n} ${x} ${y} ${z}`); if (n === "water") for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) if (x + i >= SITE.x1 && x + i <= SITE.x2 && z + k >= SITE.z1 && z + k <= SITE.z2 && /^air$/.test(block(x + i, y + j, z + k))) bad.push(`water at ${x} ${y} ${z} runs out`); }); assert.deepEqual(bad.slice(0, 9), []); });
test("the signs stand where the script writes on them", () => { for (const { at: [x, y, z] } of SIGNS) assert.match(get(x, y, z), /standing_sign/, `${x} ${y} ${z}`); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) assert.equal(get(PAD.x + a, PAD.y, PAD.z + b), "yellow_concrete"); });
test("the way to the station is in the reception's back room", () => { const { lift, drop, floor, button } = HATCHES.kruger; for (const q of [lift, drop]) { assert.equal(get(q.x, q.y, q.z), floor); assert(near(q.x, q.y + 1, q.z, 0)); assert(q.x > RECEPTION.x1 && q.x < RECEPTION.x2 && q.z > RECEPTION.z1 && q.z < RECEPTION.z2); } assert.equal(get(button.x, button.y, button.z), "air"); assert(CAMP.y === lift.y); });
test("the checklist counts", () => { assert.equal(FIVE.length, 5); assert.deepEqual(tally(["lion", "zebra", "unicorn"]), { five: 1, all: 2, of: 19 }); assert.match(checklist(["lion"])[0], /1\/5.*1\/19/); assert(looksAt({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 20, y: 1, z: 1 })); assert(!looksAt({ x: 0, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 20, y: 1, z: 1 })); });
test("the viewing spot is at the gate, free and firm", () => { assert.deepEqual(SPOTS.kruger.at, { x: view[0], y: view[1], z: view[2] }); assert(near(569, 64, 1034, 0)); assert(BRIDGE.y > 66); });
test("fits the site and the server", () => assert(bounds.min[0] >= SITE.x1 && bounds.max[0] <= SITE.x2 && bounds.min[2] >= SITE.z1 && bounds.max[2] <= SITE.z2 && boxes.length < 20000, boxes.length));
test("boxes rebuild every block", () => assert(rebuilds(design)));
test("each bed's head lies the way the bed points, or the game turns it round", () => {
  const way = [[0, 1], [-1, 0], [0, -1], [1, 0]]; let n = 0;
  for (const [x, y, z, x2, , z2, b] of boxes) { const m = /^bed\|direction=(\d),head_piece_bit=(\w+)/.exec(b); if (!m) continue; assert(x === x2 && z === z2); const k = m[2] === "true" ? -1 : 1, [a, c] = way[m[1]]; assert.equal(get(x + k * a, y, z + k * c), `bed|direction=${m[1]},head_piece_bit=${k > 0}`); n++; }
  assert.equal(n, 28); const beds = boxes.filter((q) => /^bed/.test(q[6])).map((q) => /true/.test(q[6])); assert.deepEqual(beds, [...beds].sort((a, b) => b - a), "heads first");
});
