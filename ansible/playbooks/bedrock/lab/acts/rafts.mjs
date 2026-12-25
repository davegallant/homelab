// Falls out of the raft on every slide, while it waits and twice on the way, and must still come out at the end.
// lab.mjs act acts/rafts.mjs -644.5 118 527.5
import { G, TOP, RIDES } from "./lodge.js";
export default async ({ player, dim, wait, check, log }) => {
  const l = () => player.location, seat = () => player.getComponent("riding")?.entityRidingOn, out = () => { const e = seat(); if (e) e.getComponent("rideable").ejectRiders(); return !!e; };
  player.setGameMode("Survival"); await wait(100);
  for (const [id, r] of Object.entries(RIDES)) {
    if (r.capsule) continue; const y = (id === "river" ? G : id === "cub" ? G + 8 : TOP) + 1, [x, z] = r.pad; player.teleport({ x: x + 0.5, y, z: z + 0.5 }); let n = 0; for (; n < 80 && !seat(); n++) await wait(1);
    check(`${r.name}: a seat`, seat()); const first = out(); player.teleport(r.at(0)); await wait(2); check(`${r.name}: out while it waits`, first && !seat()); for (n = 0; n < 60 && !seat(); n++) await wait(1); check(`${r.name}: seated again by standing in it`, seat(), n);
    await wait(50); const a = out(); await wait(2); const b = !!seat(); await wait(20); const c = out(); await wait(2); const d = !!seat(); check(`${r.name}: put back on the way`, a && b && c && d, [a, b, c, d].join());
    for (n = 0; n < r.ticks + 100 && seat(); n++) await wait(1); await wait(5); const e = r.loop ? { x: x + 0.5, z: z + 2 } : r.at(r.length); check(`${r.name}: comes out at the end`, !seat() && Math.hypot(l().x - e.x, l().z - e.z) < 3, JSON.stringify(l())); await wait(30); check(`${r.name}: stays out`, !seat());
  }
};
