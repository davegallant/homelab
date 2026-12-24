// lab.mjs act acts/frontenac.mjs 370.5 118 -61.5   Arrives on the terrace, walks in from the street, looks into rooms
const X = 436, Z = -76, G = 117;
export default async ({ player, dim, wait, check }) => {
  const at = () => { const p = player.location; return [p.x - X, p.y - G, p.z - Z].map((v) => v.toFixed(1)).join(" "); };
  const go = async (x, f, z) => { player.teleport({ x: X + x + 0.5, y: G + f, z: Z + z + 0.5 }); for (let k = 0; k < 30; k++) { await wait(5); if (dim.getBlock({ x: X + x, y: G + f - 1, z: Z + z })) break; } await wait(15); };
  check("teleport spot on the terrace is solid ground", Math.abs(player.location.y - G - 1) < 0.2, at());
  await go(-9, 1, 55);
  for (const [x, z] of [[-9, 40], [-9, 22], [-3, 8], [8, 8]]) { player.moveToLocation({ x: X + x + 0.5, y: G + 1, z: Z + z + 0.5 }); for (let k = 0; k < 60; k++) { await wait(5); if (Math.hypot(player.location.x - X - x - 0.5, player.location.z - Z - z - 0.5) < 1) break; } }
  check("walks from the street through the arch into the lobby", Math.hypot(player.location.x - X - 8.5, player.location.z - Z - 8.5) < 1.5, at());
  for (const [name, x, f, z] of [["ballroom", 45, 1, 40], ["pool side", 82, 1, 5], ["dining room", -24, 1, -9], ["bar", -44, 1, 12], ["corridor, tower floor 9", 15, 39, 8], ["lounge", 15, 55, 10], ["slide top", -62, 19, -57]]) { await go(x, f, z); check(name, Math.abs(player.location.y - G - f) < 1.2, at()); }
};
