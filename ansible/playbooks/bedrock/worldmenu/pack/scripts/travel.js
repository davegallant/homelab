// Trips between the worlds. Used by this pack and, copied by the playbook, by the shared world's castle pack.
import { world, system, BlockPermutation, PlayerPermissionLevel, TextPrimitive } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { HERE, WORLDS } from "./config.js";
import { frame, frameBlock, inside, Doorman, others } from "./rules.js";

const KEY = "travel:portals";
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
  // The menu no longer makes portals. Ones made before keep working until someone removes them.
  if (isBuilder(p) && load().length) add("§4Remove the nearest portal", () => removeNearest(p));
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
