import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENTRANCES, compass, nearest, line, guide } from "../pack/scripts/stationsigns.js";
import { SIGNS } from "../pack/scripts/signpoints.js";
import { STATIONS } from "../pack/scripts/shinkansen.js";
import { HATCHES } from "../pack/scripts/hatches.js";
test("every station has a label over its entrance", () => { assert.deepEqual(ENTRANCES.map((e) => e.id).sort(), Object.keys(STATIONS).sort()); for (const e of ENTRANCES) assert(e.text.includes(STATIONS[e.id].name) && Math.abs(e.at.x - HATCHES[e.id].button.x) < 3); });
test("north is -z and east is +x", () => { assert.deepEqual([[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [-1, 1]].map(([x, z]) => compass(x, z)), ["north", "east", "south", "west", "north-east", "south-west"]); });
test("each landmark's sign names the way to a station, but for the island without one", () => { for (const [id, { at: [x, , z] }] of Object.entries(SIGNS)) { const t = line({ x, z }); if (id === "liberty") assert.equal(t, ""); else assert.match(t, /Train station: \d+ blocks (north|south|east|west)/, id); } });
test("the guide leads all the way, over the ground and down", () => {
  for (const e of ENTRANCES) { let p = { x: e.at.x + 60, y: e.at.y - 1.6, z: e.at.z - 45 }, n = 0; for (; n < 200; n++) { const g = guide(p, e.id); if (g.done) break; assert(g.sparks.length || Math.hypot(e.at.x - p.x, e.at.z - p.z) < 3); const d = Math.hypot(e.at.x - p.x, e.at.z - p.z); p = { ...p, x: p.x + (e.at.x - p.x) / d, z: p.z + (e.at.z - p.z) / d }; } assert(n < 100, e.id); }
  assert.match(guide({ ...nearest({ x: 0, z: 0 }).at, y: 200 }).text, /down/);
});
test("the menu teleports only on the castle's land, takes the train everywhere else, and is in alphabetical order", () => { const t = readFileSync(new URL("../pack/scripts/features.js", import.meta.url), "utf8"); assert(!/SPOTS|SEAT\b.*:|VIEW/.test(t)); assert(!/stop\(/.test(t)); assert.match(t, /Object\.entries\(STATIONS\)\.map\(.*rideTo\(p, id\)/); assert.match(t, /\.\.\.rides, \.\.\.jumps\]\.sort\(/); });
