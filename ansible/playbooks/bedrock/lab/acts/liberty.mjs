// Visits the Statue of Liberty: the lift from the museum, the crown and the ladder to the torch.
//   lab.mjs act acts/liberty.mjs 300.5 65 -1201.5
const X = 300, G = 64, Z = -1280, F0 = 71;
export default async ({ player, dim, wait, check, log }) => {
  const l = () => ({ x: player.location.x - X - 0.5, f: player.location.y - G, z: player.location.z - Z - 0.5 }), at = () => { const q = l(); return `${q.x.toFixed(1)} ${q.f.toFixed(1)} ${q.z.toFixed(1)}`; };
  const go = async (x, z, ticks = 200) => { for (; ticks > 0; ticks -= 2) { const dx = x - l().x, dz = z - l().z, d = Math.hypot(dx, dz); if (d < 0.35) break; player.move(dx / d, dz / d, 0.8); await wait(2); } player.stopMoving(); await wait(5); return ticks > 0; };
  const put = async (x, f, z) => { player.teleport({ x: X + x + 0.5, y: G + f, z: Z + z + 0.5 }); for (let k = 0; k < 40; k++) { await wait(5); if (dim.getBlock({ x: X + x, y: G + f - 1, z: Z + z })) break; } await wait(15); };
  player.setGameMode("Survival"); await wait(60); check("teleport spot is solid ground", Math.abs(l().f - 1) < 0.2, at());
  check("from the lawn into the museum on foot", (await go(0, 40)) && (await go(0, 12, 300)), at());
  await go(0, 6); await go(0, 0, 60); let top = 0; for (let k = 0; k < 500 && top < F0 + 33; k += 5) { await wait(5); top = Math.max(top, l().f); } check("the lift rises to the landing under her shoulders", top >= F0 + 32.5, `${top.toFixed(1)}, ${at()}`);
  const off = await go(0, 1, 60); await wait(10); check("off the lift at the top", off && l().f > F0 + 32.5, at());
  const climb = async (what, x, f, z, goal, dz) => { await put(x, f, z); for (let k = 0; k < 500 && l().f < goal; k += 2) { player.move(0, dz, 1); player.jump(); await wait(2); } const up = l().f; player.stopMoving(); check(what, up >= goal - 0.2, at()); };
  await climb("up the ladder into the crown", 0, F0 + 33, -1, F0 + 48, -1); await put(0, F0 + 48, 2); check("the crown room has a floor", Math.abs(l().f - F0 - 48) < 0.2, at());
  await climb("up the arm to the torch", -8, F0 + 33, 0, F0 + 61, -1); await put(-6, F0 + 61, 0); check("the torch balcony holds", Math.abs(l().f - F0 - 61) < 0.2, at());
  await wait(100); check("unhurt", player.getComponent("health").currentValue >= 20, player.getComponent("health").currentValue);
};
