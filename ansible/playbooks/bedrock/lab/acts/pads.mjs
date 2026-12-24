// Flies every launch pad, lands without harm in survival, and is not thrown again. First: lab.mjs place pads
//   lab.mjs act acts/pads.mjs -86 74 -100
import { PADS } from "./pads.js";
export default async ({ player, dim, world, wait, check, log }) => {
  world.gameRules.doDayLightCycle = false; world.setTimeOfDay(6000);
  const at = () => player.location, far = (q) => Math.hypot(at().x - q.x - 0.5, at().z - q.z - 0.5), health = () => player.getComponent("health").currentValue;
  const go = async (q) => { for (let k = 0; k < 60 && far(q) > 0.3; k++) { const dx = q.x + 0.5 - at().x, dz = q.z + 0.5 - at().z, d = Math.hypot(dx, dz); player.move(dx / d, dz / d, Math.min(1, d)); await wait(2); if (at().y > q.y + 1.5) break; } player.stopMoving(); };
  const land = async () => { let top = at().y, t = 0; for (; t < 400; t += 2) { await wait(2); top = Math.max(top, at().y); if (t > 30 && player.isOnGround) break; } return { top, t }; };
  for (const [mode, p] of [...PADS.map((q) => ["Survival", q]), ["Creative", PADS[0]]]) {
    player.setGameMode(mode); player.teleport({ x: p.land.x + 0.5, y: p.land.y, z: p.land.z + 0.5 }); await wait(40); await go(p.pad);
    const { top, t } = await land(), l = at(); check(`${mode} ${p.id}: lands where it should`, far(p.to) < 2 && Math.abs(l.y - p.to.y) < 0.6, `${l.x.toFixed(1)} ${l.y.toFixed(1)} ${l.z.toFixed(1)}, ${far(p.to).toFixed(1)} off, ${Math.round(top - p.pad.y)} high, ${(t / 20).toFixed(1)} s`);
    await wait(40); check(`${mode} ${p.id}: unhurt, stays there, and the slow fall is over`, health() >= 20 && far(p.to) < 2 && !player.getEffect("slow_falling"), `health ${health()}, ${far(p.to).toFixed(1)} off, slow fall ${player.getEffect("slow_falling")?.duration ?? "over"}`);
  }
  const p = PADS[0], mid = { x: p.pad.x + 0.5, y: p.pad.y, z: p.pad.z + 0.5 }; player.setGameMode("Survival");
  player.teleport({ x: p.land.x + 0.5, y: p.land.y, z: p.land.z + 0.5 }); await wait(40);
  const pig = dim.spawnEntity("minecraft:pig", mid); await wait(40); check("an animal on the pad stays", pig.location.y < p.pad.y + 1); pig.remove();
  player.isSneaking = true; await go(p.pad); await wait(30); check("somebody who sneaks stays", at().y < p.pad.y + 1, at().y); player.isSneaking = false;
  player.teleport({ x: p.land.x + 0.5, y: p.land.y, z: p.land.z + 0.5 }); await wait(60); const q = { x: p.pad.x, y: p.pad.y + 1, z: p.pad.z }, high = { x: p.pad.x + 0, y: p.pad.y + 3, z: p.pad.z };
  dim.getBlock(high).setType("minecraft:glass"); await go(p.pad); await wait(30); check("a block over the pad: nobody is thrown", at().y < q.y && !player.getEffect("slow_falling")); dim.getBlock(high).setType("minecraft:air");
  player.teleport({ x: p.land.x + 0.5, y: p.land.y, z: p.land.z + 0.5 }); await wait(60); await go(p.pad); await wait(30); const y = at().y; player.isSneaking = true; await wait(4); player.isSneaking = false; let n = 0; for (; n < 800 && !player.isOnGround; n += 5) await wait(5);
  check("letting go half way is a soft fall", y > p.pad.y + 10 && player.isOnGround && health() >= 20, `from ${Math.round(y - p.pad.y)} up, ${n / 20} s, health ${health()}`); await wait(10); check("and the slow fall ends", !player.getEffect("slow_falling"));
};
