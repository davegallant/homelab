import { world, system } from "@minecraft/server";
import { FLOOR } from "./subway.js";
import { ENDS, YAW, LENGTH, WHOLE, LEG, DARK, ROOM, SIGNS, at, speed, lost, boards, near, piece, held, PIECES } from "./shinkansen.js";

// Drives the Shinkansen. Step over the yellow line beside it to get a seat; it leaves a few seconds later and runs without a stop.
// There is one train. While nobody rides it, it is wherever somebody waits.
const ID = "pimp:shinkansen", WAIT = 100, AHEAD = 40, IDLE = 200, SOON = 260; // blocks before the stop where the last announcement starts, so that it ends before the doors open
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld"), say = (p, t) => p.onScreenDisplay.setActionBar(t);
let train, end = 0, trip, leave, idleSince = 0; const behind = new Set(), astray = new Map(), named = new Set();
// Sounds are in the resource pack (guards/make-sounds.mjs). hear: play one; quiet: stop them, for somebody who leaves early
const PLACE = ["bunker", "pyramid"], hear = (p, s) => p.playSound(`pimp.shinkansen.${s}`), quiet = (p) => { for (const s of ["ride", "melody", ...PLACE.flatMap((q) => [`welcome_${q}`, `soon_${q}`])]) p.runCommand(`stopsound @s pimp.shinkansen.${s}`); };
const riders = () => (train?.isValid ? train.getComponent("rideable")?.getRiders() ?? [] : []).filter((e) => e.typeId === "minecraft:player");
const loaded = (a) => dim().isChunkLoaded(at(Math.max(0, Math.min(LENGTH, a)))), spot = (e, i = 0) => at(ENDS[e].a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2, 6);
const built = (e) => loaded(ENDS[e].a) && dim().getBlock({ ...at(ENDS[e].a), y: FLOOR })?.typeId === "minecraft:deepslate_tiles";
const face = () => train.setRotation({ x: 0, y: end === 0 ? YAW : YAW - 180 }); // the same from both ends, so nobody sees it turn

