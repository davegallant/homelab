// lab.mjs act acts/arena.mjs -292.5 67 -96.5   Every wave of the Colosseum at noon, against a player who only stands there
const MIDDLE = { x: -292.5, y: 67, z: -96.5 }, TAG = "pimp_arena", WAVES = ["husk", "spider", "bogged", "vindicator", "ravager"];
export default async ({ player, world, dim, wait, check }) => {
  const mobs = () => dim.getEntities({ tags: [TAG] }), health = () => player.getComponent("minecraft:health"), gate = () => dim.getBlock({ x: -293, y: 67, z: -55 }).typeId, depth = (p) => Math.hypot((p.x - MIDDLE.x) / 24.5, (p.z - MIDDLE.z) / 42);
  world.gameRules.doDayLightCycle = false; world.setTimeOfDay(6000); await wait(100);
  const stray = dim.spawnEntity("minecraft:zombie", MIDDLE); await wait(10); check("other monsters are removed", !stray.isValid);
  check("the gates are open before the fight", gate() === "minecraft:air", gate()); player.runCommand("scriptevent pimp:arena"); await wait(20); check("the gates close", gate() === "minecraft:iron_bars", gate());
  for (const kind of WAVES) {
    for (let i = 0; i < 60 && !mobs().length; i++) await wait(5);
    const all = mobs(), full = all.map((m) => m.getComponent("minecraft:health").currentValue); check(`${kind}: the right mobs come`, all.length && all.every((m) => m.typeId === `minecraft:${kind}`), `${all.length}`);
    // "target" stays empty even while a mob attacks, so judge by who came close or drew blood
    const keen = new Set(); const costs = {}; let hits = 0, out = 0; const off = world.afterEvents.entityHurt.subscribe(({ hurtEntity, damage, damageSource: { damagingEntity: by, cause } }) => { if (hurtEntity.hasTag(TAG) && by?.id !== player.id) { const k = `${cause} by ${by?.typeId ?? "nobody"}`; costs[k] = (costs[k] ?? 0) + damage; } if (hurtEntity.id === player.id && by?.hasTag(TAG)) { hits++; keen.add(by.id); } });
    for (let i = 0; i < 90 && (hits < 3 || keen.size < all.length); i++) { await wait(5); health().resetToMaxValue(); for (const m of all) if (m.isValid) { const l = m.location, q = player.location; if (Math.hypot(l.x - q.x, l.z - q.z) < (kind === "bogged" ? 9 : 4)) keen.add(m.id); if (depth(l) > 1.05) out++; } }
    world.afterEvents.entityHurt.unsubscribe(off);
    check(`${kind}: all of them go for the player`, keen.size === all.length, `${keen.size} of ${all.length}`); check(`${kind}: they land hits`, hits > 0, `${hits}`); check(`${kind}: nobody climbs out`, !out, `${out}`);
    const lost = all.reduce((n, m, i) => n + full[i] - (m.isValid ? m.getComponent("minecraft:health").currentValue : 0), 0), friendly = Object.entries(costs).filter(([k]) => /by minecraft/.test(k)).reduce((n, [, v]) => n + v, 0);
    check(`${kind}: only their own side's stray shots hurt them`, lost <= friendly + 0.01, `lost ${lost}, ${JSON.stringify(costs)}`);
    all.forEach((m) => m.isValid && m.remove()); await wait(20);
  }
  await wait(40); check("winning puts the player in the front row", player.location.y > 70, `y ${player.location.y}`); check("the gates open again", gate() === "minecraft:air", gate()); check("the sword is taken back", ![...Array(36).keys()].some((i) => player.getComponent("minecraft:inventory").container.getItem(i)?.typeId === "minecraft:diamond_sword"));
};
