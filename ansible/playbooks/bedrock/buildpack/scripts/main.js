// World Builds, for any world, such as one on an iPad: a menu that builds a place around the player and can put the land
// back. worldgen/pack-builds.mjs adds the blocks and the scripts shared with our own world.
import { world, system, ItemStack, BlockPermutation, BlockVolume, PlayerPermissionLevel, StructureSaveMode } from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { BUILDINGS } from "./buildings.js";

const STAR = "minecraft:nether_star", NAME = "§6World Builds", OLD = "§6Lon Lon Ranch", PIECE = 48, SPEED = 10;
const dim = () => world.getDimension("overworld"), wait = (n) => new Promise((r) => system.runTimeout(r, n));
const isBuilder = (p) => p.playerPermissionLevel === PlayerPermissionLevel.Operator;
const tell = (text) => { for (const p of world.getAllPlayers()) p.onScreenDisplay.setActionBar(text); };
let busy = false;
// Where a building is, and how far along: undefined, "building", "built" or "undoing". Both outlast a restart.
const stage = (id) => world.getDynamicProperty(BUILDINGS[id].keep.stage), setStage = (id, s) => world.setDynamicProperty(BUILDINGS[id].keep.stage, s);
const offset = (id) => JSON.parse(world.getDynamicProperty(BUILDINGS[id].keep.place) ?? "null");
function settle(id, to) { world.setDynamicProperty(BUILDINGS[id].keep.place, to && JSON.stringify(to)); if (to) BUILDINGS[id].move?.(to); }

// Properties reach the disk only now and then, so a crash can lose them while the blocks stay. A saved structure is
// written at once: once the land is saved, one more is named after the place, builds:palace_at_12_m64_7 (m for minus).
const flag = (id) => BUILDINGS[id].keep.flag, flags = (id) => world.structureManager.getWorldStructureIds().filter((q) => q.startsWith(flag(id)));
function plant(id) { const o = offset(id), a = area(id), at = { x: a.x1, y: a.y1, z: a.z1 }; world.structureManager.createFromWorld(flag(id) + [o.x, o.y, o.z].join("_").replaceAll("-", "m"), dim(), at, at, { includeEntities: false, saveMode: StructureSaveMode.World }); }
function recover(id) { const [q] = flags(id); if (!q || stage(id)) return; const [x, y, z] = q.slice(flag(id).length).replaceAll("m", "-").split("_").map(Number); settle(id, { x, y, z }); setStage(id, "building"); }

