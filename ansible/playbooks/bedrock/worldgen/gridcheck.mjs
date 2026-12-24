// Checks that the tests of the large designs share. A design is what site().done() in grid.mjs gives.
const place = ({ size: [W, , D] }, [X, Y, Z], i) => [X + (i % W), Y + Math.floor(i / W / D), Z + (Math.floor(i / W) % D)];
// Every block with its place, counted from low, the site's lowest corner: from for world coordinates
export const each = (d, f, low = d.from) => d.grid.forEach((b, i) => { if (b > 1) f(d.names[b], ...place(d, low, i)); });
// Blocks that hang in the air. The ground is the lowest layers of the site, or whatever the design leaves untouched
export function floating(d, layers) {
  const { grid, names, size: [W, , D] } = d, hit = new Uint8Array(grid.length), q = [], ok = (i) => grid[i] > 1;
  for (let i = 0; i < grid.length; i++) if (ok(i) && (layers ? i < W * D * layers : !grid[i - W * D])) { hit[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const n = i + a + b * W + c * W * D; if (n >= 0 && n < grid.length && !hit[n] && ok(n)) { hit[n] = 1; q.push(n); } } }
  const loose = []; for (let i = 0; i < grid.length; i++) if (ok(i) && !hit[i]) loose.push(`${names[grid[i]]} ${place(d, d.from, i).join(" ")}`); return loose;
}
// Whether the boxes, placed in order, give the grid again
export function rebuilds({ grid, names, size: [W, , D], from: [X, Y, Z], boxes }) {
  const got = new Uint8Array(grid.length), id = new Map(names.map((n, i) => [n, i])); for (const [a, b, c, x, y, z, m] of boxes) for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) { const row = ((q - Y) * D + w - Z) * W - X; got.fill(id.get(m), row + a, row + x + 1); }
  return Buffer.from(got).equals(Buffer.from(grid));
}
// Everywhere feet can get to on foot from start, without a jump: up half a block, or a whole one on stairs
export function onFoot(get, start, { open, solid, up = (b) => (/stairs/.test(b) ? 1 : 0.5), down = 1 }) {
  const seen = new Set([start.join()]), queue = [start];
  while (queue.length) { const [x, f, z] = queue.pop(), y = Math.floor(f); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = y - Math.ceil(down) - 1; q <= y + 2; q++) { const u = x + i, w = z + j, b = get(u, q - 1, w); if (!solid(b) || !open(get(u, q, w)) || !open(get(u, q + 1, w))) continue; const top = /slab/.test(b) ? q - 0.5 : q, rise = top - f; if (rise < -down || rise > up(b)) continue; const n = [u, top, w], k = n.join(); if (!seen.has(k)) { seen.add(k); queue.push(n); } } }
  return seen;
}
export const nearby = (seen) => (x, f, z, d = 1) => { for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) for (const q of [0, 0.5, -0.5]) if (seen.has([x + i, f + q, z + j].join())) return true; return false; };
