import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { each, floating, nearby, onFoot, rebuilds } from "./gridcheck.mjs";
import { concert, colour, SITE, PATH } from "./concert.mjs";
import * as C from "../pack/scripts/concert.js";
import { LOOKS, DANCES, BONES, value } from "../guards/make-idols.mjs";
import { TUNES } from "../guards/make-kpop.mjs";
const design = concert(), { get, bounds, boxes, ground } = design, { CX, G, STAGE, START, MERCH, MEMBERS, SONGS, FORMS, MOVES } = C, F = G + 1, T = STAGE.top + 1;
const open = (b) => /^(air|.*lantern\||.*_button|.*carpet)/.test(b), solid = (b) => b && !open(b) && !/iron_bars|end_rod|cake|fence/.test(b);
const land = (x, y, z) => get(x, y, z) || (y <= ground(x, z) ? "grass_block" : "air"), seen = onFoot(land, [PATH[0] + 2, 68, SITE.z1 + 1], { open, solid }), near = nearby(seen);
test("on foot from the castle road to the stage, the seats and behind the stage", () => {
  for (const [what, x, y, z, d = 1] of [["the gate", CX, F, -13], ["the start button", START.x, F, START.z], ["the shop", MERCH.x, F, MERCH.z - 1, 0], ["the main stage", CX, T, 29], ["the runway", CX, T, 14], ["the small stage", CX, T, 4, 0], ["the dressing room", CX, T, 41], ["the wardrobe", CX + 15, T, 40], ["the sofa", CX - 15, T, 41]]) assert(near(x, y, z, d), what);
  for (const s of [-1, 1]) for (let r = 0; r < 5; r++) assert(near(CX + s * (17 + 2 * r), F + r, 10, 0), `row ${r}`);
});
test("nobody falls off the edge into the lake or a hole", () => { for (const k of seen) { const [x, y, z] = k.split(",").map(Number); if (z > -13 && z < 38 && Math.abs(x - CX) > 27) assert(Math.abs(y - 1 - ground(x, z)) < 12, k); } for (let z = -13; z < 37; z++) for (const s of [-1, 1]) if (ground(CX + 28 * s, z) < G - 2) assert(!open(get(CX + 27 * s, F, z)), `${s} ${z}`); });
test("nothing floats", () => assert.deepEqual(floating(design).slice(0, 5), []));
test("boxes rebuild every block, inside the site", () => { assert(rebuilds(design)); assert(boxes.length < 5000); assert(bounds.min[0] >= SITE.x1 && bounds.max[2] <= SITE.z2); });
test("the pillars and buttons are where the script looks for them", () => { assert.equal(get(CX, STAGE.top, C.CENTRE.z), "gold_block"); for (const q of [START, MERCH]) { assert.match(get(q.x, q.y, q.z), /_button/); assert(solid(get(q.x, q.y - 1, q.z))); } });
test("the screens and lamps start as the show leaves them", () => { for (const q of C.wallCells) assert.equal(get(q.x, q.y, q.z), colour(C.SCENES.logo(q.c, q.r))); for (const q of C.sideCells) assert.equal(get(q.x, q.y, q.z), colour(C.graph(q.side, q.c, q.r, 0))); assert(C.edge.length > 60); C.edge.forEach((q) => assert.equal(get(q.x, q.y, q.z), colour(C.EDGE))); });
test("every scene knows its colours, and the audience reads the name from left to right", () => { for (const [n, f] of Object.entries(C.SCENES)) for (const q of C.wallCells) assert(C.COLOURS[f(q.c, q.r)], n); for (let n = 0; n < 40; n++) for (const q of C.sideCells) assert(C.COLOURS[C.graph(q.side, q.c, q.r, n)]); assert(C.wallCells[0].x > C.wallCells[34].x); });
test("the group stands on the stage in every formation, and nobody in anybody", () => {
  assert.equal(MEMBERS.length, 5); for (const [n, f] of Object.entries(FORMS)) { f.forEach(([u, w], i) => { assert(C.isStage(Math.round(u), Math.round(C.HOME - w)), `${n} ${i}`); f.slice(i + 1).forEach(([a, b]) => assert(Math.hypot(a - u, b - w) > 1.8, `${n} ${i}`)); assert(f.some(([a, b]) => a === -u && b === w), `${n} is the same from both sides`); }); }
  for (const m of MEMBERS) { assert(LOOKS[m.id]); assert(Math.abs(FORMS.line[MEMBERS.indexOf(m)][0] - m.u) < 0.01); }
});
test("each dance moves bones that exist, and ends where it begins", () => { const names = new Set(BONES.map((b) => b.name)); assert.deepEqual(Object.keys(DANCES).sort(), [...MOVES].sort()); for (const [n, d] of Object.entries(DANCES)) for (const [b, q] of Object.entries(d)) { assert(names.has(b), `${n} ${b}`); for (const e of Object.values(q).flat()) { for (let t = 0; t < 16; t += 0.25) assert(Number.isFinite(value(e, t))); if (!["bow", "idle"].includes(n)) assert(Math.abs(((value(e, 0) - value(e, 16)) % 360)) < 0.01, `${n} ${b} ${e}`); } } });
test("songs last 60 to 90 seconds, and tune, chords and dance fit the parts", () => { for (const s of SONGS) { const l = C.ticks(s) / 20; assert(l > 60 && l < 90, `${l}`); for (const [name, n, scene, steps] of s.parts) { assert(C.SCENES[scene]); assert.equal(steps.length, Math.ceil(n / 2), name); for (const [m, f] of steps) assert(MOVES.includes(m) && FORMS[f]); const t = TUNES[s.id]; assert(t.chords[name] && t[name]); for (const bar of t[name]) assert.equal(bar.length, 8, `${s.id} ${name}`); } } });
test("the show runs in order, ends once, and its lights change at most twice a second", () => {
  const p = C.plan(); assert(p.every((q, i) => !i || q.t >= p[i - 1].t)); assert.equal(p.filter((q) => q.what === "end").length, 1); assert.equal(p.at(-1).what, "end"); assert(p.at(-1).t < 20 * 240);
  for (const what of ["lamps", "screen"]) { const t = [...new Set(p.filter((q) => q.what === what).map((q) => q.t))]; for (let i = 1; i < t.length; i++) assert(t[i] - t[i - 1] >= 10, `${what} ${t[i]}`); }
  for (const q of p.filter((c) => c.what === "say")) assert(C.SAID[q.n]);
});
test("the resource pack has all of it", () => {
  const at = (f) => new URL(`../guards/pack/${f}`, import.meta.url), read = (f) => JSON.parse(readFileSync(at(f), "utf8")), defs = read("sounds/sound_definitions.json").sound_definitions; for (const id of [...SONGS.map((s) => s.id), "cheer", ...C.SAID.map((_, i) => `say${i}`)]) { assert(defs[`pimp.concert.${id}`], id); assert(existsSync(at(`sounds/concert/${id}.ogg`)), id); }
  const anim = read("animations/idol.animation.json").animations; SONGS.forEach((_, k) => { for (const m of MOVES) assert(anim[`animation.pimp.idol.${m}.${k}`]); }); for (const m of MEMBERS) assert(existsSync(at(`textures/entity/idols/${m.id}.png`))); for (const p of ["beam", "confetti", "glitter"]) assert(existsSync(at(`particles/${p}.particle.json`)));
  const e = JSON.parse(readFileSync(new URL("../pack/entities/idol.json", import.meta.url), "utf8"))["minecraft:entity"].description.properties; assert.equal(e["pimp:move"].range[1], SONGS.length * MOVES.length - 1); assert.equal(e["pimp:who"].range[1], MEMBERS.length - 1);
});
test("the crowd stands on the floor, apart from each other, with the ways left free", async () => {
  const { FANS, FAN_LOOKS, FAN_MOVES, fanMove } = C, { existsSync: there, readFileSync: read } = await import("node:fs"), { cells } = (await import("./concert.mjs")).concert();
  assert(FANS.length >= 40); FANS.forEach((a, i) => { const k = (y) => `${Math.floor(a.x)},${y},${Math.floor(a.z)}`; assert(!/^(air|water)/.test(cells.get(k(68)) ?? "air"), k(68)); for (const y of [69, 70, 71]) assert(/^air/.test(cells.get(k(y)) ?? "air"), k(y));
    const u = Math.abs(a.x - C.CX - 0.5); assert(u > 5.8 && u < 13, `${u}`); for (const b of FANS.slice(i + 1)) assert(Math.hypot(a.x - b.x, a.z - b.z) > 2); });
  for (let n = 0; n < FANS.length; n++) SONGS.forEach((_, song) => { for (const m of MOVES) { const v = fanMove(n, m, song); assert(Number.isInteger(v) && v >= song * FAN_MOVES.length && v < (song + 1) * FAN_MOVES.length, `${m} ${v}`); } });
  const e = JSON.parse(read(new URL("../pack/entities/fan.json", import.meta.url), "utf8"))["minecraft:entity"].description.properties; assert.equal(e["pimp:move"].range[1], SONGS.length * FAN_MOVES.length - 1); assert.equal(e["pimp:who"].range[1], FAN_LOOKS - 1);
  for (let i = 0; i < FAN_LOOKS; i++) assert(there(new URL(`../guards/pack/textures/entity/fans/fan${i}.png`, import.meta.url)));
});
