import { world, system, BlockPermutation, BlockVolume } from "@minecraft/server";
import { FLOOR, STATIONS, STOPS, SIGNS, HATCHES, onward } from "./subway.js";
import { press, idle, hatch, stalled, sortRiders } from "./subwayrules.js";

// Carts and hidden hatches of the secret subway. It is on no menu and has no floating labels: finding it is the fun.
const TAG = "pimp:subway", NEAR = 48, OPEN = 80, EVERY = 2;
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const key = ({ x, y, z }) => `${x},${y},${z}`, block = (id) => BlockPermutation.resolve(`minecraft:${id}`), away = (p, q) => Math.max(Math.abs(p.location.x - q.x), Math.abs(p.location.z - q.z));
const riders = (cart) => sortRiders(cart.getComponent("rideable")?.getRiders() ?? []).people, carts = () => dim().getEntities({ type: "minecraft:minecart", tags: [TAG] });
const atStop = (c, s) => Math.hypot(c.location.x - s.rail.x - 0.5, c.location.z - s.rail.z - 0.5) < 2 && Math.abs(c.location.y - s.rail.y) < 2;
const BUTTONS = new Map(STOPS.filter((s) => s.button).map((s) => [key(s.button), s])), LIDS = new Map(Object.entries(HATCHES).map(([id, h]) => [key(h.button), id]));
const last = new Map(), empty = new Map(), fresh = new Map(), trips = new Map(), until = new Map(), pressed = new Set(), named = new Set();

// The stop's three rails have power for a second. The push says which way.
const bed = ({ rail: r, way: [dx, dz] }, id) => dim().fillBlocks(new BlockVolume({ x: r.x - Math.abs(dx), y: FLOOR, z: r.z - Math.abs(dz) }, { x: r.x + Math.abs(dx), y: FLOOR, z: r.z + Math.abs(dz) }), block(id));
function launch(cart, stop) {
  const [dx, dz] = stop.way; trips.set(cart.id, { stop, x: 0, z: 0, since: system.currentTick }); bed(stop, "redstone_block"); cart.applyImpulse({ x: dx, y: 0, z: dz });
  system.runTimeout(() => { safe(() => bed(stop, "polished_andesite")); }, 20);
  for (const p of riders(cart)) p.onScreenDisplay.setActionBar(`Next stop: ${STATIONS[stop.next].name}`);
}
function push(stop, now) {
  const at = carts().filter((c) => atStop(c, stop)), what = press({ carts: at.map((c) => ({ ridden: riders(c).length > 0 })), now, last: last.get(stop.id) });
  if (what === "wait") return; last.set(stop.id, now);
  if (what === "launch") return launch(at.find((c) => riders(c).length), stop);
  bed(stop, "polished_andesite"); // in case a restart left the power on
  const c = dim().spawnEntity("minecraft:minecart", { x: stop.rail.x + 0.5, y: stop.rail.y + 0.1, z: stop.rail.z + 0.5 }); c.addTag(TAG); fresh.set(c.id, stop); empty.set(c.id, now);
}
// A cart can stall behind another one, or where the land ahead was slow to load. Its rider is sent on.
function onTrip(c, now) {
  const t = trips.get(c.id); if (!t) return; const { x, z } = c.location;
  if (Math.hypot(x - t.x, z - t.z) > 0.1) return void Object.assign(t, { x, z, since: now });
  if (!stalled({ still: now - t.since, atStop: STOPS.some((s) => atStop(c, s)) })) return;
  const [dx, dz] = onward(t.stop.line, t.stop.dir, x, z); c.applyImpulse({ x: dx, y: 0, z: dz }); t.since = now;
}
function tickCarts(now) {
  const seen = new Set();
  for (const c of carts()) {
    const seat = c.getComponent("rideable"); for (const e of sortRiders(seat?.getRiders() ?? []).others) seat.ejectRider(e);
    seen.add(c.id); const ridden = riders(c).length > 0;
    if (ridden) { empty.delete(c.id); const s = fresh.get(c.id); if (s) { fresh.delete(c.id); if (atStop(c, s)) launch(c, s); } onTrip(c, now); continue; }
    if (!empty.has(c.id)) empty.set(c.id, now);
    if (idle({ ridden, emptySince: empty.get(c.id), now })) c.remove();
  }
  for (const m of [empty, fresh, trips]) for (const id of m.keys()) if (!seen.has(id)) m.delete(id);
}
function tickHatch(id, h, now, players) {
  const { lift: l, drop: d } = h, lid = dim().getBlock(l), other = dim().getBlock(d); if (!lid || !other) return;
  if (dim().getBlock({ ...d, y: FLOOR - 3 })?.typeId !== "minecraft:soul_sand") return; // no shaft placed here: leave the floor alone
  const open = lid.isAir || other.isAir, inside = (p, q, low, high) => Math.floor(p.location.x) === q.x && Math.floor(p.location.z) === q.z && p.location.y > q.y + low && p.location.y < q.y + high;
  const occupied = (open ? dim().getEntities({ location: { x: l.x + 1.5, y: l.y, z: l.z + 0.5 }, maxDistance: 4 }).filter((e) => e.getComponent("health")) : players).some((p) => [l, d].some((q) => away(p, { x: q.x + 0.5, z: q.z + 0.5 }) < 0.81 && p.location.y > q.y - 2.2 && p.location.y < q.y + 1)), inLift = players.some((p) => inside(p, l, -4, 0));
  const what = hatch({ open, until: until.get(id) ?? 0, now, occupied, pressed: pressed.delete(id), inLift });
  if (what === "open") { until.set(id, now + OPEN); if (!lid.isAir) lid.setType("minecraft:air"); if (!other.isAir) other.setType("minecraft:air"); }
  if (what === "close") for (const b of [lid, other]) b.setType(`minecraft:${h.floor}`);
}
// fill cannot write on signs, so the names go up when somebody first comes near
function name(g) {
  const sign = dim().getBlock(g.at)?.getComponent("sign"); if (!sign) return;
  sign.setText(`§l${STATIONS[g.station].name}`); sign.setWaxed(true); named.add(g);
}
function tick() {
  const now = system.currentTick, players = here();
  safe(() => tickCarts(now)); // each on its own: a fault in one must not leave somebody under a closed hatch
  for (const [id, h] of Object.entries(HATCHES)) if (players.some((p) => away(p, h.lift) < NEAR)) safe(() => tickHatch(id, h, now, players));
  if (now % 40 < EVERY) for (const g of SIGNS) if (!named.has(g) && players.some((p) => away(p, g.at) < NEAR && p.location.y < FLOOR + 20)) safe(() => name(g));
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] subway: ${e}`); } };
export function startSubway() {
  world.afterEvents.buttonPush.subscribe(({ block: b, dimension }) => safe(() => {
    if (dimension.id !== "minecraft:overworld") return; const k = key(b.location);
    if (LIDS.has(k)) pressed.add(LIDS.get(k)); if (BUTTONS.has(k)) push(BUTTONS.get(k), system.currentTick);
  }));
  system.runInterval(() => safe(tick), EVERY);
}
