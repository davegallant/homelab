// Flames for cake-dragon: place with --on-last.
export default function (g) {
  const HOT = ["yellow_stained_glass", "orange_stained_glass", "red_stained_glass"];
  for (let i = 0; i < 12; i++) {
    const r = 0.6 + i * 0.28;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y);
      if (d <= r) g.set(x, 24 - i * 0.7 + y, -6 - i, d < r * 0.35 ? "shroomlight" : HOT[Math.min(2, Math.floor((d / r) * 2 + ((x * 3 + y * 5 + i * 7) % 3 === 0 ? 1 : 0)))]);
    }
  }
}
