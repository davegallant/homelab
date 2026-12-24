import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHAFT, STOPS } from "../pack/scripts/tower.js";
import { SPOTS } from "../pack/scripts/spots.js";
import { LANDMARKS, boxes, bounds } from "./landmarks.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { machupicchu } from "./machupicchu.mjs";
import { pisa } from "./pisa.mjs";
import { northpole } from "./northpole.mjs";
import { concert } from "./concert.mjs";
import { bigben } from "./bigben.mjs";
import { tajmahal } from "./tajmahal.mjs";
import { greatwall } from "./greatwall.mjs";
import { himeji } from "./himeji.mjs";
import { eiffel } from "./eiffel.mjs";
import { petra } from "./petra.mjs";
import { niagara } from "./niagara.mjs";
import { kruger } from "./kruger.mjs";
import { lodge } from "./lodge.mjs";
import { liberty } from "./liberty.mjs";
import { pyramid } from "./pyramid.mjs";
import { BOXES } from "../pack/scripts/crab.js";
import { weight, trailMap, key, STRUCTURES } from "../pack/scripts/fuji.js";

const solid = (b) => b && !/^(air|lantern)/.test(b), list = Object.entries(LANDMARKS);
for (const [id, { cells, view, onFuji }] of list) {
  // On the mountain each gate has its own stone footing
  test(`${id}: nothing floats`, () => {
    const all = new Set([...cells].filter(([, b]) => solid(b)).map(([k]) => k)), low = bounds(cells).min[1], seen = new Set([...all].filter((k) => (onFuji ? cells.get(k) === "stone" : +k.split(",")[1] === low))), q = [...seen];
    while (q.length) { const [x, y, z] = q.pop().split(",").map(Number); for (const n of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]].map(String)) if (all.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
    assert.equal(all.size - seen.size, 0);
  });
  test(`${id}: stays off Mount Fuji, the crab claw and the other landmarks`, () => {
    const crab = (x, z) => BOXES.some(([x1, , z1, x2, , z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);
    for (const k of cells.keys()) { const [x, , z] = k.split(",").map(Number); if (onFuji) { assert((trailMap.get(key(x, z))?.d ?? 9) > 2.1 || cells.get(k) === "air", k); assert(!STRUCTURES.has(k), k); } else assert.equal(weight(x, z), 0, k);
      assert(!crab(x, z), k); for (const [o, l] of list) if (o !== id) assert(!l.cells.has(k), `${k} ${o}`); }
  });
  test(`${id}: boxes rebuild every block within the fill and ticking area limits`, () => {
    const got = new Map(); for (const [x1, y1, z1, x2, y2, z2, b] of boxes(cells)) { assert((x2 - x1 + 1) * (y2 - y1 + 1) * (z2 - z1 + 1) <= 32768); for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) got.set(`${x},${y},${z}`, b); }
    assert.equal(got.size, cells.size); for (const [k, b] of cells) assert.equal(got.get(k), b);
    const { min, max } = bounds(cells), ch = (i) => Math.floor(max[i] / 16) - Math.floor(min[i] / 16) + 1; assert(ch(0) * ch(2) <= 100);
  });
  test(`${id}: the viewing spot is clear`, () => { const [x, y, z] = view.map(Math.floor); for (const h of [0, 1]) assert(!solid(cells.get(`${x},${y + h},${z}`))); });
}
test("inari: the path can be walked from Fuji's trail to the crab claw without jumping", () => {
  const { cells, path } = LANDMARKS.inari, at = (x, y, z) => cells.get(`${x},${y},${z}`), half = (b) => /slab/.test(b ?? "");
  const stand = (x, z, near) => { const out = []; for (let y = Math.floor(near) - 3; y <= near + 2; y++) { const b = at(x, y, z); if (solid(b) && !solid(at(x, y + 1, z)) && !solid(at(x, y + 2, z))) out.push(half(b) ? y + 0.5 : y + 1); } return out; };
  const first = path.findIndex(([x, z]) => stand(Math.round(x), Math.round(z), 146).length), [x0, z0, y0] = path[first]; assert(first <= 5, `starts ${first} blocks from the trail`);
  const seen = new Set(), q = [[Math.round(x0), Math.round(z0), stand(Math.round(x0), Math.round(z0), y0)[0]]]; let low = 999, north = 999;
  while (q.length) { const [x, z, h] = q.pop(); if (h < low) low = h; north = Math.min(north, z); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const g of stand(x + a, z + b, h)) { const k = `${x + a},${z + b},${g}`; if (Math.abs(g - h) <= 0.5 && !seen.has(k)) { seen.add(k); q.push([x + a, z + b, g]); } } }
  assert.equal(low, 64); assert.equal(north, -647);
});
test("every CN Tower elevator stop opens into a room people can walk around", () => {
  const { cells } = LANDMARKS.cntower, at = (x, y, z) => cells.get(`${x},${y},${z}`), inCab = (x, z) => x >= SHAFT.x1 && x <= SHAFT.x2 && z >= SHAFT.z1 && z <= SHAFT.z2;
  for (const { name, y } of STOPS) { const start = [SHAFT.x1 + 1, SHAFT.z1 + 1], seen = new Set([String(start)]), q = [start]; let out = 0;
    while (q.length) { const [x, z] = q.pop(); if (!inCab(x, z)) out++; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [x + i, z + j]; if (seen.has(String(n)) || (!inCab(...n) && !solid(at(n[0], y, n[1]))) || solid(at(n[0], y + 1, n[1])) || solid(at(n[0], y + 2, n[1]))) continue; seen.add(String(n)); q.push(n); } }
    assert(out > 100, `${name}: only ${out} blocks of floor outside the cab`); }
});
test("every labelled landmark has a safe place to teleport to", () => {
  const labels = [...readFileSync(new URL("../pack/scripts/signpoints.js", import.meta.url), "utf8").matchAll(/^ {2}(\w+): \{ at:/gm)].map((m) => m[1]).filter((k) => k !== "fuji"); // Fuji's trail and summit are in features.js
  assert.deepEqual(Object.keys(SPOTS).sort(), labels.sort());
  const all = { ...LANDMARKS, colosseum: colosseum(), palace: palace(), frontenac: frontenac(), pyramid: pyramid(), liberty: liberty(), machupicchu: machupicchu(), pisa: pisa(), bigben: bigben(), tajmahal: tajmahal(), greatwall: greatwall(), himeji: himeji(), northpole: northpole(), concert: concert(), eiffel: eiffel(), petra: petra(), niagara: niagara(), kruger: kruger(), lodge: lodge() };
  for (const [id, { at, look }] of Object.entries(SPOTS)) {
    const cells = all[id === "edgewalk" ? "cntower" : id].cells, [x, y, z] = [at.x, at.y, at.z].map(Math.floor);
    for (const h of [0, 1]) assert(!solid(cells.get(`${x},${y + h},${z}`)), `${id} is blocked`);
    if (id === "edgewalk") for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, -1]]) assert(solid(cells.get(`${x + a},${y - 1},${z + b}`)), "the ledge ends too soon");
    else assert.deepEqual([[at.x, at.y, at.z], [look.x, look.y, look.z]], [all[id].view, all[id].look]);
  }
});
