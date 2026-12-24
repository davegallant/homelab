import test from "node:test";
import assert from "node:assert/strict";
import { palace } from "./palace.mjs";
import { ROADS, ground } from "./roads.mjs";
import { Cells } from "./landmarks.mjs";
import { GROUND as G, PALACE as P, inPalace } from "../pack/scripts/palace.js";
import { SITE } from "../pack/scripts/ranch.js";

const { grid, names, size: [W, H, D], from: [X0, Y0, Z0], boxes, cells, view, doorways, hearths } = palace(), at = (x, f, z) => cells.get(`${x},${G + f},${z}`), mall = new Cells(); ROADS.mall(mall);
const DEPTH = D;
const soft = (b) => b === undefined || /^(air|lantern|light_block|.*_carpet|.*candle|poppy|.*tulip|allium|cornflower|oxeye_daisy)/.test(b), tall = (b) => /_wall$|fence$|iron_bars|glass_pane/.test(b ?? ""), half = (b) => /_slab\|.*bottom/.test(b ?? "");
const seen = new Set(), queue = [[90, 1, 113]]; seen.add("90,1,113");
while (queue.length) { const [x, f, z] = queue.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const h of [f, f + 1, f - 1]) { const p = x + i, q = z + j, k = `${p},${h},${q}`, floor = at(p, h - 1, q); if (seen.has(k) || soft(floor) || tall(floor) || !soft(at(p, h, q)) || !soft(at(p, h + 1, q)) || (h > f && !soft(at(x, f + 2, z))) || (h < f && !soft(at(p, f + 1, q)))) continue; seen.add(k); queue.push([p, h, q]); } }
const reach = (x1, x2, f, z1, z2) => { let n = 0; for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) if (seen.has(`${x},${f},${z}`)) n++; return n; };
test("every room can be reached on foot from the forecourt", () => {
  const rooms = { quadrangle: [60, 120, 1, 170, 205], "Grand Hall": [84, 97, 1, 225, 231], "Bow Room": [82, 99, 1, 233, 243], "west offices": [50, 77, 1, 147, 153], "east offices": [104, 132, 1, 147, 153], kitchen: [42, 50, 1, 163, 186], "Queen's Gallery": [39, 50, 1, 190, 214], "pool side": [131, 142, 1, 162, 187], cinema: [131, 142, 1, 190, 214],
    "library west": [49, 62, 1, 218, 223], "library east": [119, 132, 1, 218, 223], "Centre Room": [80, 101, 8, 147, 158], "front drawing rooms west": [49, 77, 8, 147, 153], "front drawing rooms east": [104, 132, 8, 147, 153], Ballroom: [40, 49, 8, 163, 212], "Picture Gallery": [52, 129, 8, 225, 231], "Throne Room": [99, 117, 8, 218, 223], "Green Drawing Room": [64, 82, 8, 218, 223], "Music Room": [82, 99, 8, 233, 242], "White Drawing Room": [104, 117, 8, 233, 239], "State Dining Room": [64, 77, 8, 233, 239],
    "private rooms": [135, 142, 8, 161, 215], "upper bedrooms": [135, 142, 16, 161, 215], "upper front": [49, 77, 16, 147, 153], "upper back": [104, 132, 16, 233, 239], balcony: [83, 98, 8, 142, 143], terrace: [60, 80, 1, 241, 249], "memorial steps": [80, 101, 1, 72, 104] };
  const cut = Object.entries(rooms).filter(([, r]) => reach(...r) < 12).map(([n, r]) => `${n} ${reach(...r)}`); assert.deepEqual(cut, []);
});
test("nothing floats", () => {
  const ok = (i) => grid[i] > 1 && !/^(lantern|light_block|water)/.test(names[grid[i]]), hit = new Uint8Array(grid.length), q = []; for (let i = 0; i < W * D * 8; i++) if (ok(i)) { hit[i] = 1; q.push(i); } for (let i = W * D * 8; i < grid.length; i++) if (ok(i) && names[grid[i]] === "dirt") /* rests on the hillside */ { hit[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(); for (const n of [i + 1, i - 1, i + W, i - W, i + W * D, i - W * D]) if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } }
  const loose = {}; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) (loose[names[grid[i]]] ??= [0, X0 + (i % W), Math.floor(i / W / D) + Y0 - G, Z0 + (Math.floor(i / W) % D)])[0]++; assert.deepEqual(loose, {});
});
test("lanterns, candles, carpets and flowers have something to hold them", () => { const bad = {}; grid.forEach((b, i) => { const n = names[b]; if (!/^lantern|carpet|candle|poppy|tulip|allium|cornflower|daisy|azalea|flower_pot/.test(n)) return; const o = names[grid[i + (/hanging=true/.test(n) ? W * D : -W * D)]]; if (!o || soft(o) || (/poppy|tulip|allium|cornflower|daisy|azalea/.test(n) && !/grass_block|moss/.test(o))) (bad[n] ??= [0, X0 + (i % W), Math.floor(i / W / D) + Y0 - G, Z0 + (Math.floor(i / W) % D)])[0]++; }); assert.deepEqual(bad, {}); });
test("boxes rebuild every block within the fill limit", () => { const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) { assert((x - a + 1) * (y - b + 1) * (z - c + 1) <= 32768); for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) got.fill(id.get(m), ((q - Y0) * D + w - Z0) * W + a - X0, ((q - Y0) * D + w - Z0) * W + x - X0 + 1); } assert(Buffer.from(got).equals(Buffer.from(grid))); });
test("stays clear of the ranch, and the viewing spot is free", () => { for (let x = SITE.x1; x < X0 + W; x++) for (let z = Z0; z <= SITE.z2; z++) for (let f = -8; f <= 50; f++) assert.equal(at(x, f, z), undefined, `${x},${f},${z}`); const [x, y, z] = view.map(Math.floor); assert(soft(at(x, y - G, z)) && soft(at(x, y - G + 1, z)) && !soft(at(x, y - G - 1, z))); assert(inPalace({ x, y, z })); });
test("The Mall is level enough to ride from the castle road to the memorial", () => {
  const solid = (b) => b && !/^(air|lantern)/.test(b), top = (x, z, near) => { const out = []; for (let y = Math.floor(near) - 2; y <= near + 2; y++) { const b = mall.get(`${x},${y},${z}`); if (solid(b) && !/_wall|leaves|log/.test(b) && !solid(mall.get(`${x},${y + 1},${z}`)) && !solid(mall.get(`${x},${y + 2},${z}`))) out.push(half(b) ? y + 0.5 : y + 1); } return out; };
  const start = [17, top(17, -49, 67)[0], -49], went = new Set([start.join()]), q = [start]; let far = -99; while (q.length) { const [x, h, z] = q.pop(); far = Math.max(far, z); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const g of top(x + i, z + j, h)) { const k = [x + i, g, z + j].join(); if (Math.abs(g - h) <= 0.5 && !went.has(k)) { went.add(k); q.push([x + i, g, z + j]); } } } assert(far >= 68, `stops at z ${far}`);
  for (const k of mall.keys()) { const [x, y, z] = k.split(",").map(Number); assert(ground(x, z), k); assert(!(x >= SITE.x1 && z <= SITE.z2), k); }
});
test("inside stairs have headroom, meet a floor at the top, and no floor ends in an open drop", () => {
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], bad = []; let stairs = 0;
  grid.forEach((b, i) => { const m = /^quartz_stairs\|weirdo_direction=(\d),upside_down_bit=false/.exec(names[b]); if (!m) return; stairs++; const x = X0 + (i % W), f = Math.floor(i / W / DEPTH) + Y0 - G, z = Z0 + (Math.floor(i / W) % DEPTH), [dx, dz] = D[m[1]];
    if (![1, 2, 3].every((k) => soft(at(x, f + k, z)))) bad.push(`low ${x},${f},${z}`); const up = /stairs/.test(at(x + dx, f + 1, z + dz) ?? "") ? 2 : 1; if (!soft(at(x + dx, f + up, z + dz)) || !soft(at(x + dx, f + up + 1, z + dz))) bad.push(`blocked ${x},${f},${z}`); });
  assert(stairs > 100); const inner = (x, z) => x > P.x1 && x < P.x2 && z > P.z1 && z < P.z2;
  for (const k of seen) { const [x, f, z] = k.split(",").map(Number); if (f < 8 || f > 16 || !inner(x, z) || /stairs/.test(at(x, f - 1, z))) continue; for (const [i, j] of D) if (inner(x + i, z + j) && [1, 0, -1, -2, -3, -4].every((h) => soft(at(x + i, f + h, z + j)))) bad.push(`drop ${k}`); }
  assert.deepEqual(bad, []);
});
test("no table top hovers: every raised slab indoors touches a leg", () => { const bad = []; grid.forEach((b, i) => { if (!/_slab\|.*=top/.test(names[b]) || !/oak|birch|spruce|cherry|mangrove/.test(names[b])) return; const x = X0 + (i % W), f = Math.floor(i / W / DEPTH) + Y0 - G, z = Z0 + (Math.floor(i / W) % DEPTH); let legs = 0; for (const s of [-1, 1]) for (let k = 1; k < 4; k++) { const n = at(x + s * k, f, z) ?? ""; if (/stairs.*bit=true|_planks/.test(n)) { legs++; break; } if (!/_slab/.test(n)) break; } if (legs < 2) bad.push(`${x},${f},${z}`); }); assert.deepEqual(bad, []); });
test("doorways are clear, two steps deep on both sides, up to head height", () => {
  // The openings that wall() did not make: gates, portico, balcony, Ballroom and garden doors: [x1, x2, f, z1, z2]
  const more = [[89, 92, 1, 143, 163], [86, 86, 1, 143, 163], [95, 95, 1, 143, 163], [89, 92, 1, 209, 218], [89, 92, 8, 143, 149], [44, 45, 8, 158, 164], [90, 91, 1, 244, 249]], bad = [];
  const need = (a, f, b, why) => { for (const h of [f, f + 1]) if (!soft(at(a, h, b))) bad.push(`${why}: ${at(a, h, b)} at ${a},${h},${b}`); };
  for (const [x, f, z, flat] of doorways) for (const k of [0, 1]) for (let s = -2; s <= 2; s++) need(flat ? x + k : x + s, f, flat ? z + s : z + k, `${x},${f},${z}`);
  for (const [x1, x2, f, z1, z2] of more) for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) need(x, f, z, `opening ${x1},${f},${z1}`);
  assert.deepEqual([...new Set(bad)], []);
});
test("nothing stands in front of a fireplace", () => { const bad = []; assert(hearths.length >= 6); for (const [x, f, z, dz] of hearths) for (let a = x - 1; a <= x + 2; a++) for (const k of [1, 2]) for (const h of [f, f + 1]) if (!soft(at(a, h, z + dz * k))) bad.push(`${at(a, h, z + dz * k)} at ${a},${h},${z + dz * k}`); assert.deepEqual(bad, []); });
test("the bow at the back is closed, mirrored and glazed all round", () => {
  const wall = (x, f, z) => /glass|quartz|diorite|brick|bone_block/.test(at(x, f, z) ?? ""), bad = [];
  for (const f of [3, 10, 17]) { const out = new Set(), q = [[90, 252]]; while (q.length) { const [x, z] = q.pop(), k = `${x},${z}`; if (out.has(k) || x < 76 || x > 105 || z < 239 || z > 253 || (f === 3 && z <= 247 && x > 88 && x < 93) /* the garden door */ || wall(x, f, z)) continue; out.add(k); if (z <= P.z2) bad.push(`open at ${k} on ${f}`); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) q.push([x + i, z + j]); }
    for (let z = P.z2 + 1; z <= P.z2 + 7; z++) for (let x = 79; x <= 90; x++) if (at(x, f, z) !== at(181 - x, f, z)) bad.push(`lopsided at ${x},${f},${z}`); }
  assert.deepEqual(bad, []);
});
