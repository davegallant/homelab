// Trips between the worlds. Used by this pack and, copied by the playbook, by the shared world's castle pack.
import { world, system, BlockPermutation, PlayerPermissionLevel, TextPrimitive } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { HERE, WORLDS } from "./config.js";
import { portalAhead, frame, frameBlock, inside, Doorman, others } from "./rules.js";

const KEY = "travel:portals", MOST = 6, SOFT = /^minecraft:(air|short_grass|tall_grass|fern|large_fern|snow_layer|dandelion|poppy|leaf_litter|pink_petals|wildflowers)$/;
const dim = () => world.getDimension("overworld");
let known;
const load = () => (known ??= JSON.parse(world.getDynamicProperty(KEY) ?? "[]"));
const targets = others(WORLDS, HERE), doorman = new Doorman();
export const isBuilder = (p) => p.playerPermissionLevel === PlayerPermissionLevel.Operator;
const quiet = (f) => () => { try { f(); } catch (e) { console.warn(`[travel] ${e}`); } };

function save(portals) { known = portals; world.setDynamicProperty(KEY, JSON.stringify(portals)); label(); }

// Add-ons may not run /transfer. ../../../files/bedrock_travel.py reads this line from the server log and does it.
export function visit(p, to) {
  p.sendMessage(`§d[Portal]§r Off to ${to.label}!`); p.playSound("portal.travel", { volume: 0.4 });
  console.warn(`[travel] ${JSON.stringify({ player: p.name, to: to.id })}`);
}

export function putPortal(p, to) {
  const portals = load();
  if (p.dimension.id !== "minecraft:overworld") return p.sendMessage("Portals only work in the overworld.");
  if (portals.length >= MOST) return p.sendMessage(`This world already has ${MOST} portals. Remove one first.`);
  const spot = portalAhead(p.location, p.getViewDirection()), { edge, hole } = frame(spot), block = (c) => dim().getBlock(c);
  // The bottom row replaces the ground; everything above it must be free.
  if ([...edge, ...hole].some((c) => c.y >= spot.y && !SOFT.test(block(c)?.typeId ?? "none"))) return p.sendMessage("Not enough room there. Find a flat, open spot.");
  const floor = edge.filter((c) => c.y < spot.y).map(block);
  if (floor.some((b) => !b || b.isAir || b.isLiquid || SOFT.test(b.typeId) || b.getComponent("minecraft:inventory") || /bed$|door$|sign$|shulker/.test(b.typeId))) return p.sendMessage("The ground there is not flat and solid. Find another spot.");
  const under = floor.map(({ typeId, permutation }) => ({ id: typeId, states: permutation.getAllStates() }));
  for (const c of edge) block(c).setType(frameBlock(spot, c, to.color));
  for (const c of hole) block(c).setType("minecraft:air");
  save([...portals, { ...spot, to: to.id, under, color: to.color }]);
  p.playSound("random.levelup");
}

export function removeNearest(p) {
  if (p.dimension.id !== "minecraft:overworld") return p.sendMessage("Portals only work in the overworld.");
  const portals = load(), away = (q) => Math.hypot(q.x - p.location.x, q.y - p.location.y, q.z - p.location.z);
  const near = portals.filter((q) => away(q) < 12).sort((a, b) => away(a) - away(b))[0];
  if (!near) return p.sendMessage("Stand next to the portal you want to remove.");
  const { edge } = frame(near), bottom = edge.filter((c) => c.y < near.y);
  for (const c of edge) {
    const b = dim().getBlock(c), was = near.under[bottom.indexOf(c)];
    if (b?.typeId === frameBlock(near, c, near.color)) b.setPermutation(was ? BlockPermutation.resolve(was.id, was.states) : BlockPermutation.resolve("minecraft:air"));
  }
  save(portals.filter((q) => q !== near));
}

export async function travelMenu(p) {
  const f = new ActionFormData().title("Visit another world"), actions = [];
  const add = (text, act) => { f.button(text); actions.push(act); };
  for (const to of targets) add(`Go to ${to.label}`, () => visit(p, to));
  if (isBuilder(p)) {
    for (const to of targets) add(`§5Put a portal to ${to.label} here`, () => putPortal(p, to));
    add("§4Remove the nearest portal", () => removeNearest(p));
  }
  const { selection } = await f.show(p);
  if (selection !== undefined && p.isValid) actions[selection]();
}

let shown = [];
function label() {
  const m = world.primitiveShapesManager;
  shown.forEach((t) => m.removeText(t)); shown = [];
  for (const q of load()) {
    const to = targets.find((w) => w.id === q.to), mid = q.axis === "x" ? { x: q.x + 1, z: q.z + 0.5 } : { x: q.x + 0.5, z: q.z + 1 };
    if (!to) continue;
    const t = new TextPrimitive({ ...mid, y: q.y + 5 }, `§l${to.label}`); t.scale = 2; m.addText(t, dim()); shown.push(t);
  }
}

let ticks = 0;
// Every tick: a sprinter crosses the doorway in three.
function tick() {
  const portals = load(), here = world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
  for (const p of here) {
    const q = portals.find((r) => inside(r, p.location)), to = q && targets.find((w) => w.id === q.to);
    if (doorman.enters(p.id, !!q) && to) visit(p, to);
  }
  if (ticks++ % 5) return;
  for (const q of portals) if (here.some((p) => Math.hypot(p.location.x - q.x, p.location.z - q.z) < 40) && dim().isChunkLoaded(q))
    for (const c of frame(q).hole) if (Math.random() < 0.3) dim().spawnParticle("minecraft:endrod", { x: c.x + Math.random(), y: c.y + Math.random(), z: c.z + Math.random() });
}
export function startTravel() {
  system.runTimeout(quiet(label), 60);
  system.runInterval(quiet(tick), 1);
  world.afterEvents.playerLeave.subscribe(({ playerId }) => doorman.forget(playerId));
}
