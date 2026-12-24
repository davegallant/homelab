import test from "node:test";
import assert from "node:assert/strict";
import { FLOOR, LINES, STATIONS, STOPS, SIGNS, track, onward } from "../pack/scripts/subway.js";
import { SUBWAY, network, section } from "./subway.mjs";
import { design } from "./designs.mjs";
import { sealed, dark, walk, at } from "./underground.mjs";

const all = network(), F = FLOOR + 1;
test("every tunnel is sealed", () => assert.deepEqual(sealed(all).slice(0, 5), []));
test("no dark spot", () => assert.deepEqual(dark(all).slice(0, 5), []));
test("stays under the landmarks", () => { for (const k of all.keys()) assert(+k.split(",")[1] <= 24, k); });
test("every line can be walked end to end", () => {
  for (const [id, line] of Object.entries(LINES)) {
    const p = (s) => STATIONS[s].platforms[id], seen = walk(all, [p(line.stations[0]).x, F, p(line.stations[0]).z]);
    for (const s of line.stations) assert(seen.has(`${p(s).x},${F},${p(s).z}`), `${id}: ${s} cannot be reached`);
  }
});
test("both tracks run unbroken between their stops", () => {
  for (const [id, line] of Object.entries(LINES)) for (const dir of [1, -1]) {
    const cells = track(id, dir), stops = STOPS.filter((s) => s.line === id && s.dir === dir), order = dir > 0 ? line.stations : [...line.stations].reverse();
    assert.deepEqual(stops.map((s) => s.station), order); assert.deepEqual(stops.map((s) => s.last), order.map((_, i) => i === order.length - 1));
    let gap = 0;
    cells.forEach(([x, z], i) => {
      const b = at(all, x, F, z) ?? "", under = at(all, x, FLOOR, z); assert.match(b, /^(golden_)?rail\|/, `${id} ${dir} ${x},${z}: ${b}`);
      if (i) assert.equal(Math.abs(x - cells[i - 1][0]) + Math.abs(z - cells[i - 1][1]), 1);
      const powered = /rail_data_bit=true/.test(b); assert.equal(under === "redstone_block", powered, `${x},${z}`); gap = powered || /^golden/.test(b) ? 0 : gap + 1; assert(gap < 8, `gap at ${x},${z}`);
    });
    for (const s of stops) {
      const i = cells.findIndex(([x, z]) => x === s.rail.x && z === s.rail.z); assert(i >= 0, s.id);
      for (const k of [-1, 0, 1]) if (cells[i + k]) assert.match(at(all, cells[i + k][0], F, cells[i + k][1]), /rail_data_bit=false/);
      for (const k of [-2, 2]) if (cells[i + k]) assert.match(at(all, cells[i + k][0], F, cells[i + k][1]), /^rail\|/); // power would leak into the stop
      if (s.last) assert.equal(s.button, undefined); else { assert.match(at(all, s.button.x, s.button.y, s.button.z), /^stone_button/); assert(Math.hypot(s.button.x - s.rail.x, s.button.z - s.rail.z) < 2); }
    }
  }
});
test("every station has its name up", () => { for (const [id, s] of Object.entries(STATIONS)) for (const line of Object.keys(s.platforms)) { const q = SIGNS.filter((g) => g.station === id && g.line === line); assert(q.length >= 2); for (const g of q) assert.match(at(all, g.at.x, g.at.y, g.at.z), /^wall_sign/); } });
test("sections do not overlap", () => { const seen = new Map(); for (const id of Object.keys(SUBWAY)) for (const [k, b] of section(id).cells) { assert(!seen.has(k) || seen.get(k) === b, `${k}: ${seen.get(k)} and ${b}`); seen.set(k, b); } assert.equal(seen.size, all.size); });
test("sections fit the server", () => {
  for (const id of Object.keys(SUBWAY)) {
    const { boxes, areas } = design(`subway-${id}`); assert(areas.length <= 10, `${id}: ${areas.length} areas`);
    for (const [x1, z1, x2, z2] of areas) assert(((x2 >> 4) - (x1 >> 4) + 1) * ((z2 >> 4) - (z1 >> 4) + 1) <= 100);
    for (const [x1, y1, z1, x2, y2, z2] of boxes) {
      assert((x2 - x1 + 1) * (y2 - y1 + 1) * (z2 - z1 + 1) <= 32768);
      for (let x = x1; ; x = Math.min(x + 16, x2)) { for (let z = z1; ; z = Math.min(z + 16, z2)) { assert(areas.some((a) => x >= (a[0] >> 4) * 16 && x <= (a[2] >> 4) * 16 + 15 && z >= (a[1] >> 4) * 16 && z <= (a[3] >> 4) * 16 + 15), `${id}: ${x},${z} is not loaded`); if (z === z2) break; } if (x === x2) break; }
    }
  }
});
test("the way onward follows the track, also round corners", () => {
  assert.deepEqual(onward("yellow", 1, 183.5, 111.5), [0, 1]); assert.deepEqual(onward("yellow", -1, 127.5, 192.5), [1, 0]);
  for (const id of Object.keys(LINES)) for (const dir of [1, -1]) { const t = track(id, dir); for (let i = 0; i < t.length - 1; i++) assert.deepEqual(onward(id, dir, t[i][0] + 0.5, t[i][1] + 0.5), [t[i + 1][0] - t[i][0], t[i + 1][1] - t[i][1]]); }
});
test("a pressed button does not power the rails beside its post", () => { // the block under a button passes power to its neighbours
  for (const { id, button: b } of STOPS) { if (!b) continue; for (const [i, j, l] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) assert.doesNotMatch(at(all, b.x + i, b.y - 1 + j, b.z + l) ?? "", /rail/, id); }
});
