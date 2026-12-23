// Places and undoes builds sent by ../kit.mjs. Only the server console can use it. Answers are log lines: [kit] {json}
import { world, system, BlockPermutation, BlockVolume, StructureSaveMode } from "@minecraft/server";
import { decode, checksum, isAttached, settled } from "./wire.js";
import { isNatural, isTrunk } from "./natural.js";

const KEEP = 10, BUILD_TICKS = 400, SETTLE_TICKS = 40, READS_PER_TICK = 1500, UNDOS_PER_TICK = 150;
const dim = () => world.getDimension("overworld");
const wait = (ticks) => new Promise((done) => system.runTimeout(done, ticks));
const answer = (req, body) => console.warn(`[kit] ${JSON.stringify({ req, ...body })}`);
const loadStack = () => JSON.parse(world.getDynamicProperty("kit:stack") ?? "[]");
const saveStack = (stack) => world.setDynamicProperty("kit:stack", JSON.stringify(stack));
const before = (id) => `kit:${id}_before`, after = (id) => `kit:${id}_after`;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const pending = new Map();
let busy = false;

class Refused extends Error {
  constructor(message, details) { super(message); this.details = details; }
}

function where() {
  const players = world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld").sort((a, b) => (a.id < b.id ? -1 : 1)).map((p, i) => {
    const { x, y, z } = p.location, look = p.getViewDirection();
    const ground = dim().getBlockFromRay({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 }, { maxDistance: 300, includeLiquidBlocks: true, includePassableBlocks: false });
    return { n: i + 1, x, y, z, g: ground ? ground.block.y + 1 : Math.floor(y), dx: look.x, dz: look.z };
  });
  return { players, last: loadStack().at(-1)?.anchor, name: loadStack().at(-1)?.name };
}

function begin(req, [chunks, sum, box, anchor, flags, name]) {
  const [x1, y1, z1, x2, y2, z2] = box.split(",").map(Number);
  pending.clear();
  pending.set(req, { chunks: +chunks, sum: +sum, from: { x: x1, y: y1, z: z1 }, to: { x: x2, y: y2, z: z2 }, anchor: anchor.split(",").map(Number), onLast: flags.includes("o"), force: flags.includes("f"), name, parts: [] });
}

function permutation(block) {
  const [id, list] = block.split("|"), states = {};
  for (const pair of list?.split(",") ?? []) { const [k, v] = pair.split("="); states[k] = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? +v : v; }
  try { return BlockPermutation.resolve(`minecraft:${id}`, states); } catch { throw new Refused(`the game does not know the block ${block}`); }
}

// Keeps the area loaded even if everyone walks away.
async function withArea({ from, to }, work) {
  const areas = world.tickingAreaManager, id = `kit_${system.currentTick}`;
  try {
    const loaded = areas.createTickingArea(id, { dimension: dim(), from, to }).then(() => true);
    if (!(await Promise.race([loaded, wait(200).then(() => false)]))) throw new Refused("the area did not load");
    return await work();
  } finally {
    if (areas.hasTickingArea(id)) areas.removeTickingArea(id);
  }
}

function forget(entry) {
  for (const id of [before(entry.id), after(entry.id)]) if (world.structureManager.get(id)) world.structureManager.delete(id);
}

function* cellsOf(boxes) {
  for (const [x1, y1, z1, x2, y2, z2, b] of boxes)
    for (let y = y1; y <= y2; y++) for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) yield { x, y, z, b };
}

function look(x, y, z) {
  const block = dim().getBlock({ x, y, z });
  return block && { id: block.typeId, grown: block.typeId.endsWith("_leaves") && block.permutation.getState("persistent_bit") === false };
}

