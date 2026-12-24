// Finds level ground in rows of samples taken every 4 blocks: [x1, z, [height | "w" water | "b" built | "?"]]
const STEP = 4, TILE = 160;
export function tilesFor([x1, z1, x2, z2]) {
  const down = (v) => Math.floor(v / 16) * 16, out = []; for (let x = down(Math.min(x1, x2)); x <= Math.max(x1, x2); x += TILE) for (let z = down(Math.min(z1, z2)); z <= Math.max(z1, z2); z += TILE) out.push([x, z, x + TILE - 1, z + TILE - 1]);
  if (out.length > 30) throw new Error("that area is too big: 30 squares of 160 blocks at most"); return out;
}
// Squares of open water, the ones nearest to a point first. Up to a twentieth may be land, but nothing built
export function lakes(rows, size, [px, pz], count = 5) {
  const at = new Map(); for (const [x1, z, row] of rows) row.forEach((v, i) => at.set(`${x1 + i * STEP},${z}`, v)); const sites = [], best = [];
  for (const k of at.keys()) { const [x, z] = k.split(",").map(Number); let n = 0, dry = 0, ok = true; for (let a = x; ok && a < x + size; a += STEP) for (let b = z; b < z + size; b += STEP) { const v = at.get(`${a},${b}`); n++; if (typeof v === "number") dry++; else if (v !== "w") { ok = false; break; } } if (ok && dry / n <= 0.05) sites.push({ x, z, dry: dry / n, far: Math.hypot(x + size / 2 - px, z + size / 2 - pz) }); }
  sites.sort((p, q) => p.far - q.far); for (const s of sites) if (best.length < count && !best.some((q) => Math.abs(q.x - s.x) < size / 2 && Math.abs(q.z - s.z) < size / 2)) best.push(s); return best;
}
export function rank(rows, width, depth, count = 5) {
  const at = new Map(), xs = new Set(), zs = new Set(), sites = []; for (const [x1, z, row] of rows) row.forEach((v, i) => { at.set(`${x1 + i * STEP},${z}`, v); xs.add(x1 + i * STEP); zs.add(z); });
  for (const [w, d] of width === depth ? [[width, depth]] : [[width, depth], [depth, width]]) for (const x of xs) for (const z of zs) {
    const ground = []; let wet = 0, n = 0, ok = true;
    for (let a = x; ok && a < x + w; a += STEP) for (let b = z; b < z + d; b += STEP) { const v = at.get(`${a},${b}`); n++; if (v === "w") wet++; else if (typeof v === "number") ground.push(v); else { ok = false; break; } }
    if (!ok || !ground.length) continue; ground.sort((p, q) => p - q); const y = ground[ground.length >> 1];
    sites.push({ x, z, w, d, y, low: ground[0], high: ground.at(-1), wet: wet / n, rough: ground.reduce((s, v) => s + Math.abs(v - y), 0) / ground.length });
  }
  sites.sort((p, q) => p.rough + p.wet * 10 - q.rough - q.wet * 10); const best = [];
  for (const s of sites) if (best.length < count && !best.some((q) => s.x < q.x + q.w / 2 && q.x < s.x + s.w / 2 && s.z < q.z + q.d / 2 && q.z < s.z + s.d / 2)) best.push(s); return best;
}
