import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { FLOOR } from "./hatches.js";
import { nearest } from "./stationsigns.js";
import { STATIONS, LEG, DARK, ROOM, SIGNS, MAPS, spotAt, stop, yawOf, speed, lost, boards, near, pieces } from "./shinkansen.js";

// Drives the Shinkansen. Step over the yellow line beside it to get a seat; the first on board picks where to, and it leaves a few
// seconds later. There is one train. While nobody rides it, it is wherever somebody waits.
const ID = "pimp:shinkansen", WAIT = 80, AHEAD = 40, IDLE = 200, SOON = 260, STOP = 24, IDS = Object.keys(STATIONS); // SOON: blocks before the stop where the last announcement starts, so that it ends before the doors open
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld"), say = (p, t) => p.onScreenDisplay.setActionBar(t);
let train, at = IDS[0], to, asked, trip, leave, idleSince = 0; const behind = new Set(), astray = new Map(), named = new Set(), booked = new Map(); // booked: who picked a place in the World Menu, and where to; at: the station it is in; to: where the riders want to go
// Sounds are in the resource pack (guards/make-sounds.mjs). hear: play one; quiet: stop them, for somebody who leaves early
const hear = (p, s) => p.playSound(`pimp.shinkansen.${s}`), quiet = (p) => { for (const s of ["ride", "melody", ...IDS.flatMap((q) => [`welcome_${q}`, `soon_${q}`])]) p.runCommand(`stopsound @s pimp.shinkansen.${s}`); };
const riders = () => (train?.isValid ? train.getComponent("rideable")?.getRiders() ?? [] : []).filter((e) => e.typeId === "minecraft:player");
const platform = (id, i = 0) => spotAt(id, STOP + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2, 6);
const built = (id) => { const q = stop(id); return dim().isChunkLoaded(q) && dim().getBlock({ ...q, y: FLOOR })?.typeId === "minecraft:deepslate_tiles"; };
const outward = (id) => yawOf(STATIONS[id].way), face = (yaw) => train.setRotation({ x: 0, y: yaw });

