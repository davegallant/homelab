import { world, system, MolangVariableMap } from "@minecraft/server";
import { DOCK, LAND, POOL, LENGTH, DEEP, FOOT, BOW, where, heading, pace, distance, COLD } from "./niagara.js";

// Niagara Falls: mist, a rainbow and the roar for whoever is near, and the Maid of the Mist. Step to the gap in the dock's rail for a seat;
// a few seconds later the boat leaves for the foot of the falls and comes back by itself. While nobody is about, there is no boat.
const ID = "pimp:maid", SEE = 130, HEAR = 125, ROAR = 160, WAIT = 120, ABOUT = 90, SIGNS = [[[-688, 114, 721], "§lSnacks§r\nPoutine and\nmaple cookies"], [[-705, 114, 720], "§lTickets§r\nMaid of the Mist\nDown the stairs"], [[-692, 114, 722], "§lSouvenirs"], [[-680, 114, 724], "§lRainbow Inn"]];
const NIGHT = [[1, 0.35, 0.4], [1, 0.75, 0.3], [0.4, 1, 0.55], [0.35, 0.7, 1], [0.8, 0.45, 1]], dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const tint = ([red, green, blue]) => { const m = new MolangVariableMap(); m.setColorRGB("variable.color", { red, green, blue }); return m; }, loaded = (q) => dim().isChunkLoaded(q), far = (l, q) => Math.hypot(l.x - q.x, l.z - q.z), say = (p, t) => p.onScreenDisplay.setActionBar(t);
const built = () => loaded(DOCK) && dim().getBlock({ x: DOCK.x, y: POOL + 1, z: 645 })?.typeId === "minecraft:spruce_planks";

/* ---- Mist, rainbow, roar: each only for those who are there ---- */
const heard = new Map();
function air(now) {
  const time = world.getTimeOfDay(), night = time > 12800 && time < 23200, color = tint(night ? NIGHT[Math.floor(now / 100) % NIGHT.length] : [1, 1, 1]), players = here();
  for (const p of players) {
    const d = distance(p.location); if (d < SEE) { for (let i = 0; i < 4; i++) { const q = FOOT[Math.floor(Math.random() * FOOT.length)]; if (loaded(q)) p.spawnParticle("pimp:mist", q, color); } if (!night && now % 40 === 0 && loaded(BOW)) p.spawnParticle("pimp:rainbow", BOW); }
    if (d < HEAR && now - (heard.get(p.id) ?? -ROAR) >= ROAR) { heard.set(p.id, now); const q = FOOT.reduce((a, b) => (far(p.location, b) < far(p.location, a) ? b : a)); p.playSound("pimp.niagara.roar", { location: { x: q.x, y: Math.max(q.y, Math.min(100, p.location.y)), z: q.z }, volume: 1 }); }
  }
  for (const id of heard.keys()) if (!players.some((p) => p.id === id)) heard.delete(id);
}

// Ice on the river and in the boat's way, some cells a second
let cold = 0;
function thaw(players) { if (!players.some((p) => distance(p.location) < 110)) return; for (let i = 0; i < 120; i++) { const [x, y, z] = COLD[cold++ % COLD.length], q = { x, y, z }; if (!loaded(q)) continue; const b = dim().getBlock(q); if (b?.typeId === "minecraft:ice") b.setType("minecraft:water"); } }

