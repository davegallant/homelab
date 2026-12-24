import { world, system, ItemStack } from "@minecraft/server";
import { GROUND, SITE, CORRAL, SONG, HORSES, HERDS, INGO, Race, inRanch } from "./ranch.js";

// Lon Lon Ranch: tame, saddled horses, the herds, Ingo's race and Epona's Song. Does nothing until the ranch is built.
const TAG = "ranch", BEST = "pimp:ranch", HORSE = "minecraft:horse", WAIT = 200, HERD_WAIT = 12000;
const KEEP = { initialPersistence: true }; // or the game removes animals far from any player
const dim = () => world.getDimension("overworld"), at = (id) => `ranch_${id}`;
const guard = (f) => (...a) => { try { return f(...a); } catch (e) { console.warn(`[pimp] ranch: ${e}`); } };
const corners = () => [SITE.x1, SITE.x2].flatMap((x) => [SITE.z1, SITE.z2].map((z) => ({ x, y: GROUND, z })));
let known = false, open = () => true;
export const ranchBuilt = () => open() && (known ||= dim().isChunkLoaded(corners()[0]) && dim().getBlock({ ...corners()[0], y: SITE.y1 })?.typeId === "minecraft:stone_bricks");
const visitors = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && Math.hypot(p.location.x - CORRAL.x, p.location.z - CORRAL.z) < 120);
const ridden = (h) => (h.getComponent("minecraft:rideable")?.getRiders().length ?? 0) > 0;
const speed = (horse) => (horse.name ? 0.3 : 0.24);

// The game picks a foal or a colour at random, so ask until it is the right one
function newHorse(horse) {
  const [x, y, z] = horse.at;
  for (let i = 0; i < 300; i++) {
    const h = dim().spawnEntity(HORSE, { x, y, z }, KEEP), colour = h.getComponent("minecraft:variant")?.value, mark = h.getComponent("minecraft:mark_variant")?.value;
    if (h.getComponent("minecraft:is_baby") || colour !== horse.colour || (horse.marks && !horse.marks.includes(mark))) { h.remove(); continue; }
    h.addTag(TAG); h.addTag(at(horse.id)); if (horse.name) h.nameTag = horse.name;
    h.getComponent("minecraft:tamemount").tame(false);
    return h;
  }
}
function outfit(h, horse) {
  const bag = h.getComponent("minecraft:inventory")?.container, move = h.getComponent("minecraft:movement");
  if (bag && !bag.getItem(0)) bag.setItem(0, new ItemStack("minecraft:saddle"));
  if (move && Math.abs(move.currentValue - speed(horse)) > 0.001) move.setCurrentValue(speed(horse));
}
const missing = new Map();
function tendHorse(horse) {
  const all = dim().getEntities({ type: HORSE, tags: [at(horse.id)] }).filter((h) => {
    if (h.nameTag === (horse.name ?? "")) return true;
    h.removeTag(TAG); h.removeTag(at(horse.id)); return false; // a player named it, so it is theirs now
  });
  if (!all.length) {
    if (!missing.has(horse.id)) missing.set(horse.id, system.currentTick);
    if (system.currentTick - missing.get(horse.id) < WAIT) return;
  }
  missing.delete(horse.id);
  if (!all.length) return newHorse(horse);
  // One that was ridden away has been replaced; keep one with a rider, or else the first
  const keep = all.find(ridden) ?? all[0];
  for (const h of all) if (h !== keep && !ridden(h)) h.remove(); else outfit(h, horse);
}
const herds = HERDS.map(() => ({ since: 0, next: 0 }));
function tendHerd([type, x, y, z, n], i) {
  const h = herds[i], now = system.currentTick; h.since ||= now;
  if (now - h.since < WAIT || now < h.next) return;
  h.next = now + HERD_WAIT;
  for (let k = dim().getEntities({ tags: [at(`herd${i}`)] }).length; k < n; k++) { const e = dim().spawnEntity(`minecraft:${type}`, { x: x + (k % 3) - 1, y, z: z + (k % 2) }, KEEP); e.addTag(TAG); e.addTag(at(`herd${i}`)); }
}
// The ranch is wider than the land the game loads around one player, so keep all of it loaded while somebody is there
let held;
function hold(on) {
  if (on === held) return;
  held = on;
  try { dim().runCommand(on ? `tickingarea add ${SITE.x1} 0 ${SITE.z1} ${SITE.x2} 0 ${SITE.z2} ranch true` : "tickingarea remove ranch"); } catch {} // already so
}
function tend() {
  const near = open() && visitors().length > 0; hold(near);
  if (!near || !corners().every((c) => dim().isChunkLoaded(c)) || !ranchBuilt()) { missing.clear(); herds.forEach((h) => { h.since = 0; }); return; }
  HORSES.forEach(guard(tendHorse)); HERDS.forEach(guard(tendHerd));
}

