// "Teleport" in the World Menu to a landmark: a seat on the train at the nearest station, and a ride.
//   lab.mjs act acts/booked.mjs 90.5 71 113.5
import { STATIONS, stop } from "./shinkansen.js";
export default async ({ player, dim, wait, check }) => {
  const l = () => player.location, by = (id, far) => { const q = stop(id); return Math.hypot(l().x - q.x, l().z - q.z) < far && Math.abs(l().y - q.y) < 2; }, from = "palace", to = "bigben", book = async (id) => { player.addTag(`ride_${id}`); for (let n = 0; n < 60 && player.hasTag(`ride_${id}`); n++) await wait(1); await wait(5); };
  player.setGameMode("Survival"); await book(to); check(`on the platform of ${STATIONS[from].name}`, by(from, 12), JSON.stringify(l()));
  let n = 0; for (; n < 500 && !player.getComponent("riding"); n += 5) await wait(5); check("in a seat without a step", n < 500, `${n / 20} s`);
  for (n = 0; n < 1000 && !by(to, 10); n += 5) await wait(5); await wait(40); check("arrives at Big Ben", by(to, 12), `${n / 20} s, ${JSON.stringify(l())}`); check("on foot, one train", !player.getComponent("riding") && dim.getEntities({ type: "pimp:shinkansen" }).length === 1);
  const q = { ...l() }; await book(to); await wait(100); check("already there: no ride", !player.getComponent("riding") && by(to, 12), JSON.stringify(q));
  await book("bunker"); for (n = 0; n < 300 && !player.getComponent("riding"); n += 5) await wait(5); check("and on from there", !!player.getComponent("riding"), `${n / 20} s`);
};
