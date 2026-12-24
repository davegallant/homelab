import { world, system, ItemStack } from "@minecraft/server";
import { REACH, WATCH, toss, choose, sits, run, next } from "./fetch.js";

// Fetch: use a stick near your own dog, and it runs, picks it up and brings it back. Vanilla wolves, steered with small pushes:
// nothing of the dog is changed, so whatever ends a game (a restart too) leaves an ordinary dog and at most an ordinary stick on the ground
const STICK = "minecraft:stick", OWNER = "pimp:owner", SITS = "pimp:sits", WOLF = "minecraft:wolf", BAD = /lava|fire|magma|cactus|berry|powder_snow|portal/;
const games = new Map(), seen = new Map(), touched = new Map(), told = new Map();
const tamed = (e) => e.hasComponent("minecraft:is_tamed"), sitting = (e) => e.getDynamicProperty(SITS) === true, state = (e) => ({ tamed: tamed(e), sitting: sitting(e) }), sit = (e, now) => { if (now !== sitting(e)) e.setDynamicProperty(SITS, now || undefined); };
const name = (e) => e.nameTag || "Your dog", busy = (id) => [...games.values()].some((g) => g.dog.id === id), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const bar = (p, text) => p.isValid && p.onScreenDisplay.setActionBar(text), sound = (d, id, q, o) => { try { d.playSound(id, q, o); } catch { /* land not loaded */ } };
const hearts = (d, l) => { for (let k = 0; k < 5; k++) try { d.spawnParticle("minecraft:heart_particle", { x: l.x + Math.cos(k * 1.26) * 0.5, y: l.y + 0.9, z: l.z + Math.sin(k * 1.26) * 0.5 }); } catch { /* only for show */ } };

