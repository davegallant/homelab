import { world, system } from "@minecraft/server";
import { DOORS, NOTE, OPEN, fits, inDoor, wantsOut } from "./secrets.js";
import { hatch } from "./hatchrules.js";

// The secret doors of the castle. They are on no menu and have no floating labels: only a riddle on the wall beside each.
const NEAR = 32, EVERY = 2, AIR = "minecraft:air";
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld"), at = (q) => dim().getBlock(q), key = (q) => `${q.x},${q.y},${q.z}`;
const LOCKS = new Map(Object.values(DOORS).map((d) => [key(d.lock), d])), until = new Map(), pressed = new Set(), written = new Set(), hinted = new Map();
const mid = (q) => ({ x: q.x + 0.5, y: q.y + 0.5, z: q.z + 0.5 });
// The lamp or the lock, so that nobody is shut in when one of them is taken away
const placed = (d) => at(d.lamp)?.typeId === "minecraft:sea_lantern" || at(d.lock)?.typeId === `minecraft:${d.stone}`;

function show(d, q, text) { const s = at(q)?.getComponent("sign"); if (!s) return false; if (s.getText() !== text) s.setText(text); s.setWaxed(true); return true; }
function tickDoor(d, now, players) {
  const cells = d.door.map(at); if (cells.some((b) => !b) || !placed(d)) return;
  if (!written.has(d.id) && show(d, d.sign, d.riddle) && show(d, d.note, NOTE)) written.add(d.id);
  const wall = `minecraft:${d.wall}`; if (cells.some((b) => !b.isAir && b.typeId !== wall)) return; // somebody built in the doorway: it is theirs
  const open = cells.some((b) => b.isAir), inLift = players.some((p) => p.getGameMode() !== "Spectator" && wantsOut(d, p.location));
  const occupied = open && dim().getEntities({ location: mid(d.door[0]), maxDistance: 5 }).some((e) => e.typeId !== "minecraft:item" && inDoor(d, e.location, e.typeId === "minecraft:player" ? 0.3 : 0.8)); // pets, horses and carts too
  const what = hatch({ open, until: until.get(d.id) ?? 0, now, occupied, pressed: pressed.delete(d.id), inLift });
  if (what === "open") { until.set(d.id, now + OPEN); if (cells.some((b) => !b.isAir)) { for (const b of cells) b.setType(AIR); noise("tile.piston.out", d); } }
  if (what === "close") { for (const b of cells) b.setType(wall); noise("tile.piston.in", d); }
}
const noise = (id, d) => { try { const q = mid(d.door[1]); dim().playSound(id, q, { pitch: 0.7 }); for (let k = 0; k < 6; k++) dim().spawnParticle("minecraft:basic_smoke_particle", { x: q.x + Math.random() - 0.5, y: q.y - Math.random(), z: q.z + Math.random() - 0.5 }); } catch { /* only for show */ } };
function tick() {
  const now = system.currentTick, players = here(); // each door on its own: a fault in one must not shut somebody in behind another
  for (const d of Object.values(DOORS)) if (players.some((p) => Math.hypot(p.location.x - d.lock.x, p.location.z - d.lock.z) < NEAR)) safe(() => tickDoor(d, now, players));
}
// The right item on the odd stone. The item itself is not used: a carrot is not eaten, a book does not open
function touch(e) {
  const d = e.block.dimension.id === "minecraft:overworld" && LOCKS.get(key(e.block.location)); if (!d || e.block.typeId !== `minecraft:${d.stone}` || !e.itemStack) return;
  const p = e.player, right = fits(d, e.itemStack.typeId), now = system.currentTick; if (right) e.cancel = true; if (!e.isFirstEvent) return;
  system.run(() => safe(() => {
    if (!p.isValid) return; if (right) { pressed.add(d.id); p.onScreenDisplay.setActionBar(d.open); p.playSound("random.levelup", { pitch: 1.4, volume: 0.6 }); }
    else if (now - (hinted.get(p.id) ?? -99) > 40) { hinted.set(p.id, now); p.onScreenDisplay.setActionBar(d.hint); }
  }));
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] secret doors: ${e}`); } };
export function startSecrets() {
  world.beforeEvents.playerInteractWithBlock.subscribe((e) => safe(() => touch(e))); world.afterEvents.playerLeave.subscribe(({ playerId }) => hinted.delete(playerId));
  system.runInterval(() => safe(tick), EVERY);
}