/* Ingo's race: ride east across the start line and all the way round */
const races = new Map(), secs = (ticks) => (ticks / 20).toFixed(1);
function finish(p, ticks) {
  const t = ticks / 20, best = p.getDynamicProperty(BEST), record = best === undefined || t < best;
  if (record) p.setDynamicProperty(BEST, t);
  world.sendMessage(`§6[Lon Lon Ranch]§r ${p.name} rode a lap in ${secs(ticks)}s${record ? " §6(personal best)" : ""}${t < INGO ? " §aand beat Ingo!" : ""}`);
  p.playSound("random.levelup");
}
function tickRaces() {
  for (const p of visitors()) {
    const riding = p.getComponent("minecraft:riding")?.entityRidingOn?.typeId === HORSE;
    if (!riding && !races.has(p.id)) continue;
    if (!races.has(p.id)) races.set(p.id, new Race());
    const race = races.get(p.id), event = race.update(p.location.x, p.location.z, riding, system.currentTick);
    if (event === "start") { p.playSound("note.pling"); p.onScreenDisplay.setActionBar(`§aGo! Ingo's time is ${INGO}s`); }
    else if (event === "cancel") p.onScreenDisplay.setActionBar("Lap cancelled");
    else if (event) finish(p, event.ticks);
    else if (race.running && race.elapsed(system.currentTick) > 30) p.onScreenDisplay.setActionBar(`§a${secs(race.elapsed(system.currentTick))}s`);
    if (!riding) races.delete(p.id);
  }
}

/* Epona's Song: D B A, twice */
const TUNE = [[0, 0.794], [8, 0.667], [16, 0.595], [40, 0.794], [48, 0.667], [56, 0.595]];
let playing = false;
export function callEpona(p) {
  const epona = dim().getEntities({ type: HORSE, tags: [at("epona")] }).find((h) => h.isValid);
  if (!epona) return p.sendMessage("Epona is on her way. Try again in a moment.");
  if (ridden(epona)) return p.sendMessage("Somebody is riding Epona right now.");
  const l = p.location, y = Math.floor(l.y), clear = (q) => [0, 1].every((h) => dim().getBlock({ x: q.x, y: y + h, z: q.z })?.isAir);
  const spot = [[3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]].map(([a, b]) => ({ x: Math.floor(l.x) + a + 0.5, y, z: Math.floor(l.z) + b + 0.5 })).find(clear);
  if (!spot) return p.sendMessage("There is no room for Epona here.");
  epona.teleport(spot, { dimension: dim(), facingLocation: l }); dim().playSound("mob.horse.idle", spot);
  for (let i = 0; i < 12; i++) dim().spawnParticle("minecraft:heart_particle", { x: spot.x + Math.random() * 2 - 1, y: y + 1 + Math.random(), z: spot.z + Math.random() * 2 - 1 });
}
export function playSong(p) {
  if (playing) return;
  playing = true;
  for (const [t, pitch] of TUNE) system.runTimeout(guard(() => dim().playSound("note.flute", { x: SONG.x + 0.5, y: SONG.y, z: SONG.z + 0.5 }, { pitch, volume: 2 })), t + 1);
  system.runTimeout(guard(() => { playing = false; if (p.isValid && inRanch(p.location)) callEpona(p); }), 76);
}
// isOpen lets buildpack pause the ranch while it is being built or taken away
export function startRanch(isOpen) {
  if (isOpen) { open = isOpen; known = true; } // it knows; on a superflat world the corner stone is below the bottom
  system.runInterval(guard(tend), 40); system.runInterval(guard(tickRaces), 2);
  world.afterEvents.buttonPush.subscribe(guard(({ source, block }) => { if (source?.typeId === "minecraft:player" && block.x === SONG.x && block.y === SONG.y && block.z === SONG.z && ranchBuilt()) playSong(source); }));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => races.delete(playerId));
}
