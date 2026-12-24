// lab.mjs act acts/mummies.mjs -3173.5 114 2931.5   King Khufu wakes, follows a visitor, and goes back to bed
const X = -3182, Y = 114, Z = 2914;
export default async ({ player, dim, wait, check }) => {
  const king = () => dim.getEntities({ type: "pimp:mummy" }).find((e) => e.getProperty("pimp:king")), lid = (i) => dim.getBlock({ x: X + i, y: Y + 1, z: Z + 14 })?.typeId.slice(10), away = (e) => Math.hypot(e.location.x - player.location.x, e.location.z - player.location.z);
  const until = async (f, ticks) => { for (let k = 0; k < ticks; k += 5) { if (f()) return true; await wait(5); } return false; };
  player.teleport({ x: X + 8.5, y: Y, z: Z + 17.5 }); check("the king is in his coffin", await until(() => king(), 200));
  check("only one king", dim.getEntities({ type: "pimp:mummy" }).filter((e) => e.getProperty("pimp:king")).length === 1);
  check("asleep under a closed lid", !king()?.getProperty("pimp:up") && lid(1) === "polished_granite_slab", `${lid(1)}`);
  player.teleport({ x: X + 3.5, y: Y, z: Z + 14.5 }); check("he wakes when someone comes close", await until(() => king()?.getProperty("pimp:up"), 100)); check("the lid is off", lid(0) === "air" && lid(1) === "air", `${lid(0)}`);
  player.teleport({ x: X + 8.5, y: Y, z: Z + 16.5 }); check("he follows", await until(() => away(king()) < 2.2, 300), away(king()).toFixed(1)); check("on the floor", Math.abs(king().location.y - Y) < 0.15, king().location.y.toFixed(2));
  await wait(60); const health = player.getComponent("health"); check("he hurts nobody", health.currentValue === health.effectiveMax);
  king().applyDamage(50); await wait(10); check("and cannot be killed", !!king());
  player.teleport({ x: X + 7.5, y: Y, z: Z + 7.5 }); check("he goes back to bed when the room is empty", await until(() => !king().getProperty("pimp:up"), 600)); await wait(100); check("and the lid closes", lid(0) === "polished_granite_slab" && lid(1) === "polished_granite_slab");
};
