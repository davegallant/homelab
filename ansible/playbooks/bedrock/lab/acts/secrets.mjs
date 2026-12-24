// Opens the castle's secret doors with the right thing and with the wrong one, goes in and comes out. First: lab.mjs place secrets
//   lab.mjs act acts/secrets.mjs -96 74 -100
import { ItemStack } from "@minecraft/server";
import { DOORS, inRoom, inDoor } from "./secrets.js";
export default async ({ player, dim, wait, check }) => {
  const at = (p = player) => p.location, type = (q) => dim.getBlock(q)?.typeId.slice(10), KEY = { guardroom: "iron_sword", den: "book", burrow: "carrot" }, health = () => player.getComponent("health").currentValue;
  const go = async (p, x, z, ticks = 60) => { for (; ticks > 0; ticks -= 2) { const dx = x - at(p).x, dz = z - at(p).z, d = Math.hypot(dx, dz); if (d < 0.2) break; p.move(dx / d, dz / d, Math.min(0.7, d)); await wait(2); } p.stopMoving(); };
  const hold = async (p, id) => { p.setItem(new ItemStack(`minecraft:${id}`), 0, true); await wait(3); };
  for (const d of Object.values(DOORS)) {
    const q = d.door[0], m = { x: q.x + 0.5, z: q.z + 0.5 }, rx = (d.room.min.x + d.room.max.x + 1) / 2, rz = (d.room.min.z + d.room.max.z + 1) / 2, s = Math.abs(rx - m.x) > Math.abs(rz - m.z) ? [Math.sign(rx - m.x), 0] : [0, Math.sign(rz - m.z)], p = (n) => [m.x + s[0] * n, m.z + s[1] * n], open = () => d.door.every((c) => type(c) === "air"), shut = () => d.door.every((c) => type(c) === d.wall);
    player.setGameMode("Survival"); player.teleport({ x: p(-2)[0], y: q.y, z: p(-2)[1] }); await wait(50);
    const use = (who) => who.useItemInSlotOnBlock(0, d.lock, s[0] ? (s[0] > 0 ? "West" : "East") : s[1] > 0 ? "North" : "South");
    check(`${d.id}: closed, and the riddle is on the wall`, shut() && dim.getBlock(d.sign).getComponent("sign")?.getText() === d.riddle, type(d.sign));
    await hold(player, "stick"); use(player); await wait(8); check(`${d.id}: a stick does nothing`, shut());
    await hold(player, KEY[d.id]); use(player); await wait(8); check(`${d.id}: ${KEY[d.id]} opens it`, open()); check(`${d.id}: the item is still there`, player.getComponent("inventory").container.getItem(0)?.typeId.endsWith(KEY[d.id]));
    await go(player, ...p(0)); await wait(130); check(`${d.id}: it never closes on somebody in the doorway`, open() && inDoor(d, at()));
    await go(player, ...p(2.6)); check(`${d.id}: they walk in`, inRoom(d, at()), `${at().x.toFixed(1)} ${at().y.toFixed(1)} ${at().z.toFixed(1)}`); player.setItem(new ItemStack("minecraft:stick"), 0, true);
    await wait(130); check(`${d.id}: it closes behind them`, shut()); check(`${d.id}: nobody is hurt`, health() >= 20, health());
    await go(player, ...p(1), 40); await wait(4); check(`${d.id}: it opens from inside without the key`, open()); await go(player, ...p(-2.5)); check(`${d.id}: they are out`, !inRoom(d, at()) && !inDoor(d, at()));
    const pig = dim.spawnEntity("minecraft:pig", { x: p(0)[0], y: q.y, z: p(0)[1] }); for (let k = 0; k < 13; k++) { if (pig.isValid) pig.teleport({ x: p(0)[0], y: q.y, z: p(0)[1] }); await wait(10); } check(`${d.id}: nor on an animal`, open()); if (pig.isValid) pig.remove(); await wait(110); check(`${d.id}: then it closes`, shut());
  }
};
