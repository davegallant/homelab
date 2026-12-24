import { world, system, BlockTypes } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { ZONES, zoneAt } from "./zones.js";
import { RIPE, mayUse, beside } from "./protect.js";
import { isBuilder } from "./travel.js";
import { DOORS } from "./secrets.js";

// Landmarks cannot be broken or built on, but by operators. Scripts and console commands do not pass through here.
const KEY = "pimp:unprotected", short = (id) => id.replace("minecraft:", ""), here = (d) => d.id === "minecraft:overworld", told = new Map(), kinds = new Map();
const LOCKS = new Set(Object.values(DOORS).map(({ lock: { x, y, z } }) => `${x},${y},${z}`)); // a carrot opens one: secretlife.js must get the tap
let off; const free = () => (off ??= JSON.parse(world.getDynamicProperty(KEY) ?? "[]")), zone = (q) => zoneAt(q, free());
const isBlock = (item) => { if (!kinds.has(item)) kinds.set(item, !!BlockTypes.get(`minecraft:${item}`)); return kinds.get(item); };
function tell(p, z) { if (system.currentTick - (told.get(p.id) ?? -99) < 40) return; told.set(p.id, system.currentTick); system.run(() => { if (p.isValid) p.onScreenDisplay.setActionBar(`§e${z.name} is protected. Build anywhere outside it`); }); }
const safely = (f) => (e) => { try { f(e); } catch (x) { console.warn(`[pimp] protect: ${x}`); } };
export function startProtection() {
  world.beforeEvents.playerBreakBlock.subscribe(safely((e) => { const z = here(e.dimension) && zone(e.block.location); if (!z || isBuilder(e.player) || RIPE.test(short(e.block.typeId))) return; e.cancel = true; tell(e.player, z); }));
  world.beforeEvents.playerInteractWithBlock.subscribe(safely((e) => {
    const { x, y, z } = e.block.location; if (!e.itemStack || !here(e.block.dimension) || isBuilder(e.player) || (LOCKS.has(`${x},${y},${z}`) && !isBlock(short(e.itemStack.typeId)))) return; const next = zone(beside(e.block.location, e.blockFace)), at = zone(e.block.location);
    if (mayUse({ block: short(e.block.typeId), item: short(e.itemStack.typeId), sneaking: e.player.isSneaking, isBlock, at: !!at, next: !!next })) return; e.cancel = true; tell(e.player, next ?? at);
  }));
  // Whatever still got through, such as a block placed by building away from oneself
  world.afterEvents.playerPlaceBlock.subscribe(safely((e) => { const z = here(e.dimension) && zone(e.block.location); if (!z || isBuilder(e.player) || RIPE.test(short(e.block.typeId))) return; e.block.setType("minecraft:air"); tell(e.player, z); }));
  world.beforeEvents.explosion.subscribe(safely((e) => { if (here(e.dimension)) e.setImpactedBlocks(e.getImpactedBlocks().filter((b) => !zone(b.location))); }));
  // From the console: scriptevent pimp:protect pisa
  system.afterEvents.scriptEventReceive.subscribe(safely(({ id, message }) => { const z = id === "pimp:protect" && ZONES.find((q) => q.id === message.trim()); if (z) { toggle(z.id); console.warn(`[pimp] ${z.name}: ${free().includes(z.id) ? "anybody can build" : "protected"}`); } }), { namespaces: ["pimp"] });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => told.delete(playerId));
}
// For operators, in the World Menu
export async function protectMenu(p) {
  if (!isBuilder(p)) return; const f = new ActionFormData().title("Landmark protection").body("Only operators can change a protected landmark. Tap one to switch it.");
  for (const z of ZONES) f.button(`${z.name}\n${free().includes(z.id) ? "§4off: anybody can build" : "§2protected"}`);
  const { selection } = await f.show(p); if (selection !== undefined && p.isValid && isBuilder(p)) { toggle(ZONES[selection].id); return protectMenu(p); }
}
export function toggle(id) { off = free().includes(id) ? free().filter((q) => q !== id) : [...free(), id]; world.setDynamicProperty(KEY, JSON.stringify(off)); }
