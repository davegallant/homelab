import { world, system, BlockVolume } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { TOWER, SHAFT as S, STOPS, CAB, SHAFT_TOP } from "./tower.js";

// The cab is a floor and a lit ceiling that move through the glass shaft. Riders are moved by effects, which their own
// game animates smoothly, and the cab follows them. A trip that stalls (a rider flying, say) ends with a teleport.
const FLOOR = "minecraft:iron_block", ROOF = "minecraft:sea_lantern", LIFT = 9, IDLE = 400, STEP = 2;
const dim = () => world.getDimension("overworld"), MID = { x: (S.x1 + S.x2) / 2 + 0.5, z: (S.z1 + S.z2) / 2 + 0.5 };
let cab, roof, trip, asked = new Map(), rest = 0;
const layer = (y, b) => dim().fillBlocks(new BlockVolume({ x: S.x1, y, z: S.z1 }, { x: S.x2, y, z: S.z2 }), b);
const near = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && Math.hypot(p.location.x - TOWER.x, p.location.z - TOWER.z) < 90);
const inShaft = (p) => p.location.x >= S.x1 && p.location.x < S.x2 + 1 && p.location.z >= S.z1 && p.location.z < S.z2 + 1 && p.location.y > TOWER.ground - 1 && p.location.y < SHAFT_TOP + 1;
// The ceiling gives riders headroom while they move, and never leaves the shaft
function move(y, top = y + CAB) {
  top = Math.min(top, SHAFT_TOP - 1);
  if (y === cab && top === roof) return;
  if (cab !== undefined) { if (cab !== y) layer(cab, "minecraft:air"); if (roof !== top) layer(roof, "minecraft:air"); }
  layer(y, FLOOR); layer(top, ROOF); cab = y; roof = top;
}
// Also returns nothing, so a rider who steps off at a passing floor is dropped from the trip
const calm = (p) => { for (const e of ["levitation", "slow_falling"]) try { p.removeEffect(e); } catch {} };
function start(to, riders) { if (trip || to === cab) return; trip = { to, up: to > cab, riders: riders.map((p) => p.id), at: system.currentTick, last: undefined, stuck: 0 }; rest = system.currentTick; }
function finish(riders) {
  move(trip.to);
  for (const p of riders) { calm(p); if (Math.abs(p.location.y - trip.to - 1) > 0.6 || !inShaft(p)) p.teleport({ ...MID, y: trip.to + 1 }, { dimension: dim() }); p.playSound("random.orb"); p.onScreenDisplay.setActionBar(`§b${STOPS.find((s) => s.y === trip.to).name}`); asked.set(p.id, system.currentTick); }
  trip = undefined; rest = system.currentTick;
}
function ride() {
  const riders = trip.riders.map((id) => world.getEntity(id)).filter((p) => p?.isValid && (inShaft(p) || calm(p))), { to, up } = trip;
  trip.riders = riders.map((p) => p.id);
  if (!riders.length) { const y = cab + Math.sign(to - cab); move(y); if (y === to) finish([]); return; }
  const ys = riders.map((p) => p.location.y), y = Math.min(...ys), gone = up ? y >= to + 1 : y <= to + 3;
  trip.stuck = trip.last !== undefined && Math.abs(y - trip.last) < 0.05 ? trip.stuck + STEP : 0; trip.last = y;
  if (gone || trip.stuck > 40 || system.currentTick - trip.at > 1200) return finish(riders);
  for (const p of riders) p.addEffect(up ? "levitation" : "slow_falling", 20, { amplifier: up ? LIFT : 0, showParticles: false });
  // Going up the floor trails just under the riders; going down it stays ahead of them
  const high = Math.floor(Math.max(...ys)) + 6;
  move(up ? Math.max(cab, Math.min(to, Math.floor(y) - 2)) : Math.max(to, Math.min(cab, Math.floor(y) - 3)), high);
  for (const p of riders) p.onScreenDisplay.setActionBar(`§b${Math.max(0, Math.round((p.location.y - TOWER.ground - 1) * (553 / (TOWER.top - TOWER.ground))))} m`);
}
async function ask(p) {
  asked.set(p.id, Infinity);
  const stops = STOPS.filter((s) => s.y !== cab), f = new ActionFormData().title("CN Tower elevator"); stops.forEach((s) => f.button(s.name));
  try {
    const { canceled, selection } = await f.show(p);
    asked.set(p.id, system.currentTick);
    if (canceled || !p.isValid || trip || !inShaft(p)) return;
    start(stops[selection].y, world.getAllPlayers().filter(inShaft));
  } catch { asked.set(p.id, system.currentTick); }
}
function tick() {
  const here = near();
  if (!here.length || !dim().isChunkLoaded({ x: S.x1, y: 100, z: S.z1 }) || !dim().isChunkLoaded({ x: S.x2, y: 100, z: S.z2 })) return;
  if (cab === undefined) {
    // Only run once the tower stands. A restart can leave a cab anywhere, so sweep the shaft first.
    if (dim().getBlock({ x: TOWER.x, y: 150, z: TOWER.z })?.typeId !== "minecraft:light_gray_concrete") return;
    dim().fillBlocks(new BlockVolume({ x: S.x1, y: TOWER.ground + 1, z: S.z1 }, { x: S.x2, y: SHAFT_TOP - 1, z: S.z2 }), "minecraft:air"); move(TOWER.ground); console.warn("[pimp] elevator ready");
  }
  if (trip) return ride();
  const now = system.currentTick, inside = here.filter(inShaft);
  for (const p of inside) {
    if (p.location.y < TOWER.ground + 1.5 && cab !== TOWER.ground) { p.teleport({ x: S.door + 2.5, y: TOWER.ground + 1, z: MID.z }, { dimension: dim() }); continue; }
    if (Math.abs(p.location.y - cab - 1) > 1.5) { p.addEffect("slow_falling", 20, { showParticles: false }); continue; }
    if (now - (asked.get(p.id) ?? -999) > 80) ask(p);
  }
  for (const p of here) if (!inShaft(p) && asked.get(p.id) !== Infinity) asked.delete(p.id);
  if (inside.length) { rest = now; return; }
  // Somebody waiting at a door calls the cab; otherwise it makes a trip now and then, to be seen from outside
  const waiting = here.find((p) => STOPS.some((s) => Math.abs(p.location.y - s.y - 1) < 1.5 && (s.sides ? Math.hypot(p.location.x - MID.x, p.location.z - MID.z) < 4.5 : Math.hypot(p.location.x - S.door - 1.5, p.location.z - MID.z) < 3)));
  if (waiting) { const s = STOPS.find((q) => Math.abs(waiting.location.y - q.y - 1) < 1.5); rest = now; start(s.y, []); } else if (now - rest > IDLE) start(cab === STOPS[0].y ? STOPS[2].y : STOPS[0].y, []);
}
export function startElevator() { system.runInterval(() => { try { tick(); } catch (e) { console.warn(`[pimp] elevator: ${e}`); trip = undefined; } }, STEP); }