// Pets and decorations someone would miss. Wild animals move out of the way by themselves.
const DECOR = /^minecraft:(painting|armor_stand|\w*minecart|\w*boat|\w*raft|leash_knot|ender_crystal)$/;
const cherished = (e) => DECOR.test(e.typeId) || e.nameTag || ["is_tamed", "is_saddled"].some((c) => e.hasComponent(`minecraft:${c}`)) || e.getComponent("minecraft:leashable")?.isLeashed;
function belongings(from, to, boxes) {
  const found = {}, size = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  for (const e of dim().getEntities({ location: from, volume: size })) {
    if (e.typeId === "minecraft:player" || !cherished(e)) continue;
    const x = e.location.x - from.x, y = e.location.y - from.y, z = e.location.z - from.z;
    if (boxes.some(([x1, y1, z1, x2, y2, z2]) => x + 0.7 > x1 && x - 0.7 < x2 + 1 && y + 2 > y1 && y < y2 + 1 && z + 0.7 > z1 && z - 0.7 < z2 + 1)) { const id = e.typeId.replace("minecraft:", ""); found[id] = (found[id] ?? 0) + 1; }
  }
  return found;
}

async function checkWay({ from, to, onLast, force }, boxes) {
  // Nobody may end up inside a block. Players are 0.6 wide and 1.8 tall.
  const taken = new Set();
  for (const p of world.getAllPlayers()) {
    if (p.dimension.id !== "minecraft:overworld") continue;
    const { x, y, z } = p.location;
    for (const X of [x - 0.3, x + 0.3]) for (const Z of [z - 0.3, z + 0.3]) for (const Y of [y, y + 0.9, y + 1.8]) taken.add([X - from.x, Y - from.y, Z - from.z].map(Math.floor).join());
  }
  const mine = onLast ? loadStack().filter((e) => e.done).map((e) => ({ from: e.from, to: e.to, blocks: world.structureManager.get(after(e.id)) })) : [];
  const found = force ? {} : belongings(from, to, boxes);
  let reads = 0;
  for (const c of cellsOf(boxes)) {
    if (taken.has(`${c.x},${c.y},${c.z}`)) throw new Refused("someone is standing where it would go");
    if (++reads % READS_PER_TICK === 0) await wait(1);
    const at = add(from, c), id = dim().getBlock(at).typeId;
    if (force || isNatural(id) || isTrunk(look, at)) continue;
    const placed = mine.some((m) => at.x >= m.from.x && at.y >= m.from.y && at.z >= m.from.z && at.x <= m.to.x && at.y <= m.to.y && at.z <= m.to.z
      && m.blocks?.getBlockPermutation({ x: at.x - m.from.x, y: at.y - m.from.y, z: at.z - m.from.z })?.type.id === id);
    if (!placed) found[id.replace("minecraft:", "")] = (found[id.replace("minecraft:", "")] ?? 0) + 1;
  }
  if (Object.keys(found).length) throw new Refused("something is in the way", { blocks: found });
}

async function build(req) {
  const job = pending.get(req), text = job?.parts.join("") ?? "";
  if (!job || Object.keys(job.parts).length !== job.chunks || checksum(text) !== job.sum) throw new Refused("the design did not arrive complete; try again");
  pending.delete(req);
  const { from, to, anchor, name } = job, { palette, boxes } = decode(text), perms = palette.map(permutation);
  await withArea(job, async () => {
    await checkWay(job, boxes);
    const structures = world.structureManager, options = { saveMode: StructureSaveMode.World, includeEntities: false };
    structures.createFromWorld(before(req), dim(), from, to, options);
    const entry = { id: req, name, from, to, anchor, done: false }, stack = [...loadStack(), entry];
    while (stack.length > KEEP) forget(stack.shift());
    // Write down what goes where first, so undo can tell the kit's blocks from anyone else's even after a crash.
    const own = structures.createEmpty(after(req), { x: to.x - from.x + 1, y: to.y - from.y + 1, z: to.z - from.z + 1 }, StructureSaveMode.World);
    let reads = 0;
    for (const { b, ...c } of cellsOf(boxes)) { own.setBlockPermutation(c, perms[b]); if (++reads % READS_PER_TICK === 0) await wait(1); }
    own.saveToWorld();
    saveStack(stack);

    world.sendMessage(`§b[Build Kit]§r Building: ${name.replaceAll("-", " ")}...`);
    const perTick = Math.max(1, Math.ceil(boxes.length / BUILD_TICKS));
    for (let i = 0; i < boxes.length; i++) {
      const [x1, y1, z1, x2, y2, z2, b] = boxes[i];
      dim().fillBlocks(new BlockVolume(add(from, { x: x1, y: y1, z: z1 }), add(from, { x: x2, y: y2, z: z2 })), perms[b]);
      if (i % perTick === perTick - 1) await wait(1);
    }
    await wait(SETTLE_TICKS);

    for (const { b, ...c } of cellsOf(boxes)) {
      const now = dim().getBlock(add(from, c)).permutation;
      if (settled(perms[b].type.id, now.type.id)) own.setBlockPermutation(c, now);
      if (++reads % READS_PER_TICK === 0) await wait(1);
    }
    own.saveToWorld();
    entry.done = true;
    saveStack(stack);
    world.sendMessage("§b[Build Kit]§r Done!");
  });
  return { ok: true };
}