// Land for the ride, kept loaded while somebody is on board. The names are cleared once after a start, in case the server stopped during a ride
const have = new Map(Array.from({ length: 10 }, (_, i) => [`shinkansen${i}`, undefined])); // name -> station
function hold(ids) {
  for (const [n, id] of have) if (!ids.includes(id)) { try { dim().runCommand(`tickingarea remove ${n}`); } catch {} have.delete(n); }
  for (const id of ids) if (![...have.values()].includes(id)) for (const [x1, z1, x2, z2] of pieces(id)) { let i = 0; while (have.has(`shinkansen${i}`)) i++; dim().runCommand(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} shinkansen${i} true`); have.set(`shinkansen${i}`, id); }
}
// Trains left over in land that was not loaded when theirs was replaced, or from before a restart. On a ride they turn up ahead
function sweep() { for (const e of dim().getEntities({ type: ID })) if (e.id !== train?.id) e.remove(); }
function reset() { leave = to = asked = undefined; }
function come(id, now) { if (train?.isValid) train.remove(); train = undefined; if (!built(id)) return; at = id; reset(); idleSince = now; train = dim().spawnEntity(ID, stop(id)); face(outward(id)); }
function go() { const on = riders(); face(outward(at)); train.triggerEvent("pimp:go"); hold([at, to]); trip = { from: at, to, done: 0, v: 0, people: on.map((p) => p.id), waited: 0, since: system.currentTick }; reset(); for (const p of on) { hear(p, "ride"); hear(p, `welcome_${trip.to}`); } }

// Where the train is on the first leg after done blocks, and on the second with left blocks to go
const place = (t, more = 0) => (t.second ? spotAt(t.to, STOP + Math.max(0, t.left - more)) : spotAt(t.from, STOP + t.done + more));
const ready = (id) => { for (let e = 0; e <= STOP + LEG + 30; e += 6) if (!dim().isChunkLoaded(spotAt(id, e))) return false; return true; };
// The dark stretch. The train is replaced by one at the far end, which stands still there until the riders' games have loaded the land
function through(t) {
  t.dark--;
  if (t.dark > DARK - 8) return true; // still fading: run on
  if (t.dark === DARK - 8) {
    const on = riders().map((p) => [p, p.getRotation()]), old = train, turn = outward(t.to) + 180 - outward(t.from); t.second = true; t.left = LEG; const q = place(t);
    train = dim().spawnEntity(ID, q); face(outward(t.to) + 180); train.triggerEvent("pimp:go"); old.getComponent("rideable").ejectRiders(); old.remove();
    for (const [p, r] of on) p.teleport({ ...q, y: q.y + 0.1 }, { dimension: dim(), rotation: { x: r.x, y: ((r.y + turn + 540) % 360) - 180 } });
  }
  if (t.dark === DARK - 20) for (const id of t.people) { const p = world.getEntity(id); if (p?.isValid && !p.getComponent("riding")) train.getComponent("rideable").addRider(p); }
  if (!t.dark) t.dark = undefined; return t.dark === undefined || t.dark < 6; // it moves again just before the light comes back
}
// The script owns the position. Each tick it pushes the train by exactly what is missing to where it should be next
function drive(now) {
  if (!train?.isValid) { trip = undefined; hold([]); return; }
  if (now % 2 === 0) sweep();
  const t = trip; if (t.dark !== undefined && !through(t)) { train.clearVelocity(); return; }
  if (!t.second && !t.ready && now % 5 === 0) t.ready = ready(t.to);
  if (!t.second && t.dark === undefined && t.done >= LEG && t.ready) { t.dark = DARK; for (const p of riders()) { p.camera.fade({ fadeColor: { red: 0.03, green: 0.12, blue: 0.3 }, fadeTime: { fadeInTime: 0.3, holdTime: (DARK - 8) / 20, fadeOutTime: 0.5 } }); p.onScreenDisplay.setTitle(`§f${STATIONS[t.to].name}`, { subtitle: "§bNext stop", fadeInDuration: 6, stayDuration: DARK - 16, fadeOutDuration: 8 }); } }
  let road = t.second ? t.left : t.ready ? Infinity : LEG + ROOM - t.done;
  if (!dim().isChunkLoaded(place(t, Math.min(AHEAD + t.v * 10, t.second ? t.left : LEG + ROOM - t.done)))) { road = Math.min(road, 6 + t.v * 6); t.waited++; } // the land ahead is late: slow down
  t.v = speed(t.v, road); if (t.second) t.left = Math.max(0, t.left - t.v); else t.done += t.v;
  const l = train.location, want = place(t), seat = train.getComponent("rideable");
  t.people = t.people.filter((id) => { const p = world.getEntity(id); if (!p?.isValid || p.dimension.id !== train.dimension.id || Math.hypot(p.location.x - l.x, p.location.z - l.z) > 40) { if (p?.isValid) quiet(p); return false; } if (!p.getComponent("riding")) seat.addRider(p); return true; }); // nobody gets out at full speed, but the World Menu may take them away
  train.clearVelocity(); train.applyImpulse({ x: want.x - l.x, y: want.y - l.y, z: want.z - l.z });
  if (!t.soon && t.second && t.left < SOON) { t.soon = true; for (const p of riders()) hear(p, `soon_${t.to}`); }
  if (now % 4 === 0) for (const p of riders()) say(p, `§b${Math.round(t.v * 72)} km/h`);
  if (t.second && t.left <= 0.01) arrive(now);
}
function arrive(now) {
  train.clearVelocity(); train.triggerEvent("pimp:rest"); at = trip.to; idleSince = now; const on = riders();
  console.warn(`[pimp] shinkansen: ${on.length} to ${STATIONS[at].name} in ${(now - trip.since) / 20} s, ${trip.waited} ticks behind late land`); trip = undefined; reset(); hold([]);
  train.getComponent("rideable").ejectRiders();
  on.forEach((p, i) => { quiet(p); p.teleport(platform(at, i), { dimension: dim(), rotation: { x: 0, y: yawOf(STATIONS[at].side) } }); p.playSound("random.orb"); p.onScreenDisplay.setTitle(`§b${STATIONS[at].name}`, { fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); });
}
// The World Menu's rides: to the platform of the nearest station, and from there straight into a seat
export function rideTo(p, id) {
  if (trip?.people.includes(p.id)) return p.sendMessage("§e[Shinkansen] You are already on your way.");
  const from = p.dimension.id === "minecraft:overworld" ? nearest(p.location).id : "bunker"; behind.add(p.id); p.teleport(platform(from), { dimension: dim(), facingLocation: stop(from) }); p.playSound("random.orb");
  if (from === id) { booked.delete(p.id); p.sendMessage(`§b[Shinkansen]§r This is the station of ${STATIONS[id].name}.`); return; }
  booked.set(p.id, { to: id, from }); p.sendMessage(`§b[Shinkansen]§r To ${STATIONS[id].name}. The train takes you there from ${STATIONS[from].name}.`);
}
function board(players) {
  for (const p of players) {
    const b = booked.get(p.id);
    if (p.getComponent("riding")) { behind.delete(p.id); if (b && riders().some((q) => q.id === p.id)) { to ??= b.to; booked.delete(p.id); } continue; }
    if (b && b.from === at) { // whoever goes elsewhere waits for the next one
      if (riders().length && to !== b.to) say(p, "§eThe next train is yours"); else if (train.getComponent("rideable").addRider(p)) to = b.to; else say(p, "§eFull. Wait for the next one");
      continue;
    }
    if (!boards(p.location, at)) behind.add(p.id); // after getting off, step back behind the line first
    else if (behind.delete(p.id) && !train.getComponent("rideable").addRider(p)) say(p, "§eFull. Wait for the next one");
  }
}
// For the test world's player, who opens no menu: a tag ride_<station> books a ride
function tagged(players) { for (const p of players) for (const id of IDS) if (p.removeTag(`ride_${id}`)) rideTo(p, id); }
// The first on board picks. Closing the menu brings it back a little later. A tag to_<station> answers it for the test world's player
function ask(p, now) {
  const others = IDS.filter((id) => id !== at), from = at, tag = others.find((id) => p.hasTag(`to_${id}`)); if (tag) { to = tag; return; }
  if (asked && (asked.id === p.id ? now < asked.until : riders().some((q) => q.id === asked.id))) return; const mine = (asked = { id: p.id, until: Infinity });
  const f = new ActionFormData().title("Shinkansen").body("Where to?"); for (const id of others) f.button(STATIONS[id].name);
  f.show(p).then((r) => { if (asked !== mine) return; if (r.canceled) mine.until = system.currentTick + 60; else if (at === from && !trip && riders().some((q) => q.id === p.id)) to = others[r.selection]; }, () => { mine.until = system.currentTick + 60; });
}
function rest(now, players) {
  for (const [id, b] of booked) { const p = players.find((q) => q.id === id); if (!p || (!near(p.location, b.from) && now % 100 === 0)) booked.delete(id); else if (!near(p.location, b.from)) continue; else if (at !== b.from || !train?.isValid) say(p, "§eYour train is coming"); }
  const wait = new Map(IDS.map((id) => [id, players.filter((p) => near(p.location, id))])), others = IDS.filter((id) => id !== at && wait.get(id).length);
  if (!wait.get(at).length && !others.length) { if (train?.isValid) train.remove(); train = undefined; if (have.size) hold([]); reset(); return; } // before its land is unloaded with it
  if (now % 20 === 0) sweep();
  if (!train?.isValid || !wait.get(at).length) return now % 10 === 0 ? come(wait.get(at).length ? at : others[0], now) : undefined;
  board(wait.get(at)); const on = riders();
  if (!on.length) { if (leave !== undefined) for (const p of wait.get(at)) quiet(p); if (have.size) hold([]); reset(); if (others.length && now - idleSince > IDLE) { to = others[0]; go(); } return; }
  if (!to) { hold([at]); ask(on[0], now); for (const p of on.slice(1)) say(p, `§e${on[0].name} picks where to go`); if (!to) return; }
  if (leave === undefined) { leave = now + WAIT; hold([at, to]); for (const p of wait.get(at)) hear(p, "melody"); } for (const p of on) say(p, `§e${STATIONS[to].name}: departing in ${Math.ceil((leave - now) / 20)}`); if (now >= leave) go();
}
// A player who left the game on board comes back inside the tunnel, and one end of it is walled up
function rescue(now, players) {
  for (const p of players) {
    const id = p.getComponent("riding") || trip?.people.includes(p.id) ? undefined : lost(p.location); if (id === undefined) { astray.delete(p.id); continue; }
    if (!astray.has(p.id)) astray.set(p.id, now); else if (now - astray.get(p.id) > 40) { astray.delete(p.id); p.teleport(platform(id), { dimension: dim() }); say(p, "§eIt is too far to walk. Take the train"); }
  }
}
function name(players) {
  for (const g of SIGNS) if (!named.has(g) && players.some((p) => Math.hypot(p.location.x - g.at.x, p.location.z - g.at.z) < 48 && p.location.y < FLOOR + 20)) { const s = dim().getBlock(g.at)?.getComponent("sign"); if (s) { s.setText(g.text); s.setWaxed(true); named.add(g); } }
}
// The line maps are entities (guards/make-map.mjs), one picture a station: hung when somebody comes near, and never two at one place
function maps(players) {
  for (const { station, at: q, yaw } of MAPS) {
    if (!players.some((p) => Math.hypot(p.location.x - q.x, p.location.z - q.z) < 48 && p.location.y < FLOOR + 20) || !dim().isChunkLoaded(q) || !built(station)) continue;
    const [first, ...more] = dim().getEntities({ type: "pimp:linemap", location: q, maxDistance: 1.5 }); for (const e of more) e.remove();
    const e = first ?? dim().spawnEntity("pimp:linemap", q); if (e.getProperty("pimp:station") !== IDS.indexOf(station)) e.setProperty("pimp:station", IDS.indexOf(station)); if (Math.abs(((e.getRotation().y - yaw + 540) % 360) - 180) > 1) e.setRotation({ x: 0, y: yaw });
  }
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] shinkansen: ${e}`); } };
export function startShinkansen() {
  system.runInterval(() => { const now = system.currentTick, players = here(); safe(() => (trip ? drive(now) : rest(now, players))); if (now % 10 === 0) safe(() => rescue(now, players)); if (now % 40 === 0) { safe(() => name(players)); safe(() => tagged(players)); } if (now % 40 === 20) safe(() => maps(players)); }, 1);
}