// Land for the ride, kept loaded while somebody is on board. The names are cleared once after a start, in case the server stopped during a ride
const area = (i) => `shinkansen${i}`, have = new Set(Array.from({ length: PIECES }, (_, i) => i));
function hold(want) {
  for (const i of have) if (!want.includes(i)) { try { dim().runCommand(`tickingarea remove ${area(i)}`); } catch {} have.delete(i); }
  for (const i of want) if (!have.has(i)) { const [x1, z1, x2, z2] = piece(i); dim().runCommand(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} ${area(i)} true`); have.add(i); }
}
// Trains left over in land that was not loaded when theirs was replaced, or from before a restart. On a ride they turn up ahead
function sweep() { for (const e of dim().getEntities({ type: ID })) if (e.id !== train?.id) e.remove(); }
function come(e, now) { if (train?.isValid) train.remove(); train = undefined; if (!built(e)) return; end = e; leave = undefined; idleSince = now; train = dim().spawnEntity(ID, at(ENDS[e].a)); face(); }
function go() { leave = undefined; face(); train.triggerEvent("pimp:go"); trip = { from: ENDS[end].a, sign: end === 0 ? 1 : -1, done: 0, v: 0, people: riders().map((p) => p.id), waited: 0, since: system.currentTick }; for (const p of riders()) { hear(p, "ride"); hear(p, `welcome_${PLACE[1 - end]}`); } }
const land = (t, a, b) => { for (let d = a; d < b; d += 6) if (!loaded(t.from + t.sign * d)) return false; return loaded(t.from + t.sign * b); };
// The dark stretch. The train is replaced by one far ahead, which stands still there until the riders' games have loaded the land
function skip(t) {
  const on = riders(); t.dark = DARK; for (const p of on) p.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0.3, holdTime: (DARK - 8) / 20, fadeOutTime: 0.5 } });
}
function through(t) {
  t.dark--; if (t.dark === DARK - 8) {
    const on = riders().map((p) => [p, p.getRotation()]), q = at(t.from + t.sign * (WHOLE - LEG)), old = train; t.done = WHOLE - LEG; train = dim().spawnEntity(ID, q); face(); train.triggerEvent("pimp:go"); old.getComponent("rideable").ejectRiders(); old.remove();
    for (const [p, r] of on) p.teleport({ ...q, y: q.y + 0.1 }, { dimension: dim(), rotation: r });
  }
  if (t.dark > DARK - 8) return true; // still fading: run on
  if (t.dark === DARK - 20) for (const id of t.people) { const p = world.getEntity(id); if (p?.isValid && !p.getComponent("riding")) train.getComponent("rideable").addRider(p); }
  if (!t.dark) { t.dark = undefined; t.second = true; } return t.dark < 6 || !t.dark; // it moves again just before the light comes back
}
// The script owns the position. Each tick it pushes the train by exactly what is missing to where it should be next
function drive(now) {
  if (!train?.isValid) { trip = undefined; hold([]); return; }
  if (now % 2 === 0) sweep();
  const t = trip, whole = WHOLE; if (t.dark !== undefined && !through(t)) { train.clearVelocity(); return; }
  if (!t.second && t.dark === undefined && t.done >= LEG && land(t, whole - LEG - 30, whole)) skip(t);
  const reach = t.done + AHEAD + t.v * 10; let road = (t.done < whole / 2 ? LEG + ROOM : whole) - t.done;
  if (reach < whole && !loaded(t.from + t.sign * reach)) { road = Math.min(road, 6 + t.v * 6); t.waited++; } // the land ahead is late: slow down
  t.v = speed(t.v, road); t.done = Math.min(whole, t.done + t.v);
  const l = train.location, want = at(t.from + t.sign * t.done), seat = train.getComponent("rideable");
  t.people = t.people.filter((id) => { const p = world.getEntity(id); if (!p?.isValid || p.dimension.id !== train.dimension.id || Math.hypot(p.location.x - l.x, p.location.z - l.z) > 40) { if (p?.isValid) quiet(p); return false; } if (!p.getComponent("riding")) seat.addRider(p); return true; }); // nobody gets out at full speed, but the World Menu may take them away
  train.clearVelocity(); train.applyImpulse({ x: want.x - l.x, y: want.y - l.y, z: want.z - l.z });
  if (!t.soon && whole - t.done < SOON) { t.soon = true; for (const p of riders()) hear(p, `soon_${PLACE[1 - end]}`); }
  if (now % 4 === 0) for (const p of riders()) say(p, `§b${Math.round(t.v * 72)} km/h`);
  if (t.done >= whole - 0.01) arrive(now);
}
function arrive(now) {
  train.clearVelocity(); train.triggerEvent("pimp:rest"); end = 1 - end; idleSince = now; const on = riders();
  console.warn(`[pimp] shinkansen: ${on.length} to ${ENDS[end].name} in ${(now - trip.since) / 20} s, ${trip.waited} ticks behind late land`); trip = undefined; hold([]);
  train.getComponent("rideable").ejectRiders();
  on.forEach((p, i) => { quiet(p); p.teleport(spot(end, i), { dimension: dim(), rotation: { x: 0, y: YAW - 90 } }); p.playSound("random.orb"); p.onScreenDisplay.setTitle(`§b${ENDS[end].name}`, { fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 }); });
}
function board(players) {
  for (const p of players) {
    if (p.getComponent("riding")) { behind.delete(p.id); continue; }
    if (!boards(p.location, end)) behind.add(p.id); // after getting off, step back behind the line first
    else if (behind.delete(p.id) && !train.getComponent("rideable").addRider(p)) say(p, "§eFull. Wait for the next one");
  }
}
function rest(now, players) {
  const at0 = [0, 1].map((e) => players.filter((p) => near(p.location, e))); if (!at0[0].length && !at0[1].length) { if (train?.isValid) train.remove(); train = undefined; return; } // before its land is unloaded with it
  if (now % 20 === 0) sweep();
  if (!train?.isValid || !at0[end].length) return now % 10 === 0 ? come(at0[end].length ? end : 1 - end, now) : undefined;
  board(at0[end]); const on = riders();
  if (!on.length) { if (leave !== undefined) for (const p of at0[end]) quiet(p); if (have.size) hold([]); leave = undefined; if (at0[1 - end].length && now - idleSince > IDLE) go(); return; }
  if (leave === undefined) { leave = now + WAIT; hold(held(end)); for (const p of at0[end]) hear(p, "melody"); } for (const p of on) say(p, `§e${ENDS[1 - end].name}: departing in ${Math.ceil((leave - now) / 20)}`); if (now >= leave) go();
}
// Walking the tunnel takes a quarter of an hour, and a player who left the game on board comes back inside it
function rescue(now, players) {
  for (const p of players) {
    const e = p.getComponent("riding") || trip?.people.includes(p.id) ? undefined : lost(p.location); if (e === undefined) { astray.delete(p.id); continue; }
    if (!astray.has(p.id)) astray.set(p.id, now); else if (now - astray.get(p.id) > 40) { astray.delete(p.id); p.teleport(spot(e), { dimension: dim() }); say(p, "§eIt is too far to walk. Take the train"); }
  }
}
function name(players) {
  for (const g of SIGNS) if (!named.has(g) && players.some((p) => Math.hypot(p.location.x - g.at.x, p.location.z - g.at.z) < 48 && p.location.y < FLOOR + 20)) { const s = dim().getBlock(g.at)?.getComponent("sign"); if (s) { s.setText(g.text); s.setWaxed(true); named.add(g); } }
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] shinkansen: ${e}`); } };
export function startShinkansen() {
  system.runInterval(() => { const now = system.currentTick, players = here(); safe(() => (trip ? drive(now) : rest(now, players))); if (now % 10 === 0) safe(() => rescue(now, players)); if (now % 40 === 0) safe(() => name(players)); }, 1);
}
