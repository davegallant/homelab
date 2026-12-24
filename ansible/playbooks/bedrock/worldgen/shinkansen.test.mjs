import test from "node:test";
import assert from "node:assert/strict";
import { FLOOR } from "../pack/scripts/subway.js";
import { ENDS, LENGTH, IN, YAW, WAY, SIGNS, at, along, aside, speed, lost, boards, near, piece, held, PIECE, PIECES, LEG, DARK, WHOLE, ROOM, TOP } from "../pack/scripts/shinkansen.js";
import { EXPRESS, HALLS } from "./shinkansen.mjs";
import { network } from "./subway.mjs";
import { UNDER } from "./bunker.mjs";
import { sealed, dark, walk, free, open } from "./underground.mjs";

const F = FLOOR + 1, w = new Map(), leaks = [], sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]], floor = (q) => [Math.floor(q.x), F, Math.floor(q.z)], base = new Set([...network().keys(), ...UNDER.bunker().cells.keys()]);
// Plays every fill in the order it is sent, on top of the subway
for (const f of Object.values(EXPRESS)) for (const [x1, y1, z1, x2, y2, z2, b] of f().boxes) {
  const each = (g) => { for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) g(x, y, z); }; each((x, y, z) => w.set(`${x},${y},${z}`, b));
  if (open(b)) each((x, y, z) => { for (const [i, j, l] of sides) { const k = `${x + i},${y + j},${z + l}`; if (!w.has(k) && !base.has(k)) leaks.push(`${x},${y},${z} ${b}`); } });
}
test("walls go in before anything is dug, across all pieces", () => assert.deepEqual(leaks.slice(0, 5), []));
test("the finished line is sealed", () => assert.deepEqual(sealed(w, (x, y, z) => base.has(`${x},${y},${z}`)).slice(0, 5), []));
test("no dark spot", () => { const all = new Map([...network(), ...w]); assert.deepEqual(dark(all).slice(0, 5), []); });
test("the train fits: nothing stands in its way from end to end", () => {
  for (let a = ENDS[0].a - 14; a <= ENDS[1].a + 14; a += 0.5) for (const p of [-1.75, 0, 1.75]) { const q = at(a, p); for (let y = F; y < F + 4; y++) { const k = `${Math.floor(q.x)},${y},${Math.floor(q.z)}`; assert.equal(w.get(k), "air", `${k} at ${a.toFixed()}`); } assert.notEqual(w.get(`${Math.floor(q.x)},${FLOOR},${Math.floor(q.z)}`), "air"); }
});
test("from the blue platform to the train on foot, and from end to end", () => {
  const seen = walk(new Map([...network(), ...w]), [-56, F, -80]); for (const e of ENDS) assert(seen.has(floor(at(e.a, 5)).join()), e.name); });