/* ---- The boat ---- */
let boat, s = 0, leave, sailing = false; const behind = new Set();
const riders = () => (boat?.isValid ? boat.getComponent("rideable")?.getRiders() ?? [] : []).filter((e) => e.typeId === "minecraft:player");
const gate = (l) => Math.abs(l.x - DOCK.x - 0.5) < 3.4 && l.z < 647.2 && l.z > DOCK.z && l.y > POOL + 0.5 && l.y < POOL + 5; // the gap in the rail
function drop() { if (boat?.isValid) boat.remove(); boat = leave = undefined; sailing = false; s = 0; }
function moor() { drop(); if (!built()) return; for (const e of dim().getEntities({ type: ID })) e.remove(); boat = dim().spawnEntity(ID, where(0)); boat.setRotation({ x: 0, y: heading(0) }); }
function board(players) { for (const p of players) { if (p.getComponent("riding")) behind.delete(p.id); else if (!gate(p.location)) behind.add(p.id); else if (behind.delete(p.id) && !boat.getComponent("rideable").addRider(p)) say(p, "§eFull. Wait until it is back"); } } // whoever got off steps back first
function rest(now, players) {
  const by = players.filter((p) => far(p.location, DOCK) < ABOUT); if (!by.length) { if (boat) drop(); return; }
  if (!boat?.isValid) { if (now % 10 === 0) moor(); return; }
  if (now % 40 === 0) for (const e of dim().getEntities({ type: ID })) if (e.id !== boat.id) e.remove();
  board(by); const on = riders(); if (!on.length) { leave = undefined; return; } leave ??= now + WAIT;
  for (const p of on) say(p, `§bMaid of the Mist: casting off in ${Math.ceil((leave - now) / 20)}`); if (now >= leave) { sailing = true; s = 0; for (const p of on) p.playSound("pimp.niagara.horn"); }
}
// As with the trains, the script owns the position: each tick it pushes the boat by what is missing to where it should be next
function sail(now) {
  const on = riders(); if (!boat?.isValid || !on.length) return drop(); // all jumped off: a new one waits at the dock
  const ahead = where(s + 8); if (!loaded(ahead)) { boat.clearVelocity(); return; }
  s = Math.min(LENGTH, s + pace(s)); const l = boat.location, q = where(s), rock = Math.sin(now / 13) * 0.07 * (1 + 1.6 * Math.max(0, 1 - Math.abs(s - DEEP) / 30));
  boat.clearVelocity(); boat.applyImpulse({ x: q.x - l.x, y: q.y + rock - l.y, z: q.z - l.z }); boat.setRotation({ x: 0, y: heading(s) });
  if (now % 6 === 0) { const a = where(s - 7); for (const p of here()) if (far(p.location, a) < 70) p.spawnParticle("minecraft:water_splash_particle_manual", { ...a, y: POOL + 1.1 }); }
  const deep = Math.abs(s - DEEP); if (deep < 22) { if (now % 8 === 0) for (const p of on) p.spawnParticle("pimp:mist", { x: p.location.x, y: p.location.y - 1, z: p.location.z }, tint([1, 1, 1])); if (deep < 0.2) for (const p of on) p.onScreenDisplay.setTitle("§b ", { subtitle: "§bHold on, you are getting wet!", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); }
  if (s >= LENGTH - 0.05) { boat.clearVelocity(); boat.getComponent("rideable").ejectRiders(); on.forEach((p, i) => { p.teleport({ ...LAND, x: LAND.x + (i % 4) - 1.5 }, { dimension: dim(), rotation: { x: 0, y: 0 } }); p.playSound("random.orb"); behind.delete(p.id); }); console.warn(`[pimp] niagara: the boat is back with ${on.length}`); drop(); }
}
const named = new Set();
function name(players) { for (const g of SIGNS) { const [[x, y, z], text] = g; if (named.has(g) || !players.some((p) => far(p.location, { x, z }) < 48) || !loaded({ x, y, z })) continue; const c = dim().getBlock({ x, y, z })?.getComponent("sign"); if (c) { c.setText(text); c.setWaxed(true); named.add(g); } } }
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] niagara: ${e}`); } };
export function startNiagara() {
  system.runInterval(() => { const now = system.currentTick; safe(() => (sailing ? sail(now) : now % 4 === 0 && rest(now, here()))); if (now % 10 === 0) safe(() => air(now)); if (now % 10 === 5) safe(() => thaw(here())); if (now % 40 === 0) safe(() => name(here())); }, 1);
}
