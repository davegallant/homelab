// Uses a hidden way out, up and down again. Start at the passage at its foot, two blocks from the lift, as printed by: node lab/acts/hatch-starts.mjs
//   lab.mjs act acts/hatches.mjs <x> <y> <z>
import { ItemStack } from "@minecraft/server";
import { FLOOR, HATCHES } from "./hatches.js";
export default async ({ player, world, dim, wait, check }) => {
  const at = () => player.location, near = (x, z, d) => Math.hypot(at().x - x - 0.5, at().z - z - 0.5) < d;
  world.gameRules.doDayLightCycle = false; world.setTimeOfDay(6000); // noon, as monsters roam the land above
  const go = async (x, z, ticks = 100) => { for (; ticks > 0; ticks -= 2) { const dx = x - at().x, dz = z - at().z, d = Math.hypot(dx, dz); if (d < 0.25) break; player.move(dx / d, dz / d, Math.min(1, d)); await wait(2); } player.stopMoving(); return ticks > 0; };
  player.setGameMode("Survival"); await wait(60);
  const hatch = Object.entries(HATCHES).find(([, h]) => near(h.lift.x, h.lift.z + 2 * h.side, 2.5));
  if (!hatch) return check("a way out starts here", false);
  const [id, { lift: l, drop: d, button: b, side, floor }] = hatch, lid = (q) => dim.getBlock(q).typeId.slice(10);
  let wet = 0; for (let x = l.x - 1; x <= d.x + 1; x++) for (let k = 1; k <= 4; k++) if (/water/.test(dim.getBlock({ x, y: FLOOR + 1, z: l.z + side * k })?.typeId)) wet++; check(`${id}: no water on the floor`, wet === 0, wet);
  await go(l.x + 0.5, l.z + 0.5 + 2 * side); player.move(0, -side, 1); let t = 0; for (; t < 400 && at().y < l.y + 0.9; t += 2) { if (at().y < FLOOR + 3) player.move(0, -side, 1); else player.stopMoving(); await wait(2); }
  check(`${id}: the lift reaches the top`, at().y >= l.y + 0.9, `y ${at().y.toFixed(1)} after ${t / 20} s`);
  for (let k = 0; k < 40 && Math.floor(at().z) === l.z; k++) { player.move(0, side, 1); await wait(2); } player.stopMoving(); await wait(10);
  const out = at(); check(`${id}: they step out onto the floor`, Math.abs(out.y - l.y - 1) < 0.6, `${out.x.toFixed(1)} ${out.y.toFixed(1)} ${out.z.toFixed(1)}`);
  await wait(120); check(`${id}: the hatch closes and matches the floor`, lid(l) === floor && lid(d) === floor, `${lid(l)}, ${lid(d)}`);
  for (const q of [l, d]) dim.getBlock(q).setType("minecraft:air"); dim.spawnItem(new ItemStack("minecraft:stick"), { x: l.x + 0.5, y: l.y + 0.2, z: l.z + 0.5 }); await wait(10); check(`${id}: a hatch left open by a restart closes, also over a floating item`, lid(l) === floor && lid(d) === floor);
  await go(d.x + 0.5, out.z); check(`${id}: the button can be pressed`, player.interactWithBlock(b)); await wait(6); check(`${id}: it opens`, lid(d) === "air", lid(d));
  await go(d.x + 0.5, d.z + 0.5, 40); await wait(110); check(`${id}: the drop is safe`, player.getComponent("health").currentValue >= 20 && at().y < FLOOR + 2, `health ${player.getComponent("health").currentValue}, y ${at().y.toFixed(1)}`);
  for (let k = 0; k < 60 && Math.abs(at().z - d.z - 0.5) < 1.6; k++) { player.jump(); player.move(0, side, 1); await wait(2); } player.stopMoving(); check(`${id}: they climb out at the foot`, Math.abs(at().z - d.z - 0.5) >= 1.5 && at().y > FLOOR + 0.8, `${at().y.toFixed(1)} ${at().z.toFixed(1)}`);
};
