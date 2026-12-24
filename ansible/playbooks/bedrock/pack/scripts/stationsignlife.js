import { world, system, TextPrimitive } from "@minecraft/server";
import { ENTRANCES, guide } from "./stationsigns.js";

// The labels over the stations' entrances, seen through walls from nearby, and the guide that leads there from the World Menu
const LONG = 2400, EVERY = 10, dim = () => world.getDimension("overworld"), led = new Map();
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] station signs: ${e}`); } };
export function leadToStation(p) {
  if (p.dimension.id !== "minecraft:overworld") return p.sendMessage("§eThe trains run in the overworld.");
  led.set(p.id, { id: guide(p.location).id, until: system.currentTick + LONG }); p.playSound("random.orb"); p.sendMessage("§b[Shinkansen]§r Follow the sparks to the nearest train station.");
}
function lead() {
  const now = system.currentTick; for (const [pid, g] of led) {
    const p = world.getEntity(pid); if (!p?.isValid || now > g.until || p.dimension.id !== "minecraft:overworld") { led.delete(pid); continue; }
    const { done, sparks, text } = guide(p.location, g.id); p.onScreenDisplay.setActionBar(text); for (const q of sparks) try { p.spawnParticle("minecraft:endrod", q); } catch { /* the land there may still be loading */ }
    if (done) { led.delete(pid); p.playSound("random.levelup"); }
  }
}
export function startStationSigns() {
  system.runTimeout(() => { for (const { at, text } of ENTRANCES) safe(() => { const t = new TextPrimitive(at, text); t.scale = 0.9; t.depthTest = false; t.maximumRenderDistance = 40; world.primitiveShapesManager.addText(t, dim()); }); console.warn(`[pimp] ${ENTRANCES.length} station signs up`); }, 60);
  system.runInterval(() => safe(lead), EVERY);
}
