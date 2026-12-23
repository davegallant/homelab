// Lon Lon Ranch for any world, such as one on an iPad. ranch.js and ranchlife.js come from the shared world's pack.
import { world, system, ItemStack, BlockPermutation, BlockVolume, PlayerPermissionLevel, StructureSaveMode } from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { BOXES } from "./blocks.js";
import { SITE, CORRAL, GROUND, moveRanch, inRanch } from "./ranch.js";
import { startRanch, ranchBuilt } from "./ranchlife.js";

const PLACE = "lonlon:place", STAGE = "lonlon:stage", STAR = "minecraft:nether_star", NAME = "§6Lon Lon Ranch", AREA = "lonlon", PIECE = 48, FRONT = 5, TOP = 7;
const HOME = { x: CORRAL.x, y: GROUND, z: CORRAL.z };
const dim = () => world.getDimension("overworld"), wait = (n) => new Promise((r) => system.runTimeout(r, n));
const place = () => JSON.parse(world.getDynamicProperty(PLACE) ?? "null"), stage = () => world.getDynamicProperty(STAGE);
const isBuilder = (p) => p.playerPermissionLevel === PlayerPermissionLevel.Operator;
let at = { x: 0, y: 0, z: 0 }, busy = false;
const settle = (to) => { moveRanch(to.x - at.x, to.y - at.y, to.z - at.z); at = to; };
const area = () => ({ x1: SITE.x1, x2: SITE.x2, y1: SITE.y1, y2: SITE.y2 + TOP, z1: SITE.z1 - FRONT, z2: SITE.z2 });

async function load() {
  const a = area(), d = dim();
  // After a restart the area is still there. Removing it first would unload the land again.
  try { d.runCommand(`tickingarea add ${a.x1} 0 ${a.z1} ${a.x2} 0 ${a.z2} ${AREA} true`); } catch {}
  const loaded = () => { for (let x = a.x1; ; x = Math.min(x + 16, a.x2)) { for (let z = a.z1; ; z = Math.min(z + 16, a.z2)) { if (!d.isChunkLoaded({ x, y: a.y1, z })) return false; if (z === a.z2) break; } if (x === a.x2) return true; } };
  for (let i = 0; i < 120; i++) { if (loaded()) { await wait(20); if (loaded()) return; } await wait(10); }
  throw new Error("the land did not load. Try again in a moment");
}
const unload = () => { try { dim().runCommand(`tickingarea remove ${AREA}`); } catch {} };
// The land as it was, in pieces the game can save
function pieces() {
  const a = area(), out = [];
  for (let x = a.x1; x <= a.x2; x += PIECE) for (let z = a.z1; z <= a.z2; z += PIECE) out.push({ id: `lonlon:before_${out.length}`, from: { x, y: a.y1, z }, to: { x: Math.min(x + PIECE - 1, a.x2), y: a.y2, z: Math.min(z + PIECE - 1, a.z2) } });
  return out;
}
const permutation = (text) => {
  const [id, st] = text.split("|"), states = {};
  for (const q of st ? st.split(",") : []) { const i = q.indexOf("="), v = q.slice(i + 1); states[q.slice(0, i)] = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? +v : v; }
  return BlockPermutation.resolve(`minecraft:${id}`, states);
};
const tell = (text) => { for (const p of world.getAllPlayers()) p.onScreenDisplay.setActionBar(text); };
const clearHerd = () => { for (const e of dim().getEntities({ tags: ["ranch"] })) if (inRanch(e.location)) e.remove(); };