// The space it fills. The world's lowest layer is bedrock, which stays, so a superflat world works too.
function area(id) {
  const [x1, y1, z1, x2, y2, z2] = BUILDINGS[id].box, o = offset(id);
  return { x1: x1 + o.x, y1: Math.max(y1 + o.y, dim().heightRange.min + 1), z1: z1 + o.z, x2: x2 + o.x, y2: y2 + o.y, z2: z2 + o.z };
}
const within = (id, p) => { const a = area(id); return p.x >= a.x1 && p.x < a.x2 + 1 && p.z >= a.z1 && p.z < a.z2 + 1 && p.y >= a.y1 && p.y < a.y2 + 1; };
// A ticking area holds 100 chunks: strips of 6 by 16 always fit
function strips(id) {
  const a = area(id), out = [];
  for (let x = Math.floor(a.x1 / 16); x <= Math.floor(a.x2 / 16); x += 6) for (let z = Math.floor(a.z1 / 16); z <= Math.floor(a.z2 / 16); z += 16) out.push([Math.max(a.x1, x * 16), Math.max(a.z1, z * 16), Math.min(a.x2, x * 16 + 95), Math.min(a.z2, z * 16 + 255)]);
  return out;
}
const unload = () => { for (let i = 0; i < 9; i++) try { dim().runCommand(`tickingarea remove builds${i}`); } catch {} };
async function load(id) {
  const d = dim(), all = strips(id), y = area(id).y1, add = () => all.forEach(([x1, z1, x2, z2], i) => { try { d.runCommand(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} builds${i} true`); } catch {} });
  const missing = () => { let n = 0; for (const [x1, z1, x2, z2] of all) for (let x = x1; ; x = Math.min(x + 16, x2)) { for (let z = z1; ; z = Math.min(z + 16, z2)) { if (!d.isChunkLoaded({ x, y, z })) n++; if (z === z2) break; } if (x === x2) break; } return n; };
  add();
  // New land sometimes stalls with a few chunks missing, and loads once it is asked for again
  for (let i = 0, last = Infinity, still = 0; i < 360; i++) { const n = missing(); if (!n) { await wait(20); if (!missing()) return; } still = n < last ? 0 : still + 1; last = n; if (still > 15) { unload(); await wait(20); add(); still = 0; last = Infinity; } tell("§6Getting the land ready..."); await wait(10); }
  throw new Error("the land did not load. Try again in a moment");
}
// The land as it was, in pieces the game can save
function pieces(id) {
  const a = area(id), out = [];
  for (let x = a.x1; x <= a.x2; x += PIECE) for (let z = a.z1; z <= a.z2; z += PIECE) out.push({ id: `${BUILDINGS[id].keep.land}${out.length}`, from: { x, y: a.y1, z }, to: { x: Math.min(x + PIECE - 1, a.x2), y: a.y2, z: Math.min(z + PIECE - 1, a.z2) } });
  return out;
}
const known = new Map(), permutation = (text) => {
  if (known.has(text)) return known.get(text);
  const [name, st] = text.split("|"), states = {};
  for (const q of st ? st.split(",") : []) { const i = q.indexOf("="), v = q.slice(i + 1); states[q.slice(0, i)] = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? +v : v; }
  const b = BlockPermutation.resolve(`minecraft:${name}`, states); known.set(text, b); return b;
};
const strip = (id, types) => { for (const type of types) for (const e of dim().getEntities({ type })) if (within(id, e.location)) e.remove(); };

export async function build(id) {
  const { name, NAMES, BOXES, ART } = BUILDINGS[id], o = offset(id); NAMES.forEach(permutation); // a wrong name fails before anything changes
  await load(id); const low = area(id).y1;
  if (stage(id) !== "building") {
    for (const { id: piece, from, to } of pieces(id)) { world.structureManager.delete(piece); world.structureManager.createFromWorld(piece, dim(), from, to, { includeEntities: false, saveMode: StructureSaveMode.World }); await wait(2); }
    plant(id); setStage(id, "building");
  }
  for (let i = 0; i < BOXES.length; i++) {
    const [x1, y1, z1, x2, y2, z2, b] = BOXES[i];
    if (y2 + o.y >= low) dim().fillBlocks(new BlockVolume({ x: x1 + o.x, y: Math.max(low, y1 + o.y), z: z1 + o.z }, { x: x2 + o.x, y: y2 + o.y, z: z2 + o.z }), permutation(NAMES[b]));
    if (i % SPEED === 0) { if (i % 200 === 0) tell(`§6Building ${name}: ${Math.floor((i * 100) / BOXES.length)}%`); await wait(1); }
  }
  strip(id, ["minecraft:painting", "minecraft:item"]); await wait(5); // from a build that was cut short
  for (const [i, [art, x, y, z]] of ART.entries()) { world.structureManager.place(art, dim(), { x: x + o.x, y: y + o.y, z: z + o.z }); if (i % 4 === 0) await wait(1); }
  setStage(id, "built"); unload(); tell(`§6${name} is ready!`); console.warn(`[builds] built ${id}`);
}
export async function undo(id) {
  setStage(id, "undoing"); await load(id); const all = pieces(id); strip(id, ["minecraft:painting", "pimp:guard"]); const clear = () => BUILDINGS[id].leave?.((l) => within(id, l)); clear();
  for (const { id: piece, from } of all) { if (world.structureManager.get(piece)) world.structureManager.place(piece, dim(), from, { includeEntities: false }); await wait(4); }
  clear(); strip(id, ["minecraft:item"]); for (const { id: piece } of all) world.structureManager.delete(piece); for (const q of flags(id)) world.structureManager.delete(q);
  setStage(id, undefined); settle(id, undefined); unload(); tell("The land is back as it was"); console.warn(`[builds] undone ${id}`);
}
async function run(job, id) {
  if (busy) return; busy = true;
  try { await job(id); } catch (e) { unload(); console.warn(`[builds] ${e}`); world.sendMessage(`§c${BUILDINGS[id].name}: ${e.message ?? e}`); if (!stage(id)) settle(id, undefined); }
  busy = false;
}
const overlap = (a, b) => a.x1 <= b.x2 && b.x1 <= a.x2 && a.z1 <= b.z2 && b.z1 <= a.z2;
export function buildAround(id, l) {
  const { feet } = BUILDINGS[id]; settle(id, { x: Math.floor(l.x) - feet.x, y: Math.floor(l.y) - 1 - feet.y, z: Math.floor(l.z) - feet.z });
  const a = area(id), near = Object.keys(BUILDINGS).find((q) => q !== id && stage(q) && overlap(a, area(q)));
  const no = a.y2 >= dim().heightRange.max ? "That is too high up. Pick lower ground." : near && `That is too close to ${BUILDINGS[near].name}.`;
  if (no) { settle(id, undefined); return no; }
  run(build, id);
}
function visit(p, id) { const { VIEW: v, LOOK: l } = BUILDINGS[id], o = offset(id), at = ([x, y, z]) => ({ x: x + o.x, y: y + o.y, z: z + o.z }); p.teleport(at(v), { dimension: dim(), facingLocation: at(l) }); }

async function menu(p) {
  if (busy) return p.sendMessage("Something is being built. Give it a few minutes.");
  const ids = Object.keys(BUILDINGS), f = new ActionFormData().title("World Builds"); for (const id of ids) f.button(`${BUILDINGS[id].name}${stage(id) === "built" ? "\n§2built" : ""}`);
  const { selection } = await f.show(p); if (selection !== undefined && p.isValid) await open(p, ids[selection]);
}
async function open(p, id) {
  const { name, box, where } = BUILDINGS[id], f = new ActionFormData().title(name), acts = [], add = (text, act) => { f.button(text); acts.push(act); };
  if (stage(id) === "built") add("Go there", () => visit(p, id));
  else if (!stage(id) && isBuilder(p) && p.dimension.id === "minecraft:overworld") add("Build it around me", async () => {
    const l = p.location, ask = await new MessageFormData().title("Build it here?").body(`${name} is ${box[3] - box[0] + 1} blocks wide and ${box[5] - box[2] + 1} long. ${where}\n\nEverything in that space is replaced, so pick a big, empty spot. It takes a few minutes. You can put the land back later from this menu.`).button1("Build it").button2("Not here").show(p);
    if (ask.selection !== 0 || busy || stage(id)) return;
    const no = buildAround(id, l); if (no) p.sendMessage(no);
  });
  if (stage(id) === "building" && isBuilder(p)) add("Finish building it", () => run(build, id));
  if (stage(id) && isBuilder(p)) add("§4Take it away", async () => {
    const ask = await new MessageFormData().title("Take it away?").body(`The land goes back to how it was before ${name}. Anything built there since then is lost.`).button1("Take it away").button2("Keep it").show(p);
    if (ask.selection === 0 && !busy) run(undo, id);
  });
  if (!acts.length) return p.sendMessage("Only the owner of this world can build, and only in the overworld.");
  const { selection } = await f.show(p); if (selection !== undefined && p.isValid) await acts[selection]();
}
function giveStar(p) {
  const bag = p.getComponent("minecraft:inventory")?.container; if (!bag) return;
  for (let i = 0; i < bag.size; i++) { const it = bag.getItem(i); if (it?.nameTag === NAME) return; if (it?.nameTag === OLD) { it.nameTag = NAME; bag.setItem(i, it); return; } }
  const star = new ItemStack(STAR, 1); star.nameTag = NAME; star.keepOnDeath = true; bag.addItem(star);
}
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => { if (itemStack.nameTag === NAME || itemStack.nameTag === OLD) menu(source).catch((e) => console.warn(`[builds] ${e}`)); });
world.afterEvents.playerSpawn.subscribe(({ player }) => system.runTimeout(() => { if (player.isValid) giveStar(player); }, 40));
world.afterEvents.entitySpawn.subscribe(({ entity }) => system.runTimeout(() => {
  try { if (entity.isValid && entity.dimension.id === "minecraft:overworld" && !entity.nameTag && entity.matches({ families: ["monster"] }) && Object.keys(BUILDINGS).some((id) => stage(id) === "built" && within(id, entity.location))) entity.remove(); } catch {}
}, 2));
world.afterEvents.worldLoad.subscribe(() => {
  for (const [id, b] of Object.entries(BUILDINGS)) {
    recover(id); const o = offset(id); if (o) b.move?.(o); b.start?.(() => stage(id) === "built" && !busy);
    if (o && !stage(id)) { unload(); settle(id, undefined); }
  }
  // Closing the game half way through is fine: it carries on next time
  const left = Object.keys(BUILDINGS).find((id) => /^(building|undoing)$/.test(stage(id))); if (left) system.runTimeout(() => run(stage(left) === "building" ? build : undo, left), 100);
});
