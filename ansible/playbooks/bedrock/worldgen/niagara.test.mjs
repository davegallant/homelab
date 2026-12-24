import test from "node:test";
import assert from "node:assert/strict";
import { each, floating, nearby, onFoot, rebuilds } from "./gridcheck.mjs";
import { survey } from "./grid.mjs";
import { niagara, SITE, G, DEEP, SHAFT, VIEW, PIER, HOUSES, HOUSE, TOWER, LEDGE, FALL, pool, river } from "./niagara.mjs";
import { TOPW, POOL, APEX, DOCK, LAND, LENGTH, RIDE, DEEP as SPRAY, where, heading, pace, FOOT, BOW, bow, distance } from "../pack/scripts/niagara.js";
import { HATCHES } from "../pack/scripts/hatches.js";
const design = niagara(), { boxes, bounds, view, falls } = design, { ground, wet } = survey("niagara");
const get = (x, y, z) => { const b = design.get(x, y, z); if (b) return b; const g = ground(x, z); return g === undefined ? "" : y > g ? "air" : wet(x, z) && y > 55 ? "water" : "stone"; }; // the land as it is where the design leaves it alone
const open = (b) => /^(air|lantern|poppy|.*tulip|oxeye|allium|.*_carpet)/.test(b), solid = (b) => b && !open(b) && !/^(water|iron_bars|cake|wall_sign)|fence$|_wall$|leaves/.test(b);
const ROCK_X = -580, seen = onFoot(get, view.map(Math.floor), { open, solid }), near = nearby(seen);
test("on foot, without a jump, to everything there is", () => {
  for (const [what, x, y, z] of [["the bridge", -630, G + 1, 718], ["Table Rock", -601, G + 1, 710], ["the falls' edge", -590, G + 1, 697], ["the house over the tunnel", HOUSE.x1 + 2, G + 1, 708], ["the foot of the stairs", SHAFT.x, DEEP + 1, SHAFT.z - 3], ["the viewing place", VIEW.x, DEEP + 1, VIEW.z], ["the gallery's end", -572, DEEP + 1, 647], ["the ledge beside the falls", LEDGE.x1 + 3, LEDGE.y + 1, 699], ["the dock", DOCK.x, POOL + 2, PIER.z1 + 1], ["where the boat lets people off", Math.floor(LAND.x), LAND.y, Math.floor(LAND.z)], ["the Skylon Tower", TOWER.x - 1, G + 1, TOWER.z - 2], ...HOUSES.map((h) => [h.kind, (h.x1 + h.x2) >> 1, G + 1, h.z1 + 2])]) assert(near(x, y, z), what);
});
test("the lifts lead up and down, and let nobody and no water out on the way", () => {
  const shaft = (x, z, a, b, door) => { for (let y = a + 1; y <= b; y++) { assert.equal(get(x, y, z), "water", `${x} ${y} ${z}`); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = get(x + i, y, z + j); assert(j === -1 && y < a + 3 ? /^wall_sign/.test(q) : solid(q), `${x} ${y} ${z}: ${q}`); } } for (const q of [1, 2]) assert.equal(get(x, b + q, z), "air"); };
  shaft(SHAFT.x, SHAFT.z, DEEP, G); assert.equal(get(SHAFT.x, DEEP, SHAFT.z), "soul_sand"); for (const s of [-1, 1]) shaft(TOWER.x + s, TOWER.z, G, TOWER.pod); assert.equal(get(TOWER.x - 1, G, TOWER.z), "soul_sand"); assert.notEqual(get(TOWER.x + 1, G, TOWER.z), "soul_sand");
  assert(near(SHAFT.x, DEEP + 1, SHAFT.z - 2, 0)); assert(near(SHAFT.x, G + 1, SHAFT.z - 1, 0));
});
test("nobody falls far: every walk high up is railed", () => {
  const bad = []; for (const k of seen) { const [x, f, z] = k.split(",").map(Number); if (f !== G + 1 || x > ROCK_X || design.get(x, G, z) === "grass_block" || !design.get(x, G, z)) continue; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (![0, 1].every((q) => open(get(x + i, G + 1 + q, z + j)))) continue; let d = 0; while (d < 6 && !solid(get(x + i, G - d, z + j)) && get(x + i, G - d, z + j) !== "water") d++; if (d >= 6) bad.push(k); } } assert.deepEqual(bad.slice(0, 8), []);
});
test("the falls: from the river all the way down, with water below every falling block", () => {
  assert(falls.length > 80); const at = new Set(falls.map((q) => q.join())), covered = new Set(); for (const [a, b, c, x, y, z, m] of boxes) if (m === FALL) { assert.equal(b, POOL + 1); assert.equal(y, TOPW - 1); for (let u = a; u <= x; u++) for (let w = c; w <= z; w++) { assert(at.has(`${u},${w}`)); covered.add(`${u},${w}`); } } assert.equal(covered.size, at.size);
  for (const [x, z] of falls) { assert.equal(get(x, POOL, z), "water"); for (let y = POOL + 1; y <= TOPW + 1; y++) assert.equal(get(x, y, z), "air", `${x} ${y} ${z}`); }
  for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) if (river(x, z)) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (pool(x + i, z + j)) assert(at.has(`${x + i},${z + j}`) && solid(get(x, TOPW - 1, z)), `the river's edge at ${x} ${z}`);
});
test("no other water can run: it has water or something solid beside and below it", () => {
  const bad = [], at = new Set(falls.map((q) => q.join())); each(design, (n, x, y, z) => { if (n !== "water") return; for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const b = get(x + i, y + j, z + k); if (b !== "water" && !solid(b) && !/_wall$|sign/.test(b) && !(y === TOPW && at.has(`${x + i},${z + k}`))) bad.push(`${x} ${y} ${z}: ${b}`); } }); assert.deepEqual(bad.slice(0, 8), []);
});
test("through each window one sees the falling water, behind glass", () => { const at = new Set(falls.map((q) => q.join())); let n = 0; each(design, (b, x, y, z) => { if (b === "glass" && y === DEEP + 2 && x > -603 && z < 695) { n++; assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at.has(`${x + i},${z + j}`)), `${x} ${z}`); } }); assert(n >= 13, n);
  for (let x = VIEW.x; x > APEX.x; x--) for (const y of [DEEP + 2, DEEP + 3]) assert(/^(air|glass)/.test(get(x, y, VIEW.z)), `${x} ${y}`); });
