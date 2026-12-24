// lab.mjs act acts/pyramid.mjs -3170.5 71 2767.5   Walks in from the path, then looks into the chambers and at the summit
// lab.mjs act acts/pyramid.mjs -3170.5 76 2838.5   Walks from the fork inside up to the King's Chamber
// Two runs, because the game loads land around where a simulated player joins, not where it walks
const X = -3182, Z = 2914, G = 70;
export default async ({ player, dim, wait, check }) => {
  const at = () => { const p = player.location; return [p.x - X, p.y - G, p.z - Z].map((v) => v.toFixed(1)).join(" "); };
  // In hops: the simulated player does not set off for a place far away
  const walk = async (x, z) => { for (let k = 0; k < 60; k++) { const i = X + x + 0.5 - player.location.x, j = Z + z + 0.5 - player.location.z, l = Math.hypot(i, j), s = Math.min(1, 6 / l); if (l < 0.7) return; if (k % 3 === 0) player.moveToLocation({ x: player.location.x + i * s, y: player.location.y, z: player.location.z + j * s }); await wait(10); } };
  const go = async (x, f, z) => { player.teleport({ x: X + x + 0.5, y: G + f, z: Z + z + 0.5 }); for (let k = 0; k < 30; k++) { await wait(5); if (dim.getBlock({ x: X + x, y: G + f - 1, z: Z + z })) break; } await wait(15); };
  if (player.location.z > Z - 100) {
    await walk(7, -76); await walk(7, -40); check("climbs to the Grand Gallery", Math.abs(player.location.y - G - 22) < 0.6, at());
    await walk(7, 14); check("reaches the King's Chamber", Math.abs(player.location.y - G - 44) < 0.6, at());
    return;
  }
  check("teleport spot is solid ground", Math.abs(player.location.y - G - 1) < 0.2, at());
  check("it is a desert", /desert/.test(dim.getBiome(player.location).id), dim.getBiome(player.location).id);
  await walk(11, -122); await walk(11, -103); check("climbs the steps to the entrance", Math.abs(player.location.y - G - 18) < 0.6, at());
  await walk(11, -76); check("walks down to the fork", Math.abs(player.location.y - G - 6) < 0.6, at());
  for (const [name, x, f, z] of [["Queen's Chamber", 0, 22, 0], ["subterranean chamber", 4, -29, 7], ["summit", 3, 139, 3]]) { await go(x, f, z); check(name, Math.abs(player.location.y - G - f) < 0.6, at()); }
};
