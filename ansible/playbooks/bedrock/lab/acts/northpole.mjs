// Walks through the snow village: Santa's present, one a day, the people at their places, no monsters, and the show at night
//   lab.mjs act acts/northpole.mjs 16.5 69 298.5
import { PEOPLE, SANTA, HOUSES, CENTRE, GROUND } from "./northpole.js";
export default async ({ player, world, dim, wait, check }) => {
  const l = () => player.location, go = async (x, z, ticks = 300) => { for (; ticks > 0; ticks -= 2) { const dx = x - l().x, dz = z - l().z, d = Math.hypot(dx, dz); if (d < 0.5) break; player.move(dx / d, dz / d, 1); await wait(2); } player.stopMoving(); return ticks > 0; };
  const gifts = () => { const c = player.getComponent("inventory").container; let n = 0; for (let i = 0; i < c.size; i++) if (c.getItem(i)?.getLore().some((q) => /from Santa/.test(q))) n++; return n; };
  world.gameRules.doDayLightCycle = false; world.setTimeOfDay(6000); player.setGameMode("Survival"); player.setDynamicProperty("pimp:present", undefined); await wait(160);
  const all = dim.getEntities({ type: "pimp:person" }); check("Santa and three elves, once each", all.length === PEOPLE.length, all.map((e) => `${e.nameTag} ${e.location.x.toFixed(1)} ${e.location.y.toFixed(1)} ${e.location.z.toFixed(1)} who ${e.getProperty("pimp:who")}`).join("; "));
  check("at their places", PEOPLE.every(({ at }) => all.some((e) => Math.hypot(e.location.x - at.x, e.location.y - at.y, e.location.z - at.z) < 0.3)));
  check("no present yet", gifts() === 0); await go(17.5, 303); const near = await go(SANTA.x - 1.6, SANTA.z - 1); await wait(40); check("a walk to Santa gives a present", near && gifts() === 1, `${gifts()}, at ${l().x.toFixed(1)} ${l().z.toFixed(1)}`);
  check("Santa waves", dim.getEntities({ type: "pimp:person" }).find((e) => e.hasTag("person:santa"))?.getProperty("pimp:wave") === true);
  await go(17, 303); await wait(20); await go(SANTA.x - 1.6, SANTA.z - 1); await wait(60); check("only one a day", gifts() === 1, gifts());
  const h = HOUSES[3]; await go(CENTRE.x + 12, 316); await go(h.x - 6, h.z + 0.5); check("into a house through its door", await go(h.x - 0.5, h.z + 0.5), JSON.stringify(l()));
  const z = dim.spawnEntity("minecraft:zombie", { x: 16.5, y: GROUND + 1, z: 303.5 }); await wait(50); check("monsters are gone at once", !z.isValid);
  world.setTimeOfDay(14000); // the show itself is in the other pack: its one line in the log is the proof
  await wait(700); check("still healthy", player.getComponent("health").currentValue === 20, player.getComponent("health").currentValue);
};