function hint(p, text) { const now = system.currentTick; if (now - (told.get(p.id) ?? -999) < 100) return; told.set(p.id, now); bar(p, text); }
function start(p) {
  const c = p.getComponent("minecraft:inventory")?.container, i = p.selectedSlotIndex, s = c?.getItem(i); if (s?.typeId !== STICK || p.getGameMode() === "Spectator") return;
  if (games.has(p.id)) return hint(p, "§eWait for the first stick to come back.");
  const near = p.dimension.getEntities({ type: WOLF, location: p.location, maxDistance: REACH }), d = choose(near.map((e) => ({ id: e.id, e, ...state(e), owner: e.getDynamicProperty(OWNER), busy: busy(e.id), leashed: !!e.getComponent("minecraft:leashable")?.isLeashed, far: gap(e.location, p.location) })), p.id);
  if (!d) return near.some((e) => tamed(e) && sitting(e)) ? hint(p, "§eA dog that sits does not fetch. Let it stand up first.") : undefined;
  const v = p.getViewDirection(), h = p.getHeadLocation(), one = s.clone(); one.amount = 1; // a stick with a name or lore stays the same stick
  const thrown = one.clone(); thrown.setLore([`§7Thrown by ${p.name}`]); // a mark of its own, or two sticks side by side would become one stack
  const stick = p.dimension.spawnItem(thrown, { x: h.x + v.x * 0.5, y: h.y, z: h.z + v.z * 0.5 }); if (s.amount > 1) { s.amount--; c.setItem(i, s); } else c.setItem(i, undefined);
  stick.clearVelocity(); stick.applyImpulse(toss(v)); sound(p.dimension, "random.bow", p.location, { pitch: 0.7, volume: 0.6 }); sound(p.dimension, "mob.wolf.bark", d.e.location);
  games.set(p.id, { p, dog: d.e, dim: p.dimension, stick, stickId: stick.id, one, leg: "out", t0: system.currentTick, still: 0, was: d.e.location });
}
// Gives the stick back: into the inventory, or at the owner's feet when that is full
function give(g) { if (g.stick.isValid) g.stick.remove(); if (!g.p.isValid) return; const left = g.p.getComponent("minecraft:inventory")?.container?.addItem(g.one); if (left) g.p.dimension.spawnItem(left, g.p.location); }
// Ground ahead that would hurt a pet: a long drop, lava, fire and the like
function danger(g, dir, l) {
  const y = Math.floor(l.y + 0.1); for (const n of [0.8, 1.5]) { const x = Math.floor(l.x + dir.x * n), z = Math.floor(l.z + dir.z * n); let floor = false; for (let k = 1; k >= -4 && !floor; k--) { const b = g.dim.getBlock({ x, y: y + k, z }); if (!b) return true; if (BAD.test(b.typeId)) return true; if (k < 1 && !b.isAir) floor = true; } if (!floor) return true; }
  return false;
}
function play(g, now) {
  const { p, dog, stick } = g, okDog = dog.isValid && dog.dimension.id === g.dim.id && !sitting(dog), okOwner = p.isValid && p.dimension.id === g.dim.id && p.getComponent("health")?.currentValue > 0, l = okDog && dog.location, ticks = now - g.t0;
  const to = g.leg === "out" ? stick.isValid && stick.location : okOwner && p.location; let r = l && to && run(l, dog.getVelocity(), to, { ground: dog.isOnGround, wet: dog.isInWater, still: g.still });
  if (r) { g.still = Math.hypot(l.x - g.was.x, l.z - g.was.z) < 0.05 && ticks > 12 ? g.still + 1 : 0; g.was = l; }
  const what = next({ leg: g.leg, far: r ? r.far : 99, stick: stick.isValid, owner: okOwner, dog: okDog, ticks, stuck: g.still > 60 });
  if (what === "run") {
    if (g.leg === "out" && ticks < WATCH) return; // it watches the stick fly
    if (danger(g, r.dir, l)) { if (g.leg === "out" && stick.isOnGround) { bar(p, `§e${name(dog)} does not dare to go there. Here is your stick.`); return end(g); } r = undefined; g.still++; } // on the way back it waits a little for the owner
    if (r) { dog.applyImpulse(r.push); dog.setRotation({ x: 0, y: r.yaw }); }
    if (g.leg === "back") carry(g, l, r?.dir); return;
  }
  if (what === "pick") { g.leg = "back"; g.t0 = now; g.still = 0; sound(g.dim, "random.pop", l); carry(g, l, r.dir); return; }
  if (what === "home") { const d = name(dog); end(g); hearts(g.dim, l); sound(g.dim, "mob.wolf.bark", l, { pitch: 1.2 }); return bar(p, d === "Your dog" ? "§aGood dog!" : `§aGood dog, ${d}!`); }
  bar(p, what === "lost" ? "§eThat stick is gone. Here is another one." : "§eYour stick is back."); end(g);
}
const carry = (g, l, dir) => { const d = dir ?? { x: 0, z: 0 }; g.stick.teleport({ x: l.x + d.x * 0.55, y: l.y + 0.45, z: l.z + d.z * 0.55 }); g.stick.clearVelocity(); };
function end(g) { games.delete(g.id); give(g); }
// Dogs thought to sit that walk by themselves do not
function watch() {
  const now = new Map(); for (const p of world.getAllPlayers()) for (const e of p.dimension.getEntities({ type: WOLF, location: p.location, maxDistance: REACH + 6 })) { if (!sitting(e) || now.has(e.id)) continue; const l = e.location, was = seen.get(e.id); now.set(e.id, l); if (was) sit(e, sits(true, { moved: Math.hypot(l.x - was.x, l.z - was.z) })); }
  seen.clear(); for (const [k, v] of now) seen.set(k, v);
}
const safe = (f) => { try { return f(); } catch (e) { console.warn(`[pimp] fetch: ${e}`); return false; } };
function tick() { const now = system.currentTick; for (const [id, g] of games) { g.id = id; if (safe(() => { play(g, now); return true; }) === false) { games.delete(id); safe(() => give(g)); } } }
export function startFetch() {
  // A stick is also in the hand of people who open doors or make their dog sit: that is no throw. The use is told before or after, so wait a moment
  const touch = ({ player: p }) => touched.set(p.id, system.currentTick);
  world.afterEvents.playerInteractWithBlock.subscribe(touch); world.afterEvents.playerInteractWithEntity.subscribe(touch);
  world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => { if (itemStack.typeId === STICK && p.typeId === "minecraft:player") { const now = system.currentTick; system.runTimeout(() => safe(() => p.isValid && Math.abs((touched.get(p.id) ?? -99) - now) > 3 && start(p)), 2); } });
  // Items made by an add-on can be picked up at once, so the thrower would catch the stick again. Only the dog takes it
  world.beforeEvents.entityItemPickup.subscribe((e) => { for (const g of games.values()) if (g.stickId === e.item?.id) e.cancel = true; });
  world.afterEvents.entityTamed.subscribe(({ entity: e, tamingEntity: p }) => safe(() => { if (e?.typeId === WOLF && p?.typeId === "minecraft:player") { e.setDynamicProperty(OWNER, p.id); sit(e, false); } }));
  world.afterEvents.playerInteractWithEntity.subscribe(({ player: p, target: e, itemStack }) => safe(() => { if (e?.isValid && e.typeId === WOLF && tamed(e) && [undefined, p.id].includes(e.getDynamicProperty(OWNER))) sit(e, sits(sitting(e), { touch: true, item: itemStack?.typeId, moved: 0 })); }));
  world.afterEvents.playerLeave.subscribe(({ playerId: id }) => { const g = games.get(id); if (g) { games.delete(id); safe(() => g.stick.isValid && g.stick.remove()); } touched.delete(id); told.delete(id); });
  system.runInterval(tick, 1); system.runInterval(() => safe(watch), 20);
}
