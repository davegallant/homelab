import test from "node:test";
import assert from "node:assert/strict";
import { FLOOR } from "../pack/scripts/hatches.js";
import { LENGTH, IN, YAW, WAY, SIGNS, STATIONS, MAPS, MAP, NEW, HALL, STUB, at, along, aside, spotAt, local, stop, yawOf, speed, lost, boards, near, pieces, LEG, DARK, ROOM, TOP } from "../pack/scripts/shinkansen.js";
const IDS = Object.keys(STATIONS), STOP = 24, ENDS = [{ a: STOP, name: "Bunker Central" }, { a: LENGTH - STOP, name: "Great Pyramid" }];
import { EXPRESS, STATION } from "./shinkansen.mjs";
import { UNDER } from "./bunker.mjs";
import { sealed, dark, walk, free, open } from "./underground.mjs";

const F = FLOOR + 1, w = new Map(), leaks = [], sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]], floor = (q) => [Math.floor(q.x), F, Math.floor(q.z)], rooms = UNDER.bunker(), base = new Set(rooms.keys());
// Plays every fill in the order it is sent, on top of the bunker
for (const f of Object.values(EXPRESS)) for (const [x1, y1, z1, x2, y2, z2, b] of f().boxes) {
  const each = (g) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) g(x, y, z); }; each((x, y, z) => w.set(`${x},${y},${z}`, b));
  if (open(b)) each((x, y, z) => { for (const [i, j, l] of sides) { const k = `${x + i},${y + j},${z + l}`; if (!w.has(k) && !base.has(k)) leaks.push(`${x},${y},${z} ${b}`); } });
}
test("walls go in before anything is dug, across all pieces", () => assert.deepEqual(leaks.slice(0, 5), []));
test("the finished line is sealed", () => assert.deepEqual(sealed(w, (x, y, z) => base.has(`${x},${y},${z}`)).slice(0, 5), []));
test("no dark spot", () => { const all = new Map([...rooms, ...w]); assert.deepEqual(dark(all).slice(0, 5), []); });
test("the train fits: nothing stands in its way from end to end", () => {
  for (let a = ENDS[0].a - 14; a <= ENDS[1].a + 14; a += 0.5) for (const p of [-1.75, 0, 1.75]) { const q = at(a, p); for (let y = F; y < F + 4; y++) { const k = `${Math.floor(q.x)},${y},${Math.floor(q.z)}`; assert.equal(w.get(k), "air", `${k} at ${a.toFixed()}`); } assert.notEqual(w.get(`${Math.floor(q.x)},${FLOOR},${Math.floor(q.z)}`), "air"); }
});
test("the train fits in every tunnel of its own, which is shut at the end", () => { for (const id of NEW) { for (let e = 1; e < STUB; e += 0.5) for (const p of [-1.75, 0, 1.75]) { const q = spotAt(id, e, p); for (let y = F; y < F + 4; y++) assert.equal(w.get(`${Math.floor(q.x)},${y},${Math.floor(q.z)}`), "air", `${id} ${e}`); } const q = spotAt(id, STUB + 1); assert(!free(w.get(`${Math.floor(q.x)},${F},${Math.floor(q.z)}`))); } });
test("from the bunker to the train on foot, and from end to end", () => {
  const seen = walk(new Map([...rooms, ...w]), [-49, F, -90]); for (const e of ENDS) assert(seen.has(floor(at(e.a, 5)).join()), e.name); });
