import { world, system } from "@minecraft/server";
import { CLAW, AREA, BOXES, CELLS } from "./crab.js";
import { perm, fill } from "./fujibuild.js";

const NAME = "pimp_crab", STATUS = "crab:status";
const wait = (t) => new Promise((r) => system.runTimeout(r, t));
let running = false;
export const crabDone = () => world.getDynamicProperty(STATUS) === "done";

export function startCrab(force) {
  if (running) return console.warn("[pimp] crab already building");
  if (crabDone() && !force) return console.warn("[pimp] crab already built; use: scriptevent pimp:crab force");
  world.setDynamicProperty(STATUS, "building"); run();
}
// The build takes seconds, so an interrupted one starts over
export function resumeCrab() { if (world.getDynamicProperty(STATUS) === "building" && !running) run(); }

async function run() {
  running = true;
  const areas = world.tickingAreaManager, dimension = world.getDimension("overworld"), id = `${NAME}_${system.currentTick}`;
  try {
    for (const b of [...BOXES.map((q) => q[6]), ...CELLS.values()]) perm(b);
    const made = areas.createTickingArea(id, { dimension, from: { x: AREA.x, y: 0, z: AREA.z }, to: { x: AREA.x2, y: 0, z: AREA.z2 } }).then(() => true);
    if (!(await Promise.race([made, wait(600).then(() => false)]))) throw new Error("area did not load");
    for (const b of BOXES) { await fill(...b); await wait(1); }
    for (const [k, b] of CELLS) { const [x, y, z] = k.split(",").map(Number); await fill(x, y, z, x, y, z, b); }
    await wait(20);
    for (const e of dimension.getEntities({ type: "minecraft:item", location: { x: CLAW.x, y: CLAW.y, z: CLAW.z }, maxDistance: 60 })) e.remove();
    world.setDynamicProperty(STATUS, "done");
    console.warn("[pimp] crab finished"); world.sendMessage("§6[Crab Claw]§r A giant crab claw has surfaced on the shore north of Mount Fuji. Find it in the World Menu.");
  } catch (e) { console.error(`[pimp] crab stopped: ${e} ${e.stack}`); }
  finally { running = false; for (const a of areas.getAllTickingAreas()) if (a.identifier.startsWith(NAME)) areas.removeTickingArea(a); }
}
