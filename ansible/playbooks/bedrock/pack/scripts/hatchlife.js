import { world, system } from "@minecraft/server";
import { FLOOR, HATCHES } from "./hatches.js";
import { hatch } from "./hatchrules.js";

// The hidden hatches above the Shinkansen's stations. They are on no menu and have no floating labels: finding them is the fun.
const NEAR = 48, OPEN = 80, EVERY = 2;
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const key = ({ x, y, z }) => `${x},${y},${z}`, away = (p, q) => Math.max(Math.abs(p.location.x - q.x), Math.abs(p.location.z - q.z));
const LIDS = new Map(Object.entries(HATCHES).map(([id, h]) => [key(h.button), id])), until = new Map(), pressed = new Set();

function tickHatch(id, h, now, players) {
  const { lift: l, drop: d } = h, lid = dim().getBlock(l), other = dim().getBlock(d); if (!lid || !other) return;
  if (dim().getBlock({ ...d, y: FLOOR - 3 })?.typeId !== "minecraft:soul_sand") return; // no shaft placed here: leave the floor alone
  const open = lid.isAir || other.isAir, inside = (p, q, low, high) => Math.floor(p.location.x) === q.x && Math.floor(p.location.z) === q.z && p.location.y > q.y + low && p.location.y < q.y + high;
  const occupied = (open ? dim().getEntities({ location: { x: l.x + 1.5, y: l.y, z: l.z + 0.5 }, maxDistance: 4 }).filter((e) => e.getComponent("health")) : players).some((p) => [l, d].some((q) => away(p, { x: q.x + 0.5, z: q.z + 0.5 }) < 0.81 && p.location.y > q.y - 2.2 && p.location.y < q.y + 1)), inLift = players.some((p) => inside(p, l, -4, 0));
  const what = hatch({ open, until: until.get(id) ?? 0, now, occupied, pressed: pressed.delete(id), inLift });
  if (what === "open") { until.set(id, now + OPEN); if (!lid.isAir) lid.setType("minecraft:air"); if (!other.isAir) other.setType("minecraft:air"); }
  if (what === "close") for (const b of [lid, other]) b.setType(`minecraft:${h.floor}`);
}
function tick() {
  const now = system.currentTick, players = here(); // each hatch on its own: a fault in one must not leave somebody under another
  for (const [id, h] of Object.entries(HATCHES)) if (players.some((p) => away(p, h.lift) < NEAR)) safe(() => tickHatch(id, h, now, players));
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] hatch: ${e}`); } };
export function startHatches() {
  world.afterEvents.buttonPush.subscribe(({ block: b, dimension }) => safe(() => { const id = dimension.id === "minecraft:overworld" && LIDS.get(key(b.location)); if (id) pressed.add(id); }));
  system.runInterval(() => safe(tick), EVERY);
}
