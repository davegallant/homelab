import test from "node:test";
import assert from "node:assert/strict";
import { GOALS, TRAILS, reached, fresh, earned } from "../pack/scripts/passport.js";
import { RACES, COUNT, LONGEST, Run, enter, top, secs } from "../pack/scripts/races.js";
import { HUNTS, CHESTS, open, wanted } from "../pack/scripts/hunts.js";
import { SPOTS } from "../pack/scripts/spots.js";
import { SEAT } from "../pack/scripts/colosseum.js";
import { VIEW, CELLS, BOXES } from "../pack/scripts/crab.js";
import { TRAIL, STRUCTURES, column, trailMap, key } from "../pack/scripts/fuji.js";
import { ORIGIN as PO, GROUND as PG } from "../pack/scripts/pyramid.js";
import { LANDMARKS } from "./landmarks.mjs";
import { build } from "./build.mjs";
import { rotate, ORIGIN } from "./canvas.mjs";
import { pyramid, climb } from "./pyramid.mjs";
import { machupicchu, TRAILS as PATHS } from "./machupicchu.mjs";
import { greatwall } from "./greatwall.mjs";
import { design } from "./designs.mjs";

// A landmark's blocks by place. The castle, the claw, Fuji and the pyramid keep theirs in their own ways
const giza = pyramid(), MODELS = {
  castle: new Map([...rotate(build()).cells.values()].map((q) => [`${q.x + ORIGIN.x},${q.y + ORIGIN.y},${q.z + ORIGIN.z}`, q.block])),
  claw: { get: (k) => { const [x, y, z] = k.split(",").map(Number); return CELLS.get(k) ?? BOXES.findLast(([a, b, c, d, e, f]) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f)?.[6]; } },
  fuji: { get: (k) => { const [x, y, z] = k.split(",").map(Number); return STRUCTURES.get(k) ?? (y <= column(x, z).y ? "stone" : undefined); } },
  pyramid: { get: (k) => { const [x, y, z] = k.split(",").map(Number); return giza.get(x - PO.x, y - PG, z - PO.z) || undefined; } },
}, WHOLE = new Map(), model = (id) => MODELS[id] ?? LANDMARKS[id]?.cells ?? WHOLE.get(id) ?? WHOLE.set(id, cells(id)).get(id);
function cells(id) { const { boxes } = design(id), last = (x, y, z) => boxes.findLast(([a, b, c, d, e, f]) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f)?.[6]; return { get: (k) => last(...k.split(",").map(Number)) }; }
const soft = (b) => b === undefined || /^(air|light_block|lantern|.*carpet|.*torch|snow_layer|.*button|.*candle)/.test(b), stands = (m, [x, y, z]) => { const under = m.get(`${x},${y - 1},${z}`); return !soft(under) && !/water|fence|_wall|bars/.test(under) && soft(m.get(`${x},${y},${z}`)) && soft(m.get(`${x},${y + 1},${z}`)); };
const spots = (g) => (Array.isArray(g.at[0]) ? g.at : [g.at]), mid = ([x, y, z]) => ({ x: x + 0.5, y, z: z + 0.5 });