async function undo() {
  const stack = loadStack(), entry = stack.at(-1);
  if (!entry) throw new Refused("there is nothing to undo");
  const { from, to } = entry, old = world.structureManager.get(before(entry.id)), own = world.structureManager.get(after(entry.id));
  if (!old || !own) throw new Refused("the saved area is missing; restore a backup instead");
  let kept = 0;
  await withArea(entry, async () => {
    const cells = [];
    for (let y = to.y - from.y; y >= 0; y--) for (let z = 0; z <= to.z - from.z; z++) for (let x = 0; x <= to.x - from.x; x++) {
      const id = own.getBlockPermutation({ x, y, z })?.type.id;
      if (id) cells.push({ x, y, z, id });
      if ((x + z * 64 + y * 4096) % (READS_PER_TICK * 4) === 0) await wait(1);
    }
    cells.sort((a, b) => isAttached(b.id) - isAttached(a.id));
    let n = 0;
    for (const { id, ...c } of cells) {
      const block = dim().getBlock(add(from, c)), was = old.getBlockPermutation(c) ?? BlockPermutation.resolve("minecraft:air"), box = block.getComponent("minecraft:inventory")?.container;
      if (block.typeId === id && !(box && box.emptySlotsCount < box.size)) {
        block.setPermutation(was);
        if (old.getIsWaterlogged(c)) block.setWaterlogged(true);
      } else if (!block.isAir && block.typeId !== was.type.id) kept++; // The same as before: a crash came first.
      if (++n % UNDOS_PER_TICK === 0) await wait(1);
    }
  });
  forget(entry);
  saveStack(stack.slice(0, -1));
  world.sendMessage("§b[Build Kit]§r Undone.");
  return { ok: true, name: entry.name, kept };
}

async function run(req, work) {
  if (busy) return answer(req, { error: "busy with another build" });
  busy = true;
  const alive = system.runInterval(() => answer(req, { progress: true }), 200);
  try { answer(req, await work()); } catch (e) {
    answer(req, { error: e instanceof Refused ? e.message : `${e}`, ...e.details });
  } finally { system.clearRun(alive); busy = false; }
}

system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.sourceType !== "Server") return;
  const [req, ...rest] = e.message.split(" ");
  if (e.id === "kit:where") answer(req, where());
  if (e.id === "kit:begin") begin(req, rest);
  if (e.id === "kit:data") { const job = pending.get(req); if (job) job.parts[+rest[0]] = rest[1]; }
  if (e.id === "kit:go") run(req, () => build(req));
  if (e.id === "kit:undo") run(req, undo);
}, { namespaces: ["kit"] });

// A restart mid-build leaves its loaded area behind.
world.afterEvents.worldLoad.subscribe(() => {
  const areas = world.tickingAreaManager;
  for (const area of areas.getAllTickingAreas()) if (area.identifier.startsWith("kit_")) areas.removeTickingArea(area);
});