test("stays clear of the subway, but for its own way in, and under everything else", () => {
  const was = network(); let cut = 0; for (const [k, b] of w) { const [x, y, z] = k.split(",").map(Number); assert(y <= 24, k); if (!was.has(k) || was.get(k) === b) continue; cut++; assert(x >= -59 && x <= -58 && z >= -83 && z <= -77, `${k}: ${was.get(k)} -> ${b}`); } assert(cut > 5);
});
test("signs hang on something and face free space", () => { for (const { at: g, block } of SIGNS) { assert.equal(w.get(`${g.x},${g.y},${g.z}`), block); const wall = /wall/.test(block), k = wall ? `${g.x - 1},${g.y},${g.z}` : `${g.x},${g.y - 1},${g.z}`; assert(!free(w.get(k) ?? network().get(k)), k); } });
test("the pieces fit the server", () => { for (const [id, f] of Object.entries(EXPRESS)) { const { boxes, areas } = f(); assert(areas.length <= 10); for (const a of areas) assert(((a[2] >> 4) - (a[0] >> 4) + 1) * ((a[3] >> 4) - (a[1] >> 4) + 1) <= 100, id); const has = (x, z) => areas.some((a) => x >= (a[0] >> 4) * 16 && x <= (a[2] >> 4) * 16 + 15 && z >= (a[1] >> 4) * 16 && z <= (a[3] >> 4) * 16 + 15); for (const [x1, , z1, x2, , z2] of boxes) for (const x of [x1, x2]) for (const z of [z1, z2]) assert(has(x, z), `${id}: ${x},${z}`); } });
test("a ride takes under 25 seconds, starts and stops gently, and ends exactly at the stop", () => {
  let v = 0, n = DARK; const run = (d, end) => { while (d < end - 0.01) { const u = speed(v, WHOLE - d); assert(Math.abs(u - v) < 0.045, `${v} -> ${u}`); v = u; d = Math.min(WHOLE, d + v); assert(++n < 500); } };
  run(0, LEG); assert.equal(v, TOP, "at full speed into the dark"); run(WHOLE - LEG, WHOLE); assert(n < 500, n / 20);
  v = TOP; let d = LEG; for (n = 0; n < 1000 && v > 0; n++) { v = speed(v, LEG + ROOM - d); d += v; } assert(d <= LEG + ROOM + 0.1, "it stops on loaded land if the far end is late");
});
test("yaw, sides and zones agree", () => {
  const rad = (YAW * Math.PI) / 180; assert(Math.abs(-Math.sin(rad) - WAY[0]) < 1e-9 && Math.abs(Math.cos(rad) - WAY[1]) < 1e-9); const q = at(1234, 5); assert(Math.abs(along(q) - 1234) < 1e-6 && Math.abs(aside(q) - 5) < 1e-6);
  ENDS.forEach((e, i) => { assert(boards(at(e.a, 2.5), i) && !boards(at(e.a, 6), i) && near(at(e.a, 6), i) && !near(at(e.a, 6), 1 - i)); assert.equal(lost(at(e.a, 6)), undefined); assert.equal(lost(at(e.a, 0)), undefined); });
  assert.equal(lost(at(500)), 0); assert.equal(lost(at(LENGTH - 500)), 1); assert.equal(lost({ ...at(500), y: 70 }), undefined); assert.equal(lost(at(500, IN + 3)), undefined);
});
test("the halls stand apart from the pyramid's hidden shaft", () => { for (const [k, b] of UNDER["exit-pyramid"]().cells) { const h = HALLS()[1].get(k); if (h === "air") assert(b === "air" || /lantern/.test(b), `${k} ${b}`); } });
test("every sound the train plays exists and is defined", async () => {
  const { readFileSync, existsSync } = await import("node:fs"), dir = new URL("../guards/pack/", import.meta.url), defs = JSON.parse(readFileSync(new URL("sounds/sound_definitions.json", dir))).sound_definitions, code = readFileSync(new URL("../pack/scripts/shinkansenlife.js", import.meta.url), "utf8");
  for (const s of ["ride", "melody", "welcome_bunker", "welcome_pyramid", "soon_bunker", "soon_pyramid"]) { const d = defs[`pimp.shinkansen.${s}`]; assert(d, s); assert(existsSync(new URL(`${d.sounds[0].name}.ogg`, dir)), s); assert(code.includes(s.split("_")[0])); }
});
test("the land ahead is loaded in pieces the server allows, and they cover the whole way", () => {
  for (let i = 0; i < PIECES; i++) { const [x1, z1, x2, z2] = piece(i); assert(((x2 >> 4) - (x1 >> 4) + 1) * ((z2 >> 4) - (z1 >> 4) + 1) <= 100); for (let a = i * PIECE; a <= Math.min(LENGTH, (i + 1) * PIECE); a++) for (const p of [-IN, IN]) { const q = at(a, p); assert(q.x >= x1 && q.x <= x2 + 1 && q.z >= z1 && q.z <= z2 + 1); } }
  for (const from of [0, 1]) { const h = held(from), has = (d) => h.includes(Math.min(PIECES - 1, Math.floor((from ? LENGTH - ENDS[0].a - d : ENDS[0].a + d) / PIECE))); assert(h.length <= 10, h.length); for (let d = 0; d <= LEG + ROOM; d++) assert(has(d), `${d}`); for (let d = WHOLE - LEG - 30; d <= WHOLE; d++) assert(has(d), `${d}`); }
});
test("the world asks for the version of the resource pack that is there: the server ignores any other", async () => {
  const { readFileSync } = await import("node:fs"), read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")), { header, modules } = read("guards/pack/manifest.json");
  assert.deepEqual(read("files/world_resource_packs.json"), [{ pack_id: header.uuid, version: header.version }]); assert.deepEqual(modules[0].version, header.version);
});