for (const g of GOALS) test(`passport: ${g.name} has a place to stand on`, () => {
  assert(/^[A-Z].*[.!?]$/.test(g.hint)); for (const [x, y, z] of spots(g)) { if (g.id === "torii") { assert.equal(model("torii").get(`${x},${y},${z}`), undefined, "open water below the gate"); continue; }
    let ok = 0; for (let a = -g.r; a <= g.r; a++) for (let b = -g.r; b <= g.r; b++) for (let c = -1; c <= 1; c++) if (reached(g, mid([x + a, y + c, z + b])) && stands(model(g.id), [x + a, y + c, z + b])) ok++; assert(ok >= 3, `${ok} places at ${x} ${y} ${z}`); }
});
test("no teleport puts anybody inside a goal", () => { for (const l of [...Object.values(SPOTS).map((s) => s.at), SEAT, VIEW, { x: -152.5, y: 68, z: -173.5 }]) assert.deepEqual(fresh(l, []), []); assert.equal(new Set(GOALS.map((g) => g.id)).size, GOALS.length); });
test("stamps come once, and trails stay", () => {
  const g = GOALS[5]; assert.deepEqual(fresh(mid(g.at), []), [g.id]); assert.deepEqual(fresh(mid(g.at), [g.id]), []);
  const ids = GOALS.map((q) => q.id); assert.deepEqual(earned(ids.slice(0, 5), []), []); assert.deepEqual(earned(ids.slice(0, 6), []), ["stars"]); assert.deepEqual(earned(ids.slice(0, 12), ["stars"]), ["hearts"]); assert.deepEqual(earned(ids, ["stars", "hearts"]), ["gold"]); assert.deepEqual(earned(ids, TRAILS.map((t) => t.id)), []);
});
// Runs a race along points at a child's speed
function run(race, points, each = 0.55) { const r = new Run(race, 0); let now = 0, at = mid(race.start); for (; now <= COUNT; now += 2) r.update(at, now); assert(r.going); for (const q of points) for (;;) { const d = [q.x - at.x, q.y - at.y, q.z - at.z], l = Math.hypot(...d); at = l <= each ? q : { x: at.x + (d[0] / l) * each, y: at.y + (d[1] / l) * each, z: at.z + (d[2] / l) * each }; now += 2; const w = r.update(at, now); if (w?.ticks || w?.off) return w; if (l <= each) break; } return { stuck: r.next }; }
const WAYS = { // the paths themselves, as the landmarks' own files build them; feet a block above
  huayna: () => PATHS.at(-1).map(([x, z, h]) => mid([x, h + 1, z])), fuji: () => TRAIL.slice(20).map(([x, z, h]) => mid([x, h + 1, z])), wall: () => greatwall().pts.map((p) => mid([p.x, p.h + 1, p.z])),
  pyramid: () => [...climb().steps.map(([, [x, z], k]) => mid([PO.x + x, PG + k + 1, PO.z + z])), mid([PO.x, 209, PO.z])], pisa: () => RACES[0].via.concat([RACES[0].end]).map(mid),
};
for (const r of RACES) {
  test(`race ${r.name}: the path passes every checkpoint, in time`, () => { const w = run(r, WAYS[r.id]()); assert(w.ticks > 240 && w.ticks < LONGEST, JSON.stringify(w)); });
  test(`race ${r.name}: the start is free ground, away from where people arrive`, () => { const m = model({ huayna: "machupicchu", wall: "greatwall" }[r.id] ?? r.id); if (r.id !== "fuji") assert(stands(m, r.start) || stands(m, [r.start[0], r.start[1] - 1, r.start[2]]), m.get(r.start.join())); else assert(Math.abs(column(r.start[0], r.start[2]).y + 1 - r.start[1]) <= 1 && trailMap.get(key(r.start[0], r.start[2]))); for (const s of Object.values(SPOTS)) assert(Math.hypot(s.at.x - r.start[0], s.at.z - r.start[2]) > 4); });
  if (r.id !== "pisa") test(`race ${r.name}: straight to the end does not count`, () => { const w = run(r, [mid(r.end)]); assert(!w.ticks, JSON.stringify(w)); }); // the tower has only its stair
}
test("flying, riding, teleports and an early start end a race", () => {
  const r = RACES[1], s = mid(r.start), go = () => { const q = new Run(r, 0); for (let t = 0; t <= COUNT; t += 2) q.update(s, t); return q; };
  assert(go().update(s, 70, { flying: true }).off); assert(go().update(s, 70, { riding: true }).off); assert(go().update({ ...s, x: s.x + 40 }, 70).off); assert(go().update(s, COUNT + LONGEST + 2).off); const q = new Run(r, 0); assert.equal(q.update(s, 2), "count"); assert(q.update({ ...s, x: s.x + 5 }, 4).off);
});
test("the board keeps one best time for each, fastest first", () => {
  let b = []; const add = (id, ticks) => { const e = enter(b, { id, name: id, ticks }); b = e.board; return e; }; assert(add("a", 300).first); const c = add("b", 400); assert(c.record && !c.first); assert(!add("a", 350).record); assert(add("b", 200).first); assert.deepEqual(b.map((q) => [q.id, q.ticks]), [["b", 200], ["a", 300]]);
  assert.equal(secs(1230), "1:01.5"); assert.equal(secs(250), "12.5 s"); assert.match(top(b), /1\. b  10\.0 s/); assert.match(top([]), /Nobody/);
});
const WHERE = { kings: ["castle", "palace", "ranch", "colosseum", "cntower"], pearl: ["claw", "fuji", "himeji", "tajmahal", "greatwall"], compass: ["pisa", "machupicchu", "frontenac", "pyramid", "liberty"] };
for (const h of HUNTS) test(`hunt ${h.name}: each chest stands in a free corner`, () => {
  assert.equal(h.steps.length, 5); h.steps.forEach(({ at: [x, y, z] }, i) => { const m = model(WHERE[h.id][i]), wall = (a, b) => !soft(m.get(`${x + a},${y},${z + b}`)), what = `${WHERE[h.id][i]} ${x} ${y} ${z}`;
    assert(stands(m, [x, y, z]), `${what}: ${m.get(`${x},${y - 1},${z}`)} ${m.get(`${x},${y},${z}`)} ${m.get(`${x},${y + 1},${z}`)}`); assert([undefined, "air"].includes(m.get(`${x},${y},${z}`)), what); assert((wall(1, 0) || wall(-1, 0)) && (wall(0, 1) || wall(0, -1)), `${what} is no corner`);
    assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => stands(m, [x + a, y, z + b])), `${what} cannot be reached`); });
});
test("two children hunt at once, each on their own step", () => {
  assert.equal(CHESTS.size, 15); const k = (h, i) => HUNTS[h].steps[i].at.join(); assert.equal(open("1,2,3", {}), undefined); assert.equal(open(k(0, 0), {}).say, "new");
  let a = { kings: 0 }, b = { kings: 0, pearl: 3 }; a = open(k(0, 0), a).mine; assert.deepEqual(a, { kings: 1 }); assert.equal(open(k(0, 0), a).say, "again"); assert.equal(open(k(0, 1), b).say, "early"); assert.equal(open(k(0, 0), b).say, "next"); assert.equal(b.kings, 0);
  for (let i = 1; i < 5; i++) { const r = open(k(0, i), a); assert.equal(r.say, i === 4 ? "won" : "next"); a = r.mine; } assert.deepEqual(wanted(a), []); assert.equal(wanted(b).length, 2);
});
