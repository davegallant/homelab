import test from "node:test";
import assert from "node:assert/strict";
import { FLOOR, HATCHES } from "../pack/scripts/hatches.js";
import { cone, column, trailMap, streamMap, lakeD, STRUCTURES, key } from "../pack/scripts/fuji.js";
import { CELLS, BOXES } from "../pack/scripts/crab.js";
import { ROOMS, exit, everything, UNDER, shrine } from "./bunker.mjs";
import { design } from "./designs.mjs";
import { Cells, LANDMARKS } from "./landmarks.mjs";
import { build } from "./build.mjs";
import { rotate, ORIGIN } from "./canvas.mjs";
import { colosseum } from "./colosseum.mjs";
import { palace } from "./palace.mjs";
import { frontenac } from "./frontenac.mjs";
import { machupicchu } from "./machupicchu.mjs";
import { pisa } from "./pisa.mjs";
import { bigben } from "./bigben.mjs";
import { tajmahal } from "./tajmahal.mjs";
import { greatwall } from "./greatwall.mjs";
import { himeji } from "./himeji.mjs";
import { eiffel } from "./eiffel.mjs";
import { petra } from "./petra.mjs";
import { niagara } from "./niagara.mjs";
import { kruger } from "./kruger.mjs";
import { lodge } from "./lodge.mjs";
import { pyramid } from "./pyramid.mjs";
import { GROUND as PG, ORIGIN as PO } from "../pack/scripts/pyramid.js";
import { stop, STATIONS } from "../pack/scripts/shinkansen.js";
import { sealed, dark, walk, at, free } from "./underground.mjs";

const castle = new Map([...rotate(build()).cells.values()].map((q) => [`${q.x + ORIGIN.x},${q.y + ORIGIN.y},${q.z + ORIGIN.z}`, q.block]));
const crab = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return CELLS.get(k) ?? BOXES.findLast(([a, b, c, d, e, f]) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f)?.[6]; } };
const giza = pyramid(), tomb = { get: (k) => { const [x, y, z] = k.split(",").map(Number); return giza.get(x - PO.x, y - PG, z - PO.z) || undefined; } };
const PLATFORM = Object.fromEntries(Object.keys(STATIONS).map((id) => { const q = stop(id, 5); return [id, { x: Math.floor(q.x), z: Math.floor(q.z) }]; }));
const MODELS = { pyramid: tomb, machupicchu: machupicchu().cells, pisa: pisa().cells, bigben: bigben().cells, tajmahal: tajmahal().cells, greatwall: greatwall().cells, himeji: himeji().cells, eiffel: eiffel().cells, petra: petra().cells, niagara: niagara().cells, kruger: kruger().cells, lodge: lodge().cells, bunker: castle, claw: crab, colosseum: colosseum().cells, cntower: LANDMARKS.cntower.cells, ranch: LANDMARKS.ranch.cells, chateau: frontenac().cells, palace: palace().cells, fuji: shrine(new Cells()) };
const all = everything(), F = FLOOR + 1, ids = Object.keys(HATCHES);

