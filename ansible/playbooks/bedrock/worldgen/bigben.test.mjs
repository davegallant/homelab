import test from "node:test";
import assert from "node:assert/strict";
import { each, floating, nearby, onFoot, rebuilds } from "./gridcheck.mjs";
import { bigben, SITE, HALL, SPINE, VICTORIA, LOBBY, BELFRY, BANK, LOW, WATER } from "./bigben.mjs";
import { GROUND as G, TOWER, FACE, HAND, HUB, CELLS, cellAt, clock, hands, struck, strikes, CHIME } from "../pack/scripts/bigben.js";
import { HATCHES } from "../pack/scripts/hatches.js";
const design = bigben(), { boxes, get, bounds, view, look, from: [FX, , FZ] } = design;
const open = (b) => /^(air|lantern|red_carpet)/.test(b), solid = (b) => b && !open(b) && !/^(water|iron_bars|iron_chain|bell|white_candle)|glass|wall$|fence|green_carpet/.test(b);
const seen = onFoot(get, [Math.floor(view[0]), 1, Math.floor(view[2])], { open, solid }), near = nearby(seen);
test("on foot from the far bank over the bridge to every room", () => { const X = (HALL[0] + HALL[2]) / 2, M = (SPINE[0] + SPINE[2]) / 2;
  for (const [what, x, f, z] of [["the bridge", -238, 1, 611], ["the yard", X, 1, 625], ["the terrace", -249, 1, 682], ["Westminster Hall", X, 1, 660], ["its steps", X, 2, 682], ["St Stephen's Hall", -287, 1, 682], ["the Central Lobby", LOBBY.x + 3, 1, LOBBY.z], ["the floor of the Commons", M, 1, 662], ["the Lords", M, 1, 700], ["the Speaker's lobby", M, 1, 640], ["the library", -259, 1, 660], ["the dining room", -259, 1, 710], ["the Royal Gallery", -285, 1, 700], ["the Victoria Tower", VICTORIA.x, 1, VICTORIA.z], ["the garden", -284, 1, 660], ["the foot of the clock tower", TOWER.x + 6, 1, TOWER.z]]) assert(near(x, f, z), what); });