export async function build() {
  await load();
  if (stage() !== "building") {
    for (const { id, from, to } of pieces()) { world.structureManager.delete(id); world.structureManager.createFromWorld(id, dim(), from, to, { includeEntities: false, saveMode: StructureSaveMode.World }); await wait(2); }
    world.setDynamicProperty(STAGE, "building");
  }
  for (let i = 0; i < BOXES.length; i++) {
    const [x1, y1, z1, x2, y2, z2, b] = BOXES[i];
    dim().fillBlocks(new BlockVolume({ x: x1 + at.x, y: y1 + at.y, z: z1 + at.z }, { x: x2 + at.x, y: y2 + at.y, z: z2 + at.z }), permutation(b));
    if (i % 12 === 0) { if (i % 240 === 0) tell(`§6Building Lon Lon Ranch: ${Math.floor((i * 100) / BOXES.length)}%`); await wait(1); }
  }
  world.setDynamicProperty(STAGE, "built"); unload(); tell("§6Lon Lon Ranch is ready!"); console.warn("[lonlon] built");
}
export async function undo() {
  world.setDynamicProperty(STAGE, "undoing"); await load(); clearHerd();
  for (const { id, from } of pieces()) { if (world.structureManager.get(id)) world.structureManager.place(id, dim(), from, { includeEntities: false }); await wait(4); }
  for (const { id } of pieces()) world.structureManager.delete(id);
  clearHerd(); world.setDynamicProperty(STAGE, undefined); world.setDynamicProperty(PLACE, undefined); unload(); tell("The land is back as it was"); console.warn("[lonlon] undone");
}
async function run(job) {
  if (busy) return; busy = true;
  try { await job(); } catch (e) { unload(); console.warn(`[lonlon] ${e}`); world.sendMessage(`§cLon Lon Ranch: ${e.message ?? e}`); if (!stage()) world.setDynamicProperty(PLACE, undefined); }
  busy = false;
}
export function buildAround(l) {
  const to = { x: Math.floor(l.x) - HOME.x, y: Math.floor(l.y) - 1 - HOME.y, z: Math.floor(l.z) - HOME.z }, { min, max } = dim().heightRange;
  settle(to); const a = area(); if (a.y1 < min || a.y2 >= max) return "Pick a spot nearer to sea level.";
  world.setDynamicProperty(PLACE, JSON.stringify(to)); run(build);
}
// Stand clear of the note block in the middle
const visit = (p) => p.teleport({ x: CORRAL.x + 0.5, y: GROUND + 1, z: SITE.z1 + 4.5 }, { dimension: dim(), facingLocation: { x: CORRAL.x, y: GROUND + 2, z: CORRAL.z } });

async function menu(p) {
  if (busy) return p.sendMessage("The ranch is being worked on. Give it a minute.");
  const f = new ActionFormData().title("Lon Lon Ranch"), acts = [], add = (text, act) => { f.button(text); acts.push(act); };
  if (stage() === "built") add("Go to the ranch", () => visit(p));
  else if (isBuilder(p) && p.dimension.id === "minecraft:overworld") add("Build the ranch around me", async () => {
    const l = p.location, w = SITE.x2 - SITE.x1 + 1, n = SITE.z2 - SITE.z1 + 1 + FRONT;
    const ask = await new MessageFormData().title("Build it here?").body(`The ranch is ${w} by ${n} blocks, with you in the middle and the ground at your feet. Everything in that space is replaced.\n\nPick a big, flat, empty spot. You can put the land back later from this menu.`).button1("Build it").button2("Not here").show(p);
    if (ask.selection !== 0 || busy || stage()) return;
    const no = buildAround(l); if (no) p.sendMessage(no);
  });
  if (stage() === "building" && isBuilder(p)) add("Finish building the ranch", () => run(build));
  if (stage() && isBuilder(p)) add("§4Take the ranch away", async () => {
    const ask = await new MessageFormData().title("Take it away?").body("The land goes back to how it was before the ranch. Anything built inside the ranch since then is lost.").button1("Take it away").button2("Keep it").show(p);
    if (ask.selection === 0) run(undo);
  });
  if (!acts.length) return p.sendMessage("Only the owner of this world can build the ranch, and only in the overworld.");
  const { selection } = await f.show(p); if (selection !== undefined && p.isValid) await acts[selection]();
}
function giveStar(p) {
  const bag = p.getComponent("minecraft:inventory")?.container; if (!bag) return;
  for (let i = 0; i < bag.size; i++) if (bag.getItem(i)?.nameTag === NAME) return;
  const star = new ItemStack(STAR, 1); star.nameTag = NAME; star.keepOnDeath = true; bag.addItem(star);
}
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => { if (itemStack.nameTag === NAME) menu(source).catch((e) => console.warn(`[lonlon] ${e}`)); });
world.afterEvents.playerSpawn.subscribe(({ player }) => system.runTimeout(() => { if (player.isValid) giveStar(player); }, 40));
world.afterEvents.entitySpawn.subscribe(({ entity }) => system.runTimeout(() => {
  try { if (stage() === "built" && entity.isValid && entity.dimension.id === "minecraft:overworld" && inRanch(entity.location) && !entity.nameTag && entity.matches({ families: ["monster"] }) && ranchBuilt()) entity.remove(); } catch {}
}, 2));
world.afterEvents.worldLoad.subscribe(() => {
  const saved = place(); if (saved) settle(saved);
  startRanch(() => stage() === "built" && !busy);
  // Closing the game half way through is fine: it carries on next time
  if (saved && !stage()) { unload(); world.setDynamicProperty(PLACE, undefined); }
  if (saved && stage() === "building") system.runTimeout(() => run(build), 100);
  if (saved && stage() === "undoing") system.runTimeout(() => run(undo), 100);
});
