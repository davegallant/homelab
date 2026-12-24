import { world, system } from "@minecraft/server";
import { MIDDLE, FAR, inPark, KINDS, HERDS, spotsOf, LENGTH, where, heading, pace, side, PAD, looksAt, tally, checklist, SIGNS } from "./kruger.js";

// Kruger National Park: the animals and their voices, the list of who has seen what, and the game drive. Step on the yellow stones by the
// camp's gate for a seat; the car leaves a few seconds later, slows down where animals are, and comes back by itself.
const CAR = "pimp:safari", MARK = "kruger:", SEEN = "pimp:kruger_seen", WAIT = 140, ABOUT = 80, DAY = 340, NIGHT = 340, dim = () => world.getDimension("overworld");
const far = (l, q) => Math.hypot(l.x - q.x, l.z - q.z), here = (d = FAR) => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && far(p.location, MIDDLE) < d), loaded = (q) => dim().isChunkLoaded(q), dark = () => { const t = world.getTimeOfDay(); return t > 12800 && t < 23200; };
const at = ([x, y, z]) => ({ x: x + 0.5, y, z: z + 0.5 }), built = () => loaded({ x: PAD.x, y: PAD.y, z: PAD.z }) && dim().getBlock(PAD)?.typeId === "minecraft:yellow_concrete", say = (p, t) => p.onScreenDisplay.setActionBar(t);

/* ---- The animals: each has a place to come back to. Whoever is missing is put there; whoever strays too far, too ---- */
const animals = () => dim().getEntities({ families: ["wildlife"] });
let up = false;
function muster() {
  if (!(up ||= built())) return; const by = new Map(); for (const e of animals()) { const t = e.getTags().find((q) => q.startsWith(MARK)); if (!t || by.has(t)) e.remove(); else by.set(t, e); }
  for (const h of HERDS) spotsOf(h).forEach((spot, i) => { const q = at(spot), t = `${MARK}${h.id}:${i}`; if (!loaded(q)) return; let e = by.get(t);
    if (!e) { e = dim().spawnEntity(`pimp:${h.kind}`, q, { initialRotation: Math.floor(Math.random() * 360) - 180 }); e.addTag(t); e.setProperty("pimp:form", h.forms[i]); if (h.kind === "leopard") e.triggerEvent("pimp:lie"); return; }
    const lost = h.place ? 1 : 0, home = h.place === "sky" ? [spot[0], spot[2]] : h.at; if (Math.hypot(e.location.x - home[0], e.location.z - home[1]) > h.r + (lost ? 8 : 14) || e.location.y < spot[1] - 14) e.teleport(q);
    if (KINDS[h.kind].rest && Math.random() < 0.04) e.triggerEvent(Math.random() < (dark() ? 0.35 : 0.7) ? "pimp:lie" : "pimp:rise"); });
}

/* ---- The checklist: look at an animal from near enough ---- */
const lists = new Map();
const seenBy = (p) => { if (!lists.has(p.id)) { let v = []; try { v = JSON.parse(p.getDynamicProperty(SEEN) ?? "[]"); } catch { /* start again */ } lists.set(p.id, v); } return lists.get(p.id); };
function spot(p) {
  if (!inPark(p.location) && !p.getComponent("riding")) return; const seen = seenBy(p); if (seen.length >= Object.keys(KINDS).length) return; const eye = p.getHeadLocation(), view = p.getViewDirection();
  for (const e of dim().getEntities({ families: ["wildlife"], location: p.location, maxDistance: 60 })) { const kind = e.typeId.slice(5), K = KINDS[kind], l = e.location; if (!K || seen.includes(kind) || !looksAt(eye, view, { x: l.x, y: l.y + 0.8, z: l.z }, kind === "vulture" ? 60 : 30)) continue;
    seen.push(kind); console.warn(`[pimp] kruger: ${p.name} has seen ${seen.length}, now ${kind}`); p.setDynamicProperty(SEEN, JSON.stringify(seen)); const t = tally(seen); p.playSound("random.orb"); p.sendMessage(`§a[x] ${K.name}§r  ${K.fact}`); say(p, K.five ? `§6Big Five: ${K.name}! ${t.five} of 5` : `§a${K.name}! ${t.all} of ${t.of} animals`);
    if (K.five && t.five === 5) { p.onScreenDisplay.setTitle("§6The Big Five!", { subtitle: "§eYou have seen all of them", fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 }); p.playSound("random.levelup"); world.sendMessage(`§6${p.name} has seen the Big Five in Kruger National Park!`); }
    if (t.all === t.of) world.sendMessage(`§6${p.name} has found every animal of Kruger National Park!`); return; }
}

/* ---- Voices: the bush by day and by night, and now and then a call from an animal nearby ---- */
const heard = new Map(), CALLS = ["lion", "elephant", "hippo", "hyena", "eagle", "zebra"]; let call = 200;
function voices(now, players) {
  const night = dark(); for (const p of players) { if (!inPark(p.location)) continue; const h = heard.get(p.id); if (h && h.night === night && now - h.at < (night ? NIGHT : DAY)) continue; heard.set(p.id, { at: now, night }); p.playSound(night ? "pimp.kruger.night" : "pimp.kruger.day", { volume: 0.5 }); }
  for (const id of heard.keys()) if (!players.some((p) => p.id === id)) heard.delete(id);
  if (now < call) return; call = now + 260 + Math.floor(Math.random() * 300); const p = players[Math.floor(Math.random() * players.length)]; if (!p) return;
  const near = dim().getEntities({ families: ["wildlife"], location: p.location, maxDistance: 55 }).filter((e) => CALLS.includes(e.typeId.slice(5))), e = near[Math.floor(Math.random() * near.length)]; if (e) dim().playSound(`pimp.kruger.${e.typeId.slice(5)}`, e.location, { volume: 1, pitch: e.getProperty("pimp:form") > 1 ? 1.5 : 0.95 + Math.random() * 0.1 });
}

