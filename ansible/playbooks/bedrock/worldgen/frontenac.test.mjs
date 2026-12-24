import test from "node:test";
import assert from "node:assert/strict";
import { frontenac, FLOORS, TOWER, hall, level } from "./frontenac.mjs";
import { paintings } from "./frontenac-paintings.mjs";
import { GROUND as G, ORIGIN as O, inFrontenac } from "../pack/scripts/frontenac.js";

const { grid, names, size: [W, H, D], from: [X0, Y0, Z0], boxes, get, bounds, doorways } = frontenac(), LOW = Y0 - G;
const soft = (b) => !b || /^(air|lantern|light_block|.*_carpet|.*candle|poppy|allium|cornflower|oxeye_daisy|azalea|flowering_azalea)/.test(b), tall = (b) => /_wall$|fence$|iron_bars|glass_pane/.test(b ?? "");
const start = [-9, 1, 56], seen = new Set([start.join()]), queue = [start];
while (queue.length) { const [x, f, z] = queue.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const h of [f, f + 1, f - 1]) { const p = x + i, q = z + j, k = `${p},${h},${q}`, floor = get(p, h - 1, q); if (seen.has(k) || soft(floor) || floor === "water" || tall(floor) || !soft(get(p, h, q)) || !soft(get(p, h + 1, q)) || (h > f && !soft(get(x, f + 2, z))) || (h < f && !soft(get(p, f + 1, q)))) continue; seen.add(k); queue.push([p, h, q]); } }
const reach = (x1, x2, f, z1, z2) => { let n = 0; for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) if (seen.has(`${x},${f},${z}`)) n++; return n; };
test("every public room, tower floor and guest wing can be reached on foot from the street", () => {
  const rooms = { terrace: [-68, -53, 1, -20, 50], "slide top": [-66, -57, 19, -60, -50], courtyard: [-15, 0, 1, -8, 28], garden: [30, 55, 1, -8, 25] };
  for (const name of ["lobby", "bar", "pool", "link", "ballroom", "salon", "cafe", "shops", "dining", "kitchen", "gallery"]) { let n = 0; for (let x = -52; x < 113; x++) for (let z = -33; z < 57; z++) if (hall(x, z) === name && seen.has(`${x},1,${z}`)) n++; assert(n > 20, `${name} ${n}`); }
  for (const F of FLOORS.slice(1, -1)) { rooms[`tower ${F} west`] = [TOWER.x1 + 1, 12, F + 1, -2, 28]; rooms[`tower ${F} east`] = [18, 24, F + 1, -12, 28]; }
  for (const F of [6, 10, 14, 18, 22]) { rooms[`river wing ${F}`] = [-40, -20, F + 1, -20, 20]; rooms[`round tower ${F}`] = [-46, -40, F + 1, 8, 16]; rooms[`street wing ${F}`] = [-20, 0, F + 1, 36, 48]; rooms[`south wing ${F}`] = [30, 52, F + 1, -28, -15]; }
  for (const F of [6, 10, 14, 18]) rooms[`east wing ${F}`] = [98, 107, F + 1, -28, 26]; for (const F of [10, 14, 18]) rooms[`over the ballroom ${F}`] = [28, 66, F + 1, 32, 48];
  assert.deepEqual(Object.entries(rooms).map(([n, r]) => [n, reach(...r)]).filter(([, n]) => n < 15), []);
});
test("few places inside are closed off", () => { // furniture may close a corner, never a room
  const lost = new Map(); for (let x = -52; x < 113; x++) for (let z = -33; z < 57; z++) if (hall(x, z)) for (const F of FLOORS.filter((q) => q < level(x, z))) if (get(x, F, z) !== undefined && !soft(get(x, F, z)) && soft(get(x, F + 1, z)) && soft(get(x, F + 2, z)) && get(x, F + 1, z) && !seen.has(`${x},${F + 1},${z}`)) lost.set(`${x},${F},${z}`, [x, F, z]);
  for (const [k, [x, F, z]] of lost) if (F >= 26 && !(x >= TOWER.x1 && x <= TOWER.x2 && z >= TOWER.z1 && z <= TOWER.z2)) lost.delete(k); // turret tops are sealed, like the attics
  const groups = []; while (lost.size) { const q = [lost.values().next().value], g = []; lost.delete(q[0].join()); while (q.length) { const c = q.pop(); g.push(c); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [c[0] + i, c[1], c[2] + j]; if (lost.delete(k.join())) q.push(k); } } groups.push(g); }
  assert.deepEqual(groups.filter((g) => g.length > 8).map((g) => [g.length, g[0].join()]), []);
});
const place = (i) => [names[grid[i]], X0 + (i % W) - O.x, Math.floor(i / W / D) + LOW, Z0 + (Math.floor(i / W) % D) - O.z].join(" ");
test("nothing floats", () => {
  const ok = (i) => grid[i] > 1 && !/^(lantern|light_block|water)/.test(names[grid[i]]), hit = new Uint8Array(grid.length), q = [], floor = (0 - LOW + 1) * W * D; for (let i = 0; i < floor; i++) if (ok(i)) { hit[i] = 1; q.push(i); } for (let i = floor; i < grid.length; i++) if (ok(i) && /^(dirt|grass_block)$/.test(names[grid[i]]) && Math.floor(i / W / D) + LOW < 20) { hit[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(); for (const n of [i + 1, i - 1, i + W, i - W, i + W * D, i - W * D]) if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } }
  const loose = []; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) loose.push(place(i)); assert.deepEqual([loose.length, loose.slice(0, 12)], [0, []]);
});
test("lamps, candles, carpets and plants have something to hold them, and water is enclosed", () => {
  const bad = []; grid.forEach((b, i) => { const n = names[b]; if (n === "water") { for (const o of [1, -1, W, -W, -W * D]) if (soft(names[grid[i + o]])) bad.push(place(i)); return; } if (!/^lantern|carpet|candle|poppy|allium|cornflower|daisy|azalea|flower_pot/.test(n)) return; const o = names[grid[i + (/hanging=true/.test(n) ? W * D : -W * D)]]; if (soft(o) || o === "water" || (/poppy|allium|cornflower|daisy|azalea/.test(n) && !/grass_block|moss/.test(o))) bad.push(`${place(i)} on ${o}`); });
  assert.deepEqual([bad.length, bad.slice(0, 12)], [0, []]);
});
test("boxes rebuild every block within the fill limit", () => { const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) { assert((x - a + 1) * (y - b + 1) * (z - c + 1) <= 32768); for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) got.fill(id.get(m), ((q - Y0) * D + w - Z0) * W + a - X0, ((q - Y0) * D + w - Z0) * W + x - X0 + 1); const bed = /^bed\|direction=(\d)/.exec(m); if (bed) { const [i, j] = [[0, -1], [1, 0], [0, 1], [-1, 0]][bed[1]]; got[((b - Y0) * D + c + j - Z0) * W + a + i - X0] = id.get(m.replace("true", "false")); /* the game adds the foot */ } } assert(Buffer.from(got).equals(Buffer.from(grid))); });
test("stays on its own land", () => { assert(bounds.min[0] > 271 && bounds.max[1] < 320); assert(inFrontenac({ x: 427, y: G + 1, z: -20 })); });
test("stairs have headroom, and no floor ends in an open drop", () => { // learnt from the palace
  const T = [[1, 0], [-1, 0], [0, 1], [0, -1]], bad = []; let stairs = 0;
  grid.forEach((b, i) => { const m = /^spruce_stairs\|weirdo_direction=(\d),upside_down_bit=false/.exec(names[b]); if (!m) return; const x = X0 + (i % W) - O.x, f = Math.floor(i / W / D) + LOW, z = Z0 + (Math.floor(i / W) % D) - O.z; if (!hall(x, z)) return; stairs++; const [i1, j1] = T[m[1]], up = /stairs/.test(get(x + i1, f + 1, z + j1)) ? 2 : 1;
    if (![1, 2, 3].every((k) => soft(get(x, f + k, z)))) bad.push(`low ${x},${f},${z}`); if (!soft(get(x + i1, f + up, z + j1)) || !soft(get(x + i1, f + up + 1, z + j1))) bad.push(`blocked ${x},${f},${z}`); });
  assert(stairs > 80, `${stairs} stairs`);
  for (const k of seen) { const [x, f, z] = k.split(",").map(Number); if (f < 7 || !hall(x, z) || /stairs/.test(get(x, f - 1, z))) continue; for (const [i, j] of T) if (hall(x + i, z + j) && [1, 0, -1, -2, -3, -4].every((h) => soft(get(x + i, f + h, z + j)))) bad.push(`drop ${k}`); }
  assert.deepEqual([bad.length, bad.slice(0, 15)], [0, []]);
});
test("paintings hang flat on a wall, without overlapping", () => {
  const all = paintings(), taken = new Set(); assert(all.length > 60, `${all.length} paintings`);
  for (const p of all) { const [dx, dz] = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[p.face]; for (let a = 0; a < p.w; a++) for (let q = 0; q < p.h; q++) { const x = p.x - O.x + (dz ? a : 0) + dx, z = p.z - O.z + (dz ? 0 : a) + dz, f = p.y - G + q, k = `${x},${f},${z}`; assert.equal(get(x, f, z), "air", k); assert(!soft(get(x - dx, f, z - dz)), k); assert(!taken.has(k), k); taken.add(k); } }
});
test("no table top hovers", () => { const bad = []; grid.forEach((b, i) => { if (!/^dark_oak_slab\|.*=top/.test(names[b])) return; const x = X0 + (i % W) - O.x, f = Math.floor(i / W / D) + LOW, z = Z0 + (Math.floor(i / W) % D) - O.z; if (f % 4 === 1 && f < 5 && ![1, 2, 3].some((k) => get(x, f, z + k) === "dark_oak_planks" || get(x, f, z - k) === "dark_oak_planks")) bad.push(place(i)); }); assert.deepEqual(bad, []); });
test("upstairs doorways are clear, two steps deep on both sides", () => {
  const bad = []; assert(doorways.length > 300, `${doorways.length} doorways`);
  for (const [x, f, z, i, j] of doorways) for (let k = -2; k <= 2; k++) for (const h of [f, f + 1]) { const b = get(x + i * k, h, z + j * k); if (!soft(b) && !/terracotta|brick|stone|glass|fence|_planks$|spruce_stairs/.test(b)) bad.push(`${b} at ${x + i * k},${h},${z + j * k}`); if (b === "dark_oak_planks" && h === f && k && get(x + i * k, h + 1, z + j * k) !== b && soft(get(x + i * k, h + 2, z + j * k)) && /lantern|candle/.test(get(x + i * k, h + 1, z + j * k))) bad.push(`table at ${x + i * k},${h},${z + j * k}`); }
  assert.deepEqual([bad.length, bad.slice(0, 12)], [0, []]);
});
test("every bed is a real one with both halves", () => {
  let beds = 0; const bad = []; grid.forEach((b, i) => { const m = /^bed\|direction=(\d),head_piece_bit=(\w+)/.exec(names[b]); if (!m) return; beds++; const [dx, dz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][m[1]], s = m[2] === "true" ? -1 : 1; if (names[grid[i + s * (dx + dz * W)]] !== `bed|direction=${m[1]},head_piece_bit=${m[2] === "true" ? "false" : "true"}`) bad.push(place(i)); });
  assert.deepEqual(bad, []); assert(beds > 400, `${beds / 2} beds`);
});
