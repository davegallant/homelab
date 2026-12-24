// Walks to the Shinkansen, rides it to the other end and gets off. One end a run: lab.mjs act acts/shinkansen.mjs
//   -55.5 13 -79.5 (from the blue platform) | -3181.5 13 2912.5 (from the pyramid's hidden shaft)
import { ENDS, YAW, LENGTH, at, along, aside } from "./shinkansen.js";
export default async ({ player, dim, wait, check, log }) => {
  const l = () => player.location, trains = () => dim.getEntities({ type: "pimp:shinkansen" }), end = l().x > -1000 ? 0 : 1, goal = ENDS[1 - end];
  const go = async (x, z, ticks = 300) => { for (; ticks > 0; ticks -= 2) { const dx = x - l().x, dz = z - l().z, d = Math.hypot(dx, dz); if (d < 0.4) break; player.move(dx / d, dz / d, 1); await wait(2); } player.stopMoving(); await wait(4); return ticks > 0; };
  player.setGameMode("Survival"); await wait(60);
  const wait0 = at(ENDS[end].a, 6), way = end ? [[-3182.5, 2904.5]] : [[-61.5, -79.5], [-61.5, -62.5], [-70.5, -62.5]]; let ok = true; for (const [x, z] of [...way, [wait0.x, wait0.z]]) ok = (await go(x, z)) && ok;
  check("on foot to the platform", ok, JSON.stringify(l())); await wait(40); check("one train waits", trains().length === 1 && Math.abs(along(trains()[0].location) - ENDS[end].a) < 0.5, trains().length); const t = trains()[0]; if (!t) return;
  await wait(20); check("nobody is seated behind the yellow line", !player.getComponent("riding"));
  const seat = at(ENDS[end].a, 2.6); await go(seat.x, seat.z, 100); check("over the line gives a seat", player.getComponent("riding")); let n = 0, last = along(l()), step = 0, off = 0;
  for (; n < 2400 && (player.getComponent("riding") || n < 100); n++) { await wait(1); if (!player.getComponent("riding")) off++; const a = along(l()); if (Math.abs(a - goal.a) > 20) step = Math.max(step, Math.abs(a - last)); last = a; if (n % 400 === 0) log(`${n / 20} s: ${Math.abs(a - ENDS[end].a).toFixed()} blocks`); }
  await wait(10); check(`arrives at ${goal.name}`, Math.abs(along(l()) - goal.a) < 6 && Math.abs(aside(l()) - 6) < 1.5 && Math.abs(l().y - 13) < 0.6, `${n / 20} s with the wait to depart, longest step ${step.toFixed(2)}, ${off} ticks off the seat, ${JSON.stringify(l())}`);
  await wait(60); check("stays off the train on the platform", !player.getComponent("riding")); check("one train, at this end", trains().length === 1 && Math.abs(along(trains()[0].location) - goal.a) < 0.5, trains().length);
  const mid = at(goal.a + (end ? 1 : -1) * 150); player.teleport(mid); await wait(100); check("somebody lost in the tunnel is brought back", Math.abs(aside(l()) - 6) < 1.5 && Math.abs(along(l()) - goal.a) < 6, JSON.stringify(l()));
};