test("stays clear of the bunker, but for its own way in, and under everything else", () => {
  const was = rooms; let cut = 0; for (const [k, b] of w) { const [x, y, z] = k.split(",").map(Number); assert(y <= 24, k); if (!was.has(k) || was.get(k) === b) continue; cut++; assert(x >= -59 && x <= -58 && z >= -83 && z <= -77, `${k}: ${was.get(k)} -> ${b}`); } assert(cut > 5);
});
test("signs hang on something and face free space", () => { for (const { at: g, block } of SIGNS) { assert.equal(w.get(`${g.x},${g.y},${g.z}`), block); const wall = /wall/.test(block), k = wall ? `${g.x - 1},${g.y},${g.z}` : `${g.x},${g.y - 1},${g.z}`; assert(!free(w.get(k) ?? rooms.get(k)), k); } });
test("the pieces fit the server", () => { for (const [id, f] of Object.entries(EXPRESS)) { const { boxes, areas } = f(); assert(areas.length <= 10); for (const a of areas) assert(((a[2] >> 4) - (a[0] >> 4) + 1) * ((a[3] >> 4) - (a[1] >> 4) + 1) <= 100, id); const has = (x, z) => areas.some((a) => x >= (a[0] >> 4) * 16 && x <= (a[2] >> 4) * 16 + 15 && z >= (a[1] >> 4) * 16 && z <= (a[3] >> 4) * 16 + 15); for (const [x1, , z1, x2, , z2] of boxes) for (const x of [x1, x2]) for (const z of [z1, z2]) assert(has(x, z), `${id}: ${x},${z}`); } });
test("a ride takes under 23 seconds, starts and stops gently, and ends exactly at the stop", () => {
  let v = 0, n = DARK; const run = (road) => { const u = speed(v, road); assert(Math.abs(u - v) < 0.045, `${v} -> ${u}`); v = u; assert(++n < 460); return u; };
  for (let d = 0; d < LEG; ) d += run(Infinity); assert.equal(v, TOP, "at full speed into the dark"); for (let left = LEG; left > 0.01; ) left -= run(left);
  v = TOP; let d = 100; for (n = 0; n < 2000 && v > 0; n++) { v = speed(v, LEG + ROOM - d); d += v; } assert(d >= LEG && d <= LEG + ROOM + 0.1, "it stops where it can still go dark if the far end is late");
});
test("yaw, sides and zones agree", () => {
  const rad = (YAW * Math.PI) / 180; assert(Math.abs(-Math.sin(rad) - WAY[0]) < 1e-9 && Math.abs(Math.cos(rad) - WAY[1]) < 1e-9); const q = at(1234, 5); assert(Math.abs(along(q) - 1234) < 1e-6 && Math.abs(aside(q) - 5) < 1e-6);
  assert(Math.abs(yawOf(WAY) - YAW) < 1e-9);
  for (const id of IDS) { const s = STATIONS[id], c = [s.way[0] * s.side[0] + s.way[1] * s.side[1], Math.hypot(...s.way), Math.hypot(...s.side)]; assert(Math.abs(c[0]) < 1e-9 && Math.abs(c[1] - 1) < 1e-9 && Math.abs(c[2] - 1) < 1e-9); const [e, p] = local(id, spotAt(id, 77, 3)); assert(Math.abs(e - 77) < 1e-6 && Math.abs(p - 3) < 1e-6);
    assert(boards(stop(id, 2.5), id) && !boards(stop(id, 6), id)); for (const o of IDS) assert.equal(near(stop(id, 6), o), id === o); assert.equal(lost(stop(id, 6)), undefined); assert.equal(lost(stop(id)), undefined); assert.equal(lost(spotAt(id, 200)), id); assert.equal(lost({ ...spotAt(id, 200), y: 70 }), undefined); assert.equal(lost(spotAt(id, 200, IN + 3)), undefined); }
  assert.deepEqual([stop("bunker"), stop("pyramid")].map((q) => [q.x, q.z].map((v) => v.toFixed(6))), ENDS.map((e) => [at(e.a).x, at(e.a).z].map((v) => v.toFixed(6))));
});
test("the halls stand apart from the pyramid's hidden shaft", () => { for (const [k, b] of UNDER["exit-pyramid"]()) { const h = STATION("pyramid").get(k); if (h === "air") assert(b === "air" || /lantern/.test(b), `${k} ${b}`); } });
test("every sound the train plays exists and is defined", async () => {
  const { readFileSync, existsSync } = await import("node:fs"), dir = new URL("../guards/pack/", import.meta.url), defs = JSON.parse(readFileSync(new URL("sounds/sound_definitions.json", dir))).sound_definitions, code = readFileSync(new URL("../pack/scripts/shinkansenlife.js", import.meta.url), "utf8");
  for (const s of ["ride", "melody", ...IDS.flatMap((id) => [`welcome_${id}`, `soon_${id}`])]) { const d = defs[`pimp.shinkansen.${s}`]; assert(d, s); assert(existsSync(new URL(`${d.sounds[0].name}.ogg`, dir)), s); assert(code.includes(s.split("_")[0])); }
});
test("the land for a ride is loaded in pieces the server allows, and they cover both legs", () => {
  for (const id of IDS) { const all = pieces(id); assert(all.length <= 5); for (const [x1, z1, x2, z2] of all) assert(((x2 >> 4) - (x1 >> 4) + 1) * ((z2 >> 4) - (z1 >> 4) + 1) <= 100); for (let e = 0; e <= STUB; e++) for (const p of [-IN, IN]) { const q = spotAt(id, e, p); assert(all.some(([x1, z1, x2, z2]) => q.x >= x1 && q.x <= x2 + 1 && q.z >= z1 && q.z <= z2 + 1), `${id} ${e}`); } }
});
test("every ride has words for how to get off: without them the game shows their name", async () => {
  const { readFileSync, readdirSync } = await import("node:fs"), dir = new URL("../pack/entities/", import.meta.url), lang = readFileSync(new URL("../guards/pack/texts/en_US.lang", import.meta.url), "utf8");
  const rides = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"))["minecraft:entity"]).filter((e) => e.components["minecraft:rideable"]).map((e) => e.description.identifier); assert(rides.length >= 4);
  for (const id of rides) for (const v of ["", "console.", "scheme."]) assert(lang.includes(`\naction.hint.exit.${v}${id}=`), `${v}${id}`);
});
test("the world asks for the version of the resource pack that is there: the server ignores any other", async () => {
  const { readFileSync } = await import("node:fs"), read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")), { header, modules } = read("guards/pack/manifest.json");
  assert.deepEqual(read("files/world_resource_packs.json"), [{ pack_id: header.uuid, version: header.version }]); assert.deepEqual(modules[0].version, header.version);
});
test("no two stations share a block, but for the main line's own ends", () => { const own = new Map(); for (const id of IDS) for (const k of STATION(id).keys()) { assert(!own.has(k), `${k}: ${own.get(k)} and ${id}`); own.set(k, id); } });
test("every line map hangs on a wall, with nothing in front of it", () => {
  const all = new Map([...rooms, ...w, ...Object.keys(UNDER).filter((n) => n !== "bunker").flatMap((n) => [...UNDER[n]()])]), wall = (b) => b !== undefined && !open(b); assert.deepEqual(IDS.filter((id) => !MAPS.some((m) => m.station === id)), []);
  for (const { station, at: q, yaw } of MAPS) { const r = (yaw * Math.PI) / 180, out = [-Math.sin(r), Math.cos(r)], along = [out[1], -out[0]], cell = (u, v, d) => all.get(`${Math.floor(q.x + u * along[0] + d * out[0])},${Math.floor(q.y + v)},${Math.floor(q.z + u * along[1] + d * out[1])}`);
    for (let u = -MAP.wide / 2; u <= MAP.wide / 2; u += 0.5) for (const v of [0.2, 1.5, 3, MAP.high - 0.1]) { assert([-0.6, -1.4].some((d) => wall(cell(u, v, d))), `${station}: no wall at ${u}, ${v}`); for (const d of [0.1, 0.5, 1.5]) assert(/^air/.test(cell(u, v, d)), `${station}: ${cell(u, v, d)} in front at ${u}, ${v}, ${d}`); } }
});
test("there is a picture of the line map for each station, and the panel knows them all", async () => {
  const { existsSync, readFileSync } = await import("node:fs"), read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")); for (const id of IDS) assert(existsSync(new URL(`../guards/pack/textures/entity/linemap/${id}.png`, import.meta.url)), id);
  assert.deepEqual(read("pack/entities/linemap.json")["minecraft:entity"].description.properties["pimp:station"].range, [0, IDS.length - 1]); assert.deepEqual(read("guards/pack/render_controllers/linemap.render_controllers.json").render_controllers["controller.render.pimp.linemap"].arrays.textures["Array.maps"], IDS.map((id) => `Texture.${id}`));
});
