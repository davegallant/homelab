// Walks to the Shinkansen, rides it to another station and gets off. One ride a run: lab.mjs act acts/shinkansen.mjs <start>
// Starts: -55.5 13 -79.5 (the bunker's concourse) | -3181.5 13 2912.5 (the pyramid's hidden shaft) | 556.5 13 -695.5 (Machu Picchu's)
// | or one printed by hatch-starts.mjs, for the Colosseum -299.5 13 -104.5 and for the ranch 177.5 13 -50.5, round their corners.
// It rides to TO or, without one, from the bunker to the newest station, from there to the pyramid, from the pyramid to the bunker.
const TO = undefined;
import { STATIONS, stop, spotAt, local, near } from "./shinkansen.js";
export default async ({ player, dim, wait, check, log }) => {
  const IDS = Object.keys(STATIONS), l = () => player.location, trains = () => dim.getEntities({ type: "pimp:shinkansen" }), from = IDS.find((id) => near(l(), id)), to = TO ?? (from === "bunker" ? IDS.at(-1) : from === "pyramid" ? "bunker" : "pyramid"), there = (id, q, p, far = 0.5) => { const [e, s] = local(id, q); return Math.abs(e - 24) < far && Math.abs(s - p) < 1.5; };
  const go = async (x, z, ticks = 300) => { for (; ticks > 0; ticks -= 2) { const dx = x - l().x, dz = z - l().z, d = Math.hypot(dx, dz); if (d < 0.4) break; player.move(dx / d, dz / d, 1); await wait(2); } player.stopMoving(); await wait(4); return ticks > 0; };
  player.setGameMode("Survival"); player.addTag(`to_${to}`); await wait(60); log(`from ${from} to ${to}`);
  const door = spotAt(from, Math.min(40, Math.max(6, local(from, l())[0])), 7.5), wait0 = stop(from, 6), way = from === "bunker" ? [[-61.5, -79.5], [-61.5, -62.5], [-70.5, -62.5]] : [[door.x, door.z]]; let ok = true; for (const [x, z] of [...way, [wait0.x, wait0.z]]) ok = (await go(x, z)) && ok;
  check("on foot to the platform", ok, JSON.stringify(l())); await wait(40); check("one train waits", trains().length === 1 && there(from, trains()[0].location, 0), trains().length); if (!trains()[0]) return;
  await wait(20); check("nobody is seated behind the yellow line", !player.getComponent("riding"));
  // A train left at the far end, saved with its land: it must be gone before the ride gets there
  const g = stop(to), box = `${Math.floor(g.x)} 0 ${Math.floor(g.z)} ${Math.floor(g.x)} 0 ${Math.floor(g.z)}`; dim.runCommand(`tickingarea add ${box} stray true`); await wait(100); const stray = dim.spawnEntity("pimp:shinkansen", g); await wait(1); dim.runCommand("tickingarea remove stray"); await wait(100); log(`left-over train still loaded: ${stray.isValid}`);
  const seat = stop(from, 2.6); await go(seat.x, seat.z, 60); check("over the line gives a seat", player.getComponent("riding")); let jumps = 0, met = 0, n = 0, step = 0, off = 0, last = { ...l() };
  for (; n < 1000 && (player.getComponent("riding") || off < 40); n++) { await wait(1); if (trains().filter((e) => Math.hypot(e.location.x - l().x, e.location.z - l().z) < 60).length > 1) met++; off = player.getComponent("riding") ? 0 : off + 1; const s = Math.hypot(l().x - last.x, l().z - last.z); if (s > 100) jumps++; else step = Math.max(step, s); last = { ...l() }; }
  await wait(10); check(`arrives at ${STATIONS[to].name}`, there(to, l(), 6, 6) && Math.abs(l().y - 13) < 0.6, `longest step ${step.toFixed(2)}, ${JSON.stringify(l())}`);
  await wait(60); check("stays off the train on the platform", !player.getComponent("riding")); check("one train, at this end", trains().length === 1 && there(to, trains()[0].location, 0), trains().length);
  check("goes through the dark once", jumps === 1, jumps); check("never meets another train", !met, `${met} ticks`); check("the ride is under 30 seconds", n - 40 < 600, (n - 40) / 20);
  player.teleport(spotAt(to, 150)); await wait(100); check("somebody lost in the tunnel is brought back", there(to, l(), 6, 6), JSON.stringify(l()));
};