/* ---- The game drive ---- */
let car, s = 0, leave, driving = false, told = new Set(), next = 0; const behind = new Set();
const riders = () => (car?.isValid ? car.getComponent("rideable")?.getRiders() ?? [] : []).filter((e) => e.typeId === "minecraft:player");
const onPad = (l) => Math.abs(l.x - PAD.x - 0.5) < 1.6 && Math.abs(l.z - PAD.z - 0.5) < 1.6 && l.y > PAD.y && l.y < PAD.y + 3;
function drop() { if (car?.isValid) car.remove(); car = leave = undefined; driving = false; s = 0; told = new Set(); }
function park() { drop(); if (!up || !loaded(where(0))) return; for (const e of dim().getEntities({ type: CAR })) e.remove(); car = dim().spawnEntity(CAR, where(0)); car.setRotation({ x: 0, y: heading(0) }); }
function board(players) { for (const p of players) { if (p.getComponent("riding")) behind.delete(p.id); else if (!onPad(p.location)) behind.add(p.id); else if (behind.delete(p.id) && !car.getComponent("rideable").addRider(p)) say(p, "§eFull. Wait until it is back"); } } // whoever got off steps back first
function rest(now, players) {
  const by = players.filter((p) => far(p.location, PAD) < ABOUT); if (!by.length) { if (car) drop(); return; }
  if (!car?.isValid) { if (now % 10 === 0) park(); return; } if (now % 40 === 0) for (const e of dim().getEntities({ type: CAR })) if (e.id !== car.id) e.remove();
  board(by); const on = riders(); if (!on.length) { leave = undefined; return; } leave ??= now + WAIT; for (const p of on) say(p, `§6Game drive: leaving in ${Math.ceil((leave - now) / 20)}`);
  if (now >= leave) { driving = true; s = 0; told = new Set(); next = now + 60; for (const p of on) { p.playSound("pimp.kruger.engine", { volume: 0.5 }); p.sendMessage("§6Ranger Thandi:§r Sawubona! Welcome aboard. Keep your arms inside, and call out when you see something!"); } }
}
// As with the boat at Niagara, the script owns the position: each tick it pushes the car by what is missing to where it should be next
function drive(now) {
  const on = riders(); if (!car?.isValid || !on.length) return drop(); // all got off: a new one waits at the camp
  if (!loaded(where(s + 12))) { car.clearVelocity(); return; }
  s = Math.min(LENGTH, s + pace(s)); const l = car.location, q = where(s); car.clearVelocity(); car.applyImpulse({ x: q.x - l.x, y: q.y + Math.abs(Math.sin(now / 5)) * 0.03 - l.y, z: q.z - l.z }); car.setRotation({ x: 0, y: heading(s) });
  if (now % 160 === 0) for (const p of on) p.playSound("pimp.kruger.engine", { volume: 0.3 }); if (now % 10 === 0) { const a = where(s - 3); for (const p of here()) if (far(p.location, a) < 50) p.spawnParticle("minecraft:basic_smoke_particle", { ...a, y: a.y + 0.3 }); }
  if (now >= next && now % 10 === 0) { let best = 34, kind, place; for (const e of dim().getEntities({ families: ["wildlife"], location: q, maxDistance: 34 })) { const k = e.typeId.slice(5), d = far(e.location, q); if (!told.has(k) && KINDS[k] && d < (KINDS[k].five ? 34 : 24) && d < best) { best = d; kind = k; place = e.location; } }
    if (kind) { told.add(kind); next = now + 130; const K = KINDS[kind]; for (const p of on) { say(p, `§e${K.many} ${side(s, place)}!`); p.sendMessage(`§6Ranger Thandi:§r §e${K.many} ${side(s, place)}!§r ${K.fact}`); } } }
  if (s >= LENGTH - 0.05) { car.clearVelocity(); car.getComponent("rideable").ejectRiders(); on.forEach((p, i) => { p.teleport({ x: PAD.x - 0.5 + (i % 3), y: PAD.y + 1, z: PAD.z - 0.5 + (Math.floor(i / 3) % 3) }, { dimension: dim() }); behind.delete(p.id); p.sendMessage("§6Ranger Thandi:§r That was our drive. Hamba kahle, go well!"); for (const t of checklist(seenBy(p))) p.sendMessage(t); }); console.warn(`[pimp] kruger: the car is back with ${on.length}`); drop(); }
}

const named = new Set();
function name(players) { for (const g of SIGNS) { const [x, y, z] = g.at; if (named.has(g) || !players.some((p) => far(p.location, { x, z }) < 48) || !loaded({ x, y, z })) continue; const c = dim().getBlock({ x, y, z })?.getComponent("sign"); if (c) { c.setText(g.text); c.setWaxed(true); named.add(g); } } }
export const krugerList = (p) => checklist(seenBy(p));
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] kruger: ${e}`); } };
export function startKruger() {
  world.afterEvents.playerLeave.subscribe(({ playerId }) => { lists.delete(playerId); heard.delete(playerId); behind.delete(playerId); });
  system.runInterval(() => { const now = system.currentTick; if (driving) return safe(() => { drive(now); if (now % 40 === 0) muster(); if (now % 10 === 0) { const all = here(); voices(now, all); for (const p of all) spot(p); } }); if (now % 4) return; const players = here(); if (!players.length) { if (car) safe(drop); return; } safe(() => rest(now, players)); if (now % 40 === 0) { safe(muster); safe(() => name(players)); } if (now % 8 === 0) safe(() => { voices(now, players); for (const p of players) spot(p); }); }, 1);
}
