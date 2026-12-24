import { world, system, TextPrimitive } from "@minecraft/server";
import { PADS, LAMP, RING, flight, spot, push, off, on, path, step } from "./pads.js";

// Launch pads: step on one and fly over the castle to the other end. Only players: animals and carts are never moved.
// People keep a slow fall from the throw until they stand on the ground, so an arc that ends early, for whatever reason, ends softly
const EVERY = 2, NEAR = 64, LOST = 14, AHEAD = 16, PLANT = /grass$|fern$|flower|tulip|poppy|dandelion|daisy|bluet|cornflower|allium|orchid|snow_layer|petals|litter|carpet|torch|_sign$/;
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const flights = new Map(), last = new Map(), labels = new Map();
const under = (q, dx, dz) => dim().getBlock({ x: q.x + dx, y: q.y - 1, z: q.z + dz })?.typeId;
// Undefined while its land is not loaded
const placed = ({ pad }) => { const a = under(pad, 0, 0), b = under(pad, 1, 1); return a && b && a === `minecraft:${LAMP}` && b === `minecraft:${RING}`; };
// Land far off may not be loaded yet: it counts as free here, and is looked at again on the way
const blocked = (q) => { let b; try { b = dim().getBlock(q); } catch { return false; } return !!b && !b.isAir && !PLANT.test(b.typeId); };
const slow = (p, ticks) => p.addEffect("slow_falling", ticks, { showParticles: false });

function launch(p, pad, now) {
  const f = flight(p.location, pad); // near the pad's edge the arc is a little off the tested one, so every throw is checked against the world as it is
  if (path(f).some(blocked)) return p.onScreenDisplay.setActionBar("§eSomething is in the way of this launch pad.");
  slow(p, f.ticks + 400); flights.set(p.id, { f, t0: now }); p.onScreenDisplay.setActionBar(`§bUp and away, to ${pad.goal}!`);
  dim().playSound("firework.launch", p.location); for (let k = 0; k < 8; k++) spark("minecraft:basic_flame_particle", { x: pad.pad.x + 0.5 + Math.cos(k * 0.785), y: pad.pad.y + 0.2, z: pad.pad.z + 0.5 + Math.sin(k * 0.785) });
}
const spark = (id, q) => { try { dim().spawnParticle(id, q); } catch { /* nobody near enough to see it */ } };
function fly(p, q, now) {
  const { f } = q, t = now - q.t0, l = p.location;
  if (q.down) { if (p.isOnGround || p.isInWater || p.isFlying || t > f.ticks + 380) { flights.delete(p.id); last.set(p.id, { armed: false, since: now }); if (p.isOnGround && off(f, f.ticks, l) < 4) { dim().playSound("random.levelup", l, { pitch: 1.6, volume: 0.5 }); for (let k = 0; k < 6; k++) spark("minecraft:villager_happy", { x: l.x + Math.cos(k) * 0.8, y: l.y + 0.4, z: l.z + Math.sin(k) * 0.8 }); } p.removeEffect("slow_falling"); } return; }
  // Let go: at the end, when they fly themselves or sneak, when something holds them back, or when something new stands in the way
  if (t >= f.ticks || p.isFlying || p.isSneaking || p.isGliding || p.getComponent("riding")?.entityRidingOn || (t > 10 && p.isOnGround) || off(f, t, l) > LOST || blocked(cell(spot(f, Math.min(f.ticks, t + AHEAD))))) { q.down = true; p.clearVelocity(); return; }
  p.clearVelocity(); p.applyImpulse(push(f, t, l, EVERY)); spark("minecraft:basic_flame_particle", l); if (t % 4 === 0) spark("minecraft:villager_happy", l);
}
const cell = (q) => ({ x: Math.floor(q.x), y: Math.floor(q.y + 0.5), z: Math.floor(q.z) });
function tick() {
  const now = system.currentTick, all = here(), ids = new Set(all.map((p) => p.id));
  for (const m of [flights, last]) for (const id of m.keys()) if (!ids.has(id)) m.delete(id); // left the game, or the overworld: the slow fall runs out by itself
  for (const p of all) safe(() => {
    const q = flights.get(p.id); if (q) return fly(p, q, now);
    const pad = PADS.find((d) => on(d, p.location)), was = last.get(p.id) ?? { armed: false, since: -999 };
    const r = step({ standing: !!pad, ground: p.isOnGround, flying: p.isFlying, sneaking: p.isSneaking || p.getGameMode() === "Spectator" || !!p.getComponent("riding")?.entityRidingOn, armed: was.armed, since: was.since, now });
    last.set(p.id, { armed: r.armed, since: was.since }); if (r.go && placed(pad)) launch(p, pad, now);
  });
}
function label() {
  const all = here(); for (const d of PADS) safe(() => {
    if (!all.some((p) => Math.hypot(p.location.x - d.pad.x, p.location.z - d.pad.z) < NEAR)) return; const is = placed(d); if (is === undefined) return;
    const t = labels.get(d.id); if (!is && t) { world.primitiveShapesManager.removeText(t); labels.delete(d.id); }
    if (is && !t) { const n = new TextPrimitive({ x: d.pad.x + 0.5, y: d.pad.y + 2.6, z: d.pad.z + 0.5 }, `§l§bLaunch pad\n§rStep on to fly to ${d.goal}`); n.scale = 0.9; world.primitiveShapesManager.addText(n, dim()); labels.set(d.id, n); }
  });
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] launch pads: ${e}`); } };
export function startPads() { system.runInterval(() => safe(tick), EVERY); system.runInterval(label, 40); }
