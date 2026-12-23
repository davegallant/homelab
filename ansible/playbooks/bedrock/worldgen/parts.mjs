// weirdo_direction is the side a stair climbs towards.
const CLIMB = { east: 0, west: 1, south: 2, north: 3 };
export const stair = (id, dir, upside = false) => `${id}|weirdo_direction=${CLIMB[dir]},upside_down_bit=${upside}`;
export const slab = (id, top = false) => `${id}|minecraft:vertical_half=${top ? "top" : "bottom"}`;
export const log = (id, axis = "y") => `${id}|pillar_axis=${axis}`;
export const leaves = (id) => `${id}|persistent_bit=true`;
export const lantern = (hanging = false) => `lantern|hanging=${hanging}`;
export const LIGHT = "sea_lantern";
export const GLASS = "light_blue_stained_glass";
export const BLUE = (y) => (((y % 5) + 5) % 5 === 0 ? "lapis_block" : "blue_concrete");

export function cone(c, cx, y, cz, r, h, tip = true, color = BLUE) {
  for (let i = 0; i < h; i++) {
    const t = i / h, rr = (r + 1.6) * Math.pow(1 - t, 1.12);
    c.disc(cx, y + i, cz, rr, color(y + i), Math.max(-1, rr - 2.2));
  }
  c.set(cx, y + h, cz, "gold_block");
  if (tip) { c.set(cx, y + h + 1, cz, "gold_block"); c.set(cx, y + h + 2, cz, "lightning_rod|facing_direction=1"); }
}

// Half-slab spiral: 32 steps, 16 blocks per turn, wrapping a lit pillar.
export function spiral(c, cx, cz, r, y0, y1) {
  const N = 32;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const d = Math.hypot(dx, dz);
    if (d > r - 0.7 || d < 0.9) continue;
    const k = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * N) % N;
    for (let s = k; y0 + Math.floor(s / 2) < y1; s += N)
      c.set(cx + dx, y0 + Math.floor(s / 2), cz + dz, slab("smooth_stone_slab", s % 2 === 1));
  }
  for (let y = y0; y < y1; y++) c.set(cx, y, cz, y % 4 === 1 ? LIGHT : "quartz_bricks");
}

export function roundTower(c, cx, cz, r, y0, y1, coneH, { wall = "smooth_quartz", base = 0, climb = true, windows = true } = {}) {
  c.at("walls");
  for (let y = y0; y <= y1; y++) {
    const mat = y < y0 + base ? "stone_bricks" : (y1 - y) % 9 === 2 ? "quartz_bricks" : wall;
    c.disc(cx, y, cz, r, mat, r - 1);
    if (y > y0) c.disc(cx, y, cz, r - 1, "air");
  }
  c.disc(cx, y0, cz, r - 1, "polished_andesite");
  if (climb) spiral(c, cx, cz, r, y0 + 1, y1 - 3);
  if (windows) for (let y = y0 + 6; y < y1 - 4; y += 7)
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) c.box(cx + dx, y, cz + dz, cx + dx, y + 2, cz + dz, GLASS);
  // Corbelled crown under the roof.
  c.disc(cx, y1 - 1, cz, r + 1, "quartz_bricks", r);
  c.disc(cx, y1, cz, r + 1, "smooth_quartz", r - 1);
  c.at("roofs");
  cone(c, cx, y1 + 1, cz, r + 0.6, coneH);
}

export function crenels(c, x1, z1, x2, z2, y, mat = "stone_bricks") {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1));
  for (let i = 0; i <= n; i++) {
    const x = x1 + Math.sign(x2 - x1) * i, z = z1 + Math.sign(z2 - z1) * i;
    c.set(x, y, z, mat);
    if (i % 3 !== 2) c.set(x, y + 1, z, mat);
  }
}

// Steep gabled roof with its ridge along x; end walls are filled in.
export function gableX(c, x1, x2, z1, z2, y, pitch, wall, color = BLUE) {
  const mid = (z1 + z2) / 2, half = (z2 - z1) / 2 + 1;
  for (let z = z1 - 1; z <= z2 + 1; z++) {
    const d = half - Math.abs(z - mid), h = Math.floor(d * pitch), low = Math.floor((d - 1) * pitch);
    for (const x of [x1, x2]) for (let yy = y; yy < y + h; yy++) if (z >= z1 && z <= z2) c.set(x, yy, z, wall);
    for (let yy = Math.max(y - 1, y + low); yy <= y + h; yy++) for (let x = x1 - 1; x <= x2 + 1; x++)
      c.set(x, yy, z, x === x1 - 1 || x === x2 + 1 ? "quartz_bricks" : color(yy));
  }
  return y + Math.floor(half * pitch);
}

// Two-wide sticky-piston door. A torch keeps it shut; the lever in the niche ceiling opens it.
// (x, z) is the outer face, zc and zc+1 the passage, dir the way in. Fills a 5x18x6 solid block.
export function pistonDoor(c, x, y, zc, dir, mat) {
  const X = (i) => x + dir * i;
  c.at("walls").box(X(0), y, zc - 8, X(4), y + 5, zc + 9, mat);
  c.at("redstone");
  c.box(X(0), y, zc, X(4), y + 2, zc + 1, "air");
  for (const [s, near] of [[-1, zc], [1, zc + 1]]) {
    const Z = (i) => near + s * i;
    c.box(X(1), y + 4, zc, X(2), y + 4, zc, "air");
    const wire = [[2, 4, 0], [2, 4, 1], [2, 4, 2], [2, 4, 3], [2, 4, 4], [2, 4, 5], [2, 4, 6], [2, 4, 7], [1, 4, 7], [1, 3, 6], [1, 2, 5], [1, 1, 4], [1, 1, 3]];
    for (const [a, h, b] of wire) c.set(X(a + 1), y + h, Z(b), "air");
    for (const [h, b] of [[4, 6], [3, 5], [2, 4], [2, 3]]) c.set(X(2), y + h, Z(b), "air");
    for (const h of [0, 1]) {
      c.set(X(2), y + h, Z(1), mat);
      c.set(X(2), y + h, Z(2), `sticky_piston|facing_direction=${s < 0 ? 2 : 3}`);
    }
    for (const [a, h, b] of wire) c.set(X(a + 1), y + h, Z(b), "redstone_wire");
  }
  c.set(X(2), y + 4, zc, "redstone_wire");
  c.set(X(1), y + 2, zc, "lever|lever_direction=down_north_south");
  c.set(X(1), y + 4, zc, "redstone_torch|torch_facing_direction=top");
}
