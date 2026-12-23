import test from "node:test";
import assert from "node:assert/strict";
import { CLAW, TALL, AREA, BOXES, CELLS, VIEW } from "../pack/scripts/crab.js";
import { weight, trailMap, key } from "../pack/scripts/fuji.js";

const cells = [...CELLS].map(([k, b]) => [...k.split(",").map(Number), b]), solid = (b) => b && !/^(air|lantern|spruce_door)/.test(b);
test("the claw stays off Mount Fuji and its trail", () => {
  for (const [x1, , z1, x2, , z2] of BOXES) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { assert.equal(weight(x, z), 0, `${x},${z}`); assert(!trailMap.has(key(x, z))); }
});
test("everything is inside the loaded area and fill limits", () => {
  for (const [x, y, z] of cells) assert(x >= AREA.x && x <= AREA.x2 && z >= AREA.z && z <= AREA.z2 && y >= CLAW.y && y <= CLAW.y + TALL, `${x},${y},${z}`);
  for (const [x1, y1, z1, x2, y2, z2] of BOXES) { assert(x1 >= AREA.x && x2 <= AREA.x2 && z1 >= AREA.z && z2 <= AREA.z2 && y1 <= y2); assert((x2 - x1 + 1) * (y2 - y1 + 1) * (z2 - z1 + 1) <= 32768); }
});
test("no part of the claw floats", () => {
  const all = new Set(cells.filter((c) => solid(c[3])).map((c) => c.slice(0, 3).join())), seen = new Set([...all].filter((k) => +k.split(",")[1] === CLAW.y)), q = [...seen];
  while (q.length) { const [x, y, z] = q.pop().split(",").map(Number); for (const n of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]].map(String)) if (all.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
  assert.deepEqual([...all].filter((k) => !seen.has(k)), []);
});
test("the claw is full height with two separate fingers", () => {
  assert.equal(Math.max(...cells.filter((c) => solid(c[3])).map((c) => c[1])), CLAW.y + TALL);
  const row = new Set(cells.filter((c) => c[1] === CLAW.y + 40 && c[0] === CLAW.x && solid(c[3])).map((c) => c[2])), zs = [...row].sort((a, b) => a - b);
  assert.equal(zs.filter((z, i) => i && z - zs[i - 1] > 1).length, 1);
});
test("the rear door can be reached and opens into the room", () => {
  const get = (x, y, z) => CELLS.get(`${x},${y},${z}`), doorX = cells.find((c) => /^spruce_door/.test(c[3]))[0];
  assert(doorX < CLAW.x);
  for (let x = AREA.x; x <= CLAW.x; x++) for (const y of [0, 1]) assert(!solid(get(x, CLAW.y + y, CLAW.z)), `blocked at ${x}`);
});
test("visitors arrive on the path", () => { assert(BOXES.some(([x1, , z1, x2, y2, z2, b]) => b === "gravel" && y2 === VIEW.y - 1 && VIEW.x > x1 && VIEW.x < x2 && VIEW.z > z1 && VIEW.z < z2)); });
