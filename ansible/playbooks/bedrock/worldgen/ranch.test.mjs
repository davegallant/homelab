import test from "node:test";
import assert from "node:assert/strict";
import { LANDMARKS } from "./landmarks.mjs";
import { GROUND as G, CORRAL as C, LINE, SONG, HORSES, HERDS, Race, inRanch, onTrack, outerRail, innerRail } from "../pack/scripts/ranch.js";

const { cells, view } = LANDMARKS.ranch, at = (x, y, z) => cells.get(`${x},${y},${z}`), soft = /^(air|lantern|short_grass|poppy|dandelion|cornflower|ladder|stone_button|spruce_fence_gate)/;
const free = (x, z) => [1, 2].every((h) => soft.test(at(x, G + h, z)));
// Everywhere a rider can go at ground level without jumping, gates open or shut
function reach([x0, z0], gates = true) {
  const seen = new Set([`${x0},${z0}`]), q = [[x0, z0]];
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + a},${z + b}`; if (!seen.has(k) && inRanch({ x: x + a, y: G + 1, z: z + b }) && free(x + a, z + b) && (gates || !/gate/.test(at(x + a, G + 1, z + b)))) { seen.add(k); q.push([x + a, z + b]); } } }
  return seen;
}
const start = [Math.floor(view[0]), Math.floor(view[2])], cell = (p) => `${Math.floor(p[0])},${Math.floor(p[1])}`;
// A lap down the middle of the track, as [x, z] a block or less apart
function lap(from = -Math.PI / 2 - 0.1, turn = 2 * Math.PI + 0.5) {
  const out = []; for (let i = 0; i <= 900; i++) { const t = from + (turn * i) / 900; for (let r = 60; r > 0; r -= 0.2) { const x = C.x + Math.cos(t) * r, z = C.z + Math.sin(t) * r; if (onTrack(Math.round(x), Math.round(z))) { out.push([x + Math.cos(t) * -5, z + Math.sin(t) * -5]); break; } } } return out;
}
const run = (race, pts, tick = 0) => pts.map(([x, z], i) => race.update(x, z, true, tick + i * 2)).filter(Boolean);

test("the gate leads to every horse, herd and the song without jumping", () => {
  const seen = reach(start); for (const [x, z] of [...HORSES.map((h) => [h.at[0], h.at[2]]), ...HERDS.map((h) => [h[1], h[3]]), [SONG.x - 1, SONG.z]]) assert(seen.has(cell([x, z])), `${x},${z}`);
});
test("shut gates keep the paddock, stalls, cows and house chickens in", () => {
  const seen = reach(start, false); for (const [x, z] of [...HORSES.map((h) => [h.at[0], h.at[2]]), ...HERDS.slice(0, 4).map((h) => [h[1], h[3]])]) assert(!seen.has(cell([x, z])), `${x},${z}`);
});
test("everything spawns on solid ground with headroom", () => {
  for (const [x, y, z] of [...HORSES.map((h) => h.at), ...HERDS.flatMap((h) => [-1, 0, 1].flatMap((a) => [0, 1].map((b) => [h[1] + a, h[2], h[3] + b])))]) { assert(free(Math.floor(x), Math.floor(z)), `${x},${z}`); assert(!soft.test(at(Math.floor(x), y - 1, Math.floor(z)))); }
});
test("the whole track can be ridden round without jumping", () => {
  const ring = new Set([...reach([LINE + 3, C.z - C.b + 5], false)].filter((k) => onTrack(...k.split(",").map(Number))));
  for (const [x, z] of [[C.x + C.a - 5, C.z - 6], [C.x + C.a - 5, C.z + 6], [C.x, C.z + C.b - 5], [C.x - C.a + 5, C.z + 6], [C.x - C.a + 5, C.z - 6]]) assert(ring.has(`${x},${z}`), `${x},${z}`);
});
test("the rails have no gaps a horse could slip through", () => { for (let x = C.x - 55; x < C.x + 55; x++) for (let z = C.z - 45; z < C.z + 45; z++) for (const rail of [outerRail, innerRail]) if (rail(x, z) && !(x >= 145 && x <= 151 && z < C.z)) assert(!free(x, z), `${x},${z}`); });
test("nothing beside a fence helps an animal climb over it", () => {
  for (const [k, b] of cells) { const [x, y, z] = k.split(",").map(Number); if (y !== G + 1 || !/^(hay_block|cauldron|barrel|spruce_slab|spruce_stairs)/.test(b) || (x > 158 && x < 178 && z < -44)) continue;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) assert(!/^spruce_fence/.test(at(x + u, y, z + v)), k); }
});
test("a full lap starts, then finishes with its time", () => { const race = new Race(), got = run(race, lap()); assert.equal(got[0], "start"); assert.equal(got.length, 2); assert(got[1].ticks > 1000 && got[1].ticks < 1800); });
test("riding the wrong way, dismounting and cutting across never finish", () => {
  assert.deepEqual(run(new Race(), lap().reverse()), []);
  const off = new Race(); run(off, lap().slice(0, 400)); assert.equal(off.update(C.x, C.z, false, 900), "cancel"); assert(!off.running);
  const cut = new Race(); run(cut, lap().slice(0, 300)); assert.equal(cut.update(C.x, C.z, true, 700), "cancel"); assert.deepEqual(run(cut, lap().slice(500, 880)).filter((e) => e.ticks), []);
  const back = new Race(); run(back, lap().slice(0, 120)); const got = run(back, lap(-Math.PI / 2 - 1.2, 1.3).reverse(), 300); assert(got.includes("cancel"));
});
