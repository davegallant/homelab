import test from "node:test";
import assert from "node:assert/strict";
import { ROADS, ground } from "./roads.mjs";
import { Cells, bounds } from "./landmarks.mjs";
import { areas, design, NAMES } from "./designs.mjs";
import { build } from "./build.mjs";
import { rotate, ORIGIN as O, SIZE } from "./canvas.mjs";

const castle = rotate(build()), inCastle = (x, z) => x >= O.x && x < O.x + SIZE && z >= O.z && z < O.z + SIZE;
const old = (x, y, z) => (inCastle(x, z) ? castle.cells.get(castle.key(x - O.x, y - O.y, z - O.z))?.block : undefined);
const soft = (b) => !b || /^(air|lantern|.*rail\b)/.test(b), half = (b) => /slab\|/.test(b), tall = (b) => /fence|_wall/.test(b);
// Every height a person can stand at in a column, on the road or on the ground as surveyed
function stands(cells, x, z, high = 75) {
  const g = ground(x, z), top = inCastle(x, z) ? 67 : g && !g.wet && !(g.built && g.y > 100) ? g.y : -1, at = (y) => cells.get(`${x},${y},${z}`) ?? old(x, y, z) ?? (y <= top ? "stone" : undefined), out = [];
  for (let y = 60; y <= high; y++) { const b = at(y); if (!soft(b) && !tall(b) && soft(at(y + 1)) && soft(at(y + 2))) out.push(half(b) ? y + 0.5 : y + 1); } return out;
}
function reaches(cells, [x0, h0, z0], goal, step, high) {
  const seen = new Set([`${x0},${h0},${z0}`]), q = [[x0, h0, z0]]; assert(stands(cells, x0, z0).includes(h0), `cannot start at ${x0},${h0},${z0}: ${stands(cells, x0, z0)}`);
  while (q.length) { const [x, h, z] = q.pop(); if (x === goal[0] && z === goal[1]) return true; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [x + i, z + j]; if (!cells.has(`${k[0]},${Math.floor(h) - 1},${k[1]}`) && !cells.has(`${k[0]},${Math.floor(h)},${k[1]}`) && !cells.has(`${k[0]},${Math.floor(h) + 1},${k[1]}`) && !ground(...k)?.built && !inCastle(...k)) continue; for (const g of stands(cells, ...k, high)) { const id = `${k[0]},${g},${k[1]}`; if (Math.abs(g - h) <= step && !seen.has(id)) { seen.add(id); q.push([k[0], g, k[1]]); } } } }
  return false;
}
const make = (n) => { const c = new Cells(); ROADS[n](c); return c; }, west = make("west"), east = make("east"), coast = make("coast");
test("Colosseum to the village street", () => assert(reaches(west, [-197, 67, -97], [-154, -86], 0.5)));
test("village street to the CN Tower's plaza, stepping over the coaster's rail", () => { assert(reaches(east, [-60, 68, -41], [-16, -41], 1)); assert(reaches(east, [-16, 68, -41], [58, -116], 0.5)); });
test("CN Tower's plaza to the ranch gate, smooth enough to ride", () => assert(reaches(east, [88, 65, -117], [148, -71], 0.5)));
const chateau = make("chateau");
test("ranch gate to Terrasse Dufferin: half steps on the road, whole steps only on the staircase", () => { assert(reaches(chateau, [152, 64, -70], [316, -62], 0.5)); assert(reaches(chateau, [316, 72, -62], [367, -62], 1, 119)); assert(stands(chateau, 367, -62, 119).includes(118)); });
test("shore paths fill the gaps", () => { for (const k of ["-81,63,-649", "-71,63,-649", "-102,63,-672", "-102,63,-674"]) assert(coast.has(k)); });
test("only the castle's rampart gives way", () => {
  for (const c of [west, east, coast, chateau]) for (const k of c.keys()) { const [x, y, z] = k.split(",").map(Number); if (x === O.x || x === O.x + SIZE - 1) continue; const g = ground(x, z), b = old(x, y, z); if (g?.built && !inCastle(x, z) && x !== 368 /* the terrace railing opens */) assert(y > g.y, `${k} ${g.built}`); if (inCastle(x, z) && b && c.get(k) !== b) assert.match(b, /^(cobblestone|lantern|air)/, `${k} ${b}`); }
});
test("each road fits in ticking areas and stands on the survey", () => { for (const n of NAMES.filter((q) => q.startsWith("road-"))) assert(design(n).areas.length <= 4, n); for (const c of [west, east, coast, chateau]) for (const k of c.keys()) { const [x, , z] = k.split(",").map(Number); assert(inCastle(x, z) || ground(x, z), k); } assert(areas(bounds(east)).length <= 4); });