test("every station has a hidden exit", () => assert.deepEqual(ids.sort(), Object.keys(PLATFORM).sort()));
for (const [id, h] of Object.entries(HATCHES)) {
  const model = MODELS[id], own = exit(new Cells(), id);
  test(`${id}: the hatch matches the floor`, () => {
    assert.deepEqual([h.drop.x - h.lift.x, h.drop.y - h.lift.y, h.drop.z - h.lift.z], [2, 0, 0]);
    for (const q of [h.lift, h.drop]) { assert.equal(at(model, q.x, q.y, q.z), h.floor); assert.equal(at(own, q.x, q.y, q.z), h.floor); for (const j of [1, 2]) assert.equal(at(model, q.x, q.y + j, q.z), "air"); assert([[0, 1], [0, -1]].some(([i, l]) => at(model, q.x + i, q.y + 1, q.z + l) === "air" && !free(at(model, q.x + i, q.y, q.z + l)))); }
    if (id !== "fuji") { assert.equal(at(model, h.button.x, h.button.y, h.button.z), "air"); assert(!free(at(model, h.button.x, h.button.y - 1, h.button.z)) && at(model, h.button.x, h.button.y - 1, h.button.z)); }
    assert.match(at(own, h.button.x, h.button.y, h.button.z), /_button\|/);
  });
  test(`${id}: only cuts solid ground`, () => {
    if (id === "fuji") return;
    for (const k of own.keys()) { const y = +k.split(",")[1], b = model.get(k); if (y < 48 || y > h.lift.y) continue; assert(!b || !/air|water|redstone|piston|stairs|slab|chest|barrel|carpet|lantern|rail|door/.test(b), `${k} is ${b}`); const c = castle.get(k); if (id !== "bunker") assert(!c, `${k} is the castle's ${c}`); }
  });
  test(`${id}: lift and drop`, () => {
    const { lift: l, drop: d } = h; assert.equal(at(all, l.x, FLOOR, l.z), "soul_sand");
    for (let y = F; y < l.y; y++) { assert.equal(at(all, l.x, y, l.z), "water"); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.match(at(all, l.x + i, y, l.z + j), y < F + 2 ? /^(polished_deepslate|wall_sign)/ : /^polished_deepslate$/); }
    for (const y of [FLOOR, FLOOR - 1, FLOOR - 2]) assert.equal(at(all, d.x, y, d.z), "water"); for (let y = F; y < d.y; y++) assert.equal(at(all, d.x, y, d.z), "air");
    const foot = [d.x, F, d.z + h.side], seen = walk(all, foot), p = PLATFORM[id]; assert(free(at(all, ...foot))); assert(seen.has(`${p.x},${F},${p.z}`), "cannot reach the platform");
    assert(seen.has(`${l.x},${F},${l.z + h.side}`), "cannot reach the lift");
  });
}
test("everything is sealed, but for the way out at each hatch", () => {
  const b = HATCHES.pyramid.button, lid = `${b.x},${b.y},${b.z}`; // it lies in the pyramid's lowest chamber
  const deep = new Map([...all].filter(([k]) => +k.split(",")[1] < 60 && k !== lid)); // above that the shafts run through the landmarks' own ground
  assert.deepEqual(sealed(deep, (x, y, z) => all.has(`${x},${y},${z}`)).slice(0, 5), []);
});
test("no dark spot anywhere below", () => assert.deepEqual(dark(new Map([...all].filter(([k]) => +k.split(",")[1] < 25))).slice(0, 8), []));
test("every room can be reached from the platform and the vault", () => {
  assert.deepEqual(Object.keys(ROOMS).sort(), ["armoury", "bunks", "farm", "lounge", "map", "store"]);
  const d = HATCHES.bunker.drop;
  for (const [x, z] of [[PLATFORM.bunker.x, PLATFORM.bunker.z], [d.x, d.z + HATCHES.bunker.side]]) { const seen = walk(all, [x, F, z]); for (const [id, [x1, z1, x2, z2]] of Object.entries(ROOMS)) { let n = 0; for (let a = x1; a <= x2; a++) for (let b = z1; b <= z2; b++) if (seen.has(`${a},${F},${b}`)) n++; assert(n > 25, `${id}: ${n} from ${x},${z}`); } }
});
test("the shrine stands on the ground, clear of Fuji's trail, stream, lake and huts", () => {
  const c = shrine(new Cells()), h = HATCHES.fuji; for (const k of c.keys()) { const [x, , z] = k.split(",").map(Number); assert((trailMap.get(key(x, z))?.d ?? 9) > 3 && (streamMap.get(key(x, z))?.d ?? 9) > 3 && lakeD(x, z) > 1.2, k); assert(!STRUCTURES.has(k), k); assert(Math.abs(column(x, z).y - h.lift.y) <= 2, `${k}: ground ${column(x, z).y}`); }
});
test("the bunker's sections fit the server", () => { for (const id of Object.keys(UNDER)) { const { boxes, areas } = design(id); assert(areas.length <= 10 && boxes.length); for (const [x1, , z1, x2, , z2] of boxes) assert(areas.some((a) => x1 >= (a[0] >> 4) * 16 && x2 <= (a[2] >> 4) * 16 + 15 && z1 >= (a[1] >> 4) * 16 && z2 <= (a[3] >> 4) * 16 + 15), id); } });
