// Wave fights in the Colosseum. Players borrow survival mode and are pulled out before they can die.
import { world, system, ItemStack, GameMode, BlockVolume } from "@minecraft/server";
import { CENTER, GROUND, GATES, DOORS, SEAT, depth, onSand } from "./colosseum.js";

export const TAG = "pimp_arena", MIDDLE = { x: CENTER.x + 0.5, y: GROUND + 1, z: CENTER.z + 0.5 };
const SWORD = "§cArena Sword", FIGHT = "pimp:mode";
export const WAVES = [["husk", 5], ["spider", 6], ["bogged", 6], ["vindicator", 5], ["ravager", 1]];
let arena = null, barred, cheer = () => {};
const dim = () => world.getDimension("overworld");
const fighters = () => world.getAllPlayers().filter((p) => p.getDynamicProperty(FIGHT));
const mobs = () => dim().getEntities({ tags: [TAG] });
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function leave(p, msg) {
  const mode = p.getDynamicProperty(FIGHT);
  if (!mode) return;
  p.setGameMode(mode); p.setDynamicProperty(FIGHT, undefined);
  p.getComponent("minecraft:health")?.resetToMaxValue(); p.extinguishFire(); p.removeEffect("resistance");
  const inv = p.getComponent("minecraft:inventory").container;
  for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.nameTag === SWORD) inv.setItem(i, undefined);
  p.teleport(SEAT, { dimension: dim(), facingLocation: MIDDLE }); p.playSound("mob.endermen.portal"); if (msg) p.onScreenDisplay.setTitle(msg);
}
export const clearMobs = () => mobs().forEach((m) => m.remove());
function endArena(msg) { clearMobs(); chase.clear(); fighters().forEach((p) => leave(p, msg)); arena = null; }
export function startArena(p) {
  if (arena && arena.wave >= 0) return p.sendMessage("A fight is already running.");
  if (p.getDynamicProperty(FIGHT)) return;
  p.setDynamicProperty(FIGHT, p.getGameMode()); p.teleport(MIDDLE, { dimension: dim() }); p.setGameMode(GameMode.Survival);
  p.addEffect("resistance", 20 * 900, { amplifier: 1, showParticles: false });
  const s = new ItemStack("minecraft:diamond_sword", 1); s.nameTag = SWORD; p.getComponent("minecraft:inventory").container.addItem(s);
  if (!arena) clearMobs(); // left over from a restart
  arena ??= { wave: -1, at: system.currentTick + 200 };
  world.sendMessage("§c[Colosseum]§r A fight starts in 10 seconds. Join from the World Menu.");
}

// Iron bars close both fighters' gates during a fight
function bar(on) {
  if (on === barred || !GATES.every(({ from }) => dim().isChunkLoaded(from))) return;
  for (const { from, to } of GATES) dim().fillBlocks(new BlockVolume(from, to), on ? "minecraft:iron_bars" : "minecraft:air", { blockFilter: { includeTypes: [on ? "minecraft:air" : "minecraft:iron_bars", "minecraft:snow_layer"] } });
  barred = on;
}
function release(type, count) {
  const list = fighters(), near = (d) => Math.min(...list.map((p) => far(p.location, d))), doors = [...DOORS].sort((a, b) => near(a) - near(b)).slice(0, 5);
  for (let i = 0; i < count; i++) {
    const { x, y, z } = doors[i % doors.length], k = Math.floor(i / doors.length) * 1.2, m = dim().spawnEntity(`minecraft:${type}`, { x: x + (x < MIDDLE.x ? k : -k), y, z });
    m.addTag(TAG); m.addEffect("fire_resistance", 20 * 3600, { showParticles: false }); // the sun burns some of them
  }
}
// Most mobs notice nobody more than 16 blocks away, and the sand is wider than that, so they are marched in from the
// doors. Spiders ignore people in daylight; a blow from a fighter, healed at once, sets them off.
// Each is struck once: every blow also knocks
// it back. One that has not come closer after three seconds is marched further in before the next blow.
const NOTICE = 10, chase = new Map();
function rouse(m) {
  const p = fighters().sort((a, b) => far(a.location, m.location) - far(b.location, m.location))[0], health = m.getComponent("minecraft:health"); if (!p || !health) return;
  const x = p.location.x - m.location.x, z = p.location.z - m.location.z, d = Math.hypot(x, z), v = m.getVelocity(), now = system.currentTick, last = chase.get(m.id) ?? { reach: NOTICE };
  if (!last.at && d > last.reach) { m.setRotation({ x: 0, y: (Math.atan2(-x, z) * 180) / Math.PI }); if (m.isOnGround && Math.hypot(v.x, v.z) < 0.3) m.applyImpulse({ x: (x / d) * 0.3, y: 0, z: (z / d) * 0.3 }); return; }
  if (last.at) {
    if (d < 4 || d < last.d - 1) { last.d = d; last.at = now; } else if (now - last.at > 60) chase.set(m.id, { reach: Math.max(4, last.reach - 3) });
    return;
  }
  chase.set(m.id, { reach: last.reach, d, at: now }); const was = health.currentValue; if (was > 1 && m.applyDamage(1, { cause: "entityAttack", damagingEntity: p })) health.setCurrentValue(was);
}
export function tickArena() {
  for (const p of fighters()) {
    const h = p.getComponent("minecraft:health")?.currentValue ?? 20;
    if (h <= 7) leave(p, "§cKnocked out"); else if (!arena || p.dimension.id !== "minecraft:overworld" || depth(p.location.x - 0.5, p.location.z - 0.5) > 2) leave(p, "§7You left the arena");
  }
  bar(!!arena);
  if (!arena) return;
  if (!fighters().length) return endArena();
  if (arena.at) {
    if (system.currentTick < arena.at) return;
    arena.at = 0; arena.wave++;
    const [type, n] = WAVES[arena.wave]; release(type, type === "ravager" ? 1 : n + 2 * (fighters().length - 1));
    fighters().forEach((p) => { p.onScreenDisplay.setTitle(`§cWave ${arena.wave + 1}`); p.playSound("raid.horn"); });
    return;
  }
  const left = mobs();
  if (!left.length) { if (arena.wave + 1 >= WAVES.length) { endArena("§6Champion!"); cheer(); } else arena.at = system.currentTick + 80; return; }
  for (const m of left) if (!onSand(m.location)) m.teleport(MIDDLE);
  left.forEach(rouse);
}
export const onWin = (f) => { cheer = f; };