test("the boat has open water all the way, and comes back to the dock", () => {
  assert(RIDE / 20 < 60, `${RIDE / 20} s`); assert(Math.hypot(where(0).x - DOCK.x - 0.5, where(0).z - DOCK.z - 0.5) < 0.1); assert(pace(0) > 0 && where(SPRAY).x > -593);
  const bad = new Set(), at = new Set(falls.map((q) => q.join())); for (let s = 0; s < LENGTH; s += 0.5) { const p = where(s), a = (heading(s) * Math.PI) / 180, f = [-Math.sin(a), Math.cos(a)]; assert(Math.hypot(where(s + 0.5).x - p.x, where(s + 0.5).z - p.z) < 0.6); let turn = Math.abs(((heading(s + 1) - heading(s) + 540) % 360) - 180); assert(turn < 20, `turns ${turn.toFixed(1)} at ${s}`);
    for (let u = -5.5; u <= 5.5; u += 0.5) for (let v = -2.6; v <= 2.6; v += 0.4) { const x = Math.floor(p.x + f[0] * u - f[1] * v), z = Math.floor(p.z + f[1] * u + f[0] * v); if (get(x, POOL, z) !== "water" || [1, 2, 3, 4, 5].some((q) => get(x, POOL + q, z) !== "air") || at.has(`${x},${z}`)) bad.add(`${x} ${z}: ${get(x, POOL + 1, z)}`); } }
  assert.deepEqual([...bad].slice(0, 12), []);
});
test("mist rises from open water, and the rainbow stands in the air", () => { for (const q of FOOT) { assert.equal(get(q.x, POOL, q.z), "water", JSON.stringify(q)); assert(distance(q) < 50); } let clear = 0; for (let u = 0.05; u < 1; u += 0.05) { const q = bow(2, u); if (get(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z)) === "air") clear++; } assert(clear > 14, clear); });
test("the way to the station is hidden in the ticket house", () => { const { lift, drop, floor, button } = HATCHES.niagara, h = HOUSES.find((q) => q.kind === "tickets"); for (const q of [lift, drop]) { assert.equal(get(q.x, q.y, q.z), floor); assert(near(q.x, q.y + 1, q.z, 0)); assert(q.x > h.x1 && q.x < h.x2 && q.z > h.z1 && q.z < h.z2); } assert.equal(get(button.x, button.y, button.z), "air"); assert(solid(get(button.x, button.y - 1, button.z))); });
test("what hangs or stands is held", () => { const bad = []; each(design, (n, x, y, z) => { const under = get(x, y - 1, z), over = get(x, y + 1, z); if (/hanging=true/.test(n) && !solid(over)) bad.push(`${n} ${x} ${y} ${z}`); if (/hanging=false|carpet|cake/.test(n) && !solid(under) && !/_wall$|fence$/.test(under)) bad.push(`${n} ${x} ${y} ${z}: ${under}`); if (/poppy|tulip|daisy|allium/.test(n) && under !== "grass_block") bad.push(`${n} ${x} ${y} ${z}`); if (n === "gravel" && !solid(under)) bad.push(`${n} ${x} ${y} ${z}`); }); assert.deepEqual(bad.slice(0, 8), []); });
test("nothing floats", () => assert.deepEqual(floating(design).slice(0, 8), []));
test("fits the site and the server", () => assert(bounds.min[0] >= SITE.x1 && bounds.max[0] <= SITE.x2 && bounds.min[2] >= SITE.z1 && bounds.max[2] <= SITE.z2 && boxes.length < 20000, boxes.length));
test("boxes rebuild every block but the falling water", () => assert(rebuilds({ ...design, boxes: boxes.filter((q) => q[6] !== FALL) })));
test("the railings are two high and have no gaps at their corners", () => {
  const bad = [], RAIL = "iron_bars", H = G + 1; for (let x = SITE.x1 + 1; x < SITE.x2; x++) for (let z = 680; z < 726; z++) {
    if (get(x, H, z) === RAIL && x < -579 && !/iron_bars|lantern/.test(get(x, H + 1, z))) bad.push(`low ${x} ${z}`);
    if (!seen.has(`${x},${H},${z}`) || !design.get(x, G, z)) continue; // from each walk, straight or round a corner, the next step is firm ground or a rail
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!open(get(x + i, H, z + j)) || (i && j && (solid(get(x + i, H, z)) || solid(get(x, H, z + j))))) continue; let d = 0; while (open(get(x + i, G - d, z + j)) && d < 9) d++; if (d > 3 && !/wall_sign/.test(get(x + i, H, z + j))) bad.push(`open ${x} ${z}`); }
  }
  assert.deepEqual(bad.slice(0, 8), []);
});
