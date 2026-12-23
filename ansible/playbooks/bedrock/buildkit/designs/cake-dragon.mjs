// A dragon made of cake: sponge body, icing belly, candle spines. Faces the player.
export default function (g) {
  const SPONGE = "brown_concrete", LIGHT = "yellow_terracotta", ICING = "pink_concrete", CREAM = "white_concrete", CHERRY = "red_concrete";
  const line = (pts, paint) => {
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5);
      for (let k = 0; k <= n; k++) { const t = k / n; paint(...a.map((v, j) => v + (b[j] - v) * t)); }
    }
  };
  // Layer cake: bands of sponge and cream, icing on top, dripping down the sides
  const cake = (x, y, z, r) => {
    const R = Math.ceil(r);
    for (let q = -R; q <= R; q++) for (let w = -R; w <= R; w++) for (let u = -R; u <= R; u++) {
      if (Math.hypot(u, q, w) > r + 0.2) continue;
      const X = Math.round(x) + u, Y = Math.round(y) + q, Z = Math.round(z) + w, drip = (X * 7 + Z * 13) % 5 === 0 ? 0.15 : 0.5;
      g.set(X, Y, Z, q > r * drip ? ICING : Y % 4 === 0 ? CREAM : Y % 4 === 2 ? LIGHT : SPONGE);
    }
  };
  const path = [[4, 2, 46, 1], [12, 2, 42, 1.6], [13, 3, 35, 2.4], [6, 5, 30, 3.6], [0, 8, 24, 5.4], [0, 9, 17, 5.6], [0, 13, 11, 4.2], [0, 19, 8, 3.2], [0, 24, 6, 3]];
  for (const sx of [-1, 1]) for (const z of [14, 25]) { line([[sx * 5, 7, z, 2.6], [sx * 7, 3, z - 1, 2], [sx * 7, 1, z - 2, 1.6]], cake); g.box(sx * 7 - 2, 0, z - 6, sx * 7 + 2, 0, z - 2, CREAM); }
  line(path, cake);
  // Head: snout, jaw, eyes, horns
  g.box(-4, 24, 1, 4, 29, 8, ICING); g.box(-3, 25, -5, 3, 27, 1, ICING); g.box(-3, 23, -4, 3, 23, 2, LIGHT); g.box(-2, 24, -4, 2, 24, 1, CHERRY);
  for (const x of [-3, -1, 1, 3]) g.set(x, 24, -5, CREAM);
  for (const s of [-1, 1]) {
    g.box(s * 3, 27, 0, s * 4, 28, 0, CREAM); g.set(s * 3, 27, 0, "black_concrete"); g.set(s * 2, 28, -5, "black_concrete");
    line([[s * 3, 29, 6], [s * 4, 32, 8], [s * 4, 35, 11]], (x, y, z) => g.set(x, y, z, CREAM));
    // Wings: wafer ribs with sugar-glass skin
    for (let i = 0; i <= 22; i++) {
      const top = 14 + Math.sin((i / 22) * Math.PI * 0.75) * 15, drop = 5 + Math.abs(((i % 7) - 3.5)) * 1.2 + (22 - i) * 0.25;
      for (let d = 0; d <= drop; d++) g.set(s * (5 + i), top - d, 19 + i * 0.35, d < 1.5 || i % 7 === 0 ? SPONGE : "pink_stained_glass");
    }
  }
  // Birthday candles down the back, each with a cherry of light
  for (const [x, y, z, r] of path.slice(2)) { const Y = Math.round(y + r) + 1; if (y > 23) continue; g.box(x, Y, z, x, Y + 2, z, "light_blue_concrete"); g.set(x, Y + 3, z, "shroomlight"); }
}