test("up the stairs without a jump, past the dials, to the bells", () => { for (const h of [20, 40, 60, 70]) assert([...seen].some((k) => { const [x, f, z] = k.split(",").map(Number); return Math.abs(f - h) <= 1 && Math.max(Math.abs(x - TOWER.x), Math.abs(z - TOWER.z)) <= 6; }), `stair at ${h}`); for (const [i, j] of [[5, 0], [0, 5], [-5, 0], [0, -5], [4, 3]]) assert(near(TOWER.x + i, BELFRY + 1, TOWER.z + j), `belfry ${i} ${j}`); });
test("nobody can walk off the belfry", () => { for (const k of seen) { const [x, f, z] = k.split(",").map(Number); if (f >= BELFRY) assert(Math.max(Math.abs(x - TOWER.x), Math.abs(z - TOWER.z)) <= 7, k); } });
test("the dials show the time, the right way round on all four sides", () => {
  assert.deepEqual(clock(0), { hour: 6, minute: 0 }); assert.deepEqual(clock(6000), { hour: 12, minute: 0 }); assert.deepEqual(clock(18500), { hour: 0, minute: 30 });
  const three = hands({ hour: 15, minute: 0 }); assert(three.has("3,0") && three.has("0,5") && !three.has("-3,0") && !three.has("0,-3")); const half = hands({ hour: 6, minute: 30 }); assert(half.has("0,-5") && !half.has("0,3"));
  for (const t of [0, 3300, 7777, 15000, 23000]) for (const k of hands(clock(t))) assert(CELLS.some((q) => q.join() === k), `${t}: ${k} is off the dial`);
  const at = hands(clock(4200)); for (let s = 0; s < 4; s++) for (const [u, v] of CELLS) { const q = cellAt(s, u, v); assert.equal(get(q.x, q.y - G, q.z), !u && !v ? HUB : at.has(`${u},${v}`) ? HAND : FACE, `${s} ${u} ${v}`); }
  // Three o'clock is to the right of somebody who looks at the dial: east from the south, south from the west
  assert(cellAt(0, 3, 0).x > TOWER.x && cellAt(0, 0, 0).z > TOWER.z); assert(cellAt(1, 3, 0).z > TOWER.z && cellAt(1, 0, 0).x < TOWER.x); assert(cellAt(2, 3, 0).x < TOWER.x && cellAt(2, 0, 0).z < TOWER.z); assert(cellAt(3, 3, 0).z < TOWER.z && cellAt(3, 0, 0).x > TOWER.x);
});
test("it strikes on the hour, but not after a night's sleep", () => { assert(struck(5990, 6010)); assert(struck(17995, 18000)); assert(!struck(6010, 6030)); assert(!struck(undefined, 6000)); assert(!struck(13000, 23990)); assert(struck(23990, 10) === (Math.floor(29990 / 1000) % 24 !== 6)); assert.deepEqual([strikes(0), strikes(12), strikes(15)], [12, 12, 3]); assert.equal(CHIME.length, 16); assert(CHIME.at(-1)[0] + 40 + 12 * 32 < 1000, "done before the next hour"); });
test("the clock leaves the glass alone everywhere else", () => { const n = new Set([0, 1, 2, 3].flatMap((s) => CELLS.map(([u, v]) => Object.values(cellAt(s, u, v)).join()))); assert.equal(n.size, 4 * CELLS.length); });
test("nothing floats", () => assert.deepEqual(floating(design).slice(0, 8), []));
test("lanterns, carpets, candles and bells have something to hold them, and the river stays in its bed", () => { const bad = []; each(design, (n, x, f, z) => { const under = get(x, f - 1, z), over = get(x, f + 1, z), firm = (b) => b === "" || solid(b) || /wall$|fence|bars/.test(b);
  if (/hanging=true|^bell/.test(n) && !solid(over) && !/chain/.test(over)) bad.push(`${n} ${x} ${f} ${z}`); if (/hanging=false|bottom|carpet|candle/.test(n) && !firm(under)) bad.push(`${n} ${x} ${f} ${z}`); if (n === "water") for (const [i, q, j] of [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const b = get(x + i, f + q, z + j); if (b !== "water" && !solid(b)) bad.push(`water ${x} ${f} ${z}`); } }, [FX, LOW, FZ]); assert.deepEqual(bad.slice(0, 8), []); });
test("people can get out of the river", () => { assert(WATER >= -2); assert(BANK.every((x) => get(x, WATER, 680) === "water")); });
test("rooms are light enough to keep monsters out", () => {
  const light = new Map(), rings = Array.from({ length: 16 }, () => []), key = (x, f, z) => `${x},${f},${z}`; each(design, (n, x, f, z) => { if (/^(sea_lantern|lantern)/.test(n)) { light.set(key(x, f, z), 15); rings[15].push([x, f, z]); } }, [FX, LOW, FZ]);
  for (let v = 15; v > 1; v--) for (const [x, f, z] of rings[v]) for (const [i, j, l] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const b = get(x + i, f + j, z + l), k = key(x + i, f + j, z + l); if (!b || (solid(b) && !/stairs|slab/.test(b)) || (light.get(k) ?? 0) >= v - 1) continue; light.set(k, v - 1); rings[v - 1].push([x + i, f + j, z + l]); }
  const roofed = (x, f, z) => { for (let q = f + 2; q < 125; q++) if (solid(get(x, q, z)) && !/leaves/.test(get(x, q, z))) return true; return false; }, dark = [...seen].filter((k) => { const [x, f, z] = k.split(",").map(Number); return roofed(x, Math.ceil(f), z) && (light.get(key(x, Math.ceil(f), z)) ?? 0) < 1; }); assert.deepEqual(dark.slice(0, 8), [], `${dark.length} dark places`);
});
test("the hidden way matches the floor of the Victoria Tower", () => { const { lift, drop, floor, button } = HATCHES.bigben; for (const q of [lift, drop]) { assert.equal(q.y, G); assert.equal(get(q.x, 0, q.z), floor); assert(near(q.x, 1, q.z, 0)); } assert.equal(get(button.x, 1, button.z), "air"); });
test("the view is over the river to the clock", () => { assert.equal(get(Math.floor(view[0]), 1, Math.floor(view[2])), "air"); assert.equal(look[0], TOWER.x); });
test("fits the site", () => { assert(bounds.min[0] >= SITE.x1 && bounds.max[2] <= SITE.z2 && boxes.length < 20000); });
test("boxes rebuild every block", () => assert(rebuilds(design)));
