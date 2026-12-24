import { world, system } from "@minecraft/server";
import { COUNT, Y, place } from "./guards.js";
import { MEMORIAL, PALACE } from "./palace.js";

// The guards exist only while someone is near enough to see them. In a world where buildpack put the palace elsewhere,
// off is how far it moved, and isOpen() is false while it is being built or taken away.
let off = { x: 0, y: 0, z: 0 }, isOpen = () => true;
const TYPE = "pimp:guard", dim = () => world.getDimension("overworld"), NEAR = 110, POST = "guard:";
let guards = new Map();
const watched = () => world.getAllPlayers().some((p) => p.dimension.id === "minecraft:overworld" && Math.hypot(p.location.x - MEMORIAL.x - off.x, p.location.z - 125 - off.z) < NEAR);
const loaded = () => [45, 70, 90, 112, 137].every((x) => [112, 128, 142].every((z) => dim().isChunkLoaded({ x: x + off.x, y: Y + off.y, z: z + off.z })));
const built = () => dim().getBlock({ x: 90 + off.x, y: PALACE_FLAG.y + off.y, z: PALACE_FLAG.z + off.z })?.typeId === "minecraft:gold_block";
const PALACE_FLAG = { y: Y + 46, z: PALACE.z1 + 7 };
const post = (p) => ({ x: p.x + off.x, y: Y + off.y, z: p.z + off.z });
// Every few seconds: one guard to a post, none left over from before a restart
function muster() {
  const all = dim().getEntities({ type: TYPE });
  if (!isOpen() || !watched()) { for (const e of all) e.remove(); guards.clear(); return; }
  if (!loaded() || !built()) { guards.clear(); return; }
  guards = new Map();
  for (const e of all) { const i = +(e.getTags().find((q) => q.startsWith(POST))?.slice(POST.length) ?? -1); if (i < 0 || i >= COUNT || guards.has(i)) e.remove(); else guards.set(i, e); }
  for (let i = 0; i < COUNT; i++) if (!guards.has(i)) { const p = place(i, system.currentTick), e = dim().spawnEntity(TYPE, post(p), { spawnEvent: `pimp:v${i % 3}` }); e.addTag(POST + i); guards.set(i, e); }
}
function step() {
  for (const [i, e] of guards) {
    if (!e.isValid) { guards.delete(i); continue; }
    const p = place(i, system.currentTick), to = post(p);
    if (e.getProperty("pimp:march") !== p.march) e.setProperty("pimp:march", p.march);
    const l = e.location; if (p.march || Math.hypot(l.x - to.x, l.y - to.y, l.z - to.z) > 0.05 || Math.abs(((e.getRotation().y - p.yaw + 540) % 360) - 180) > 2) e.teleport(to, { rotation: { x: 0, y: ((p.yaw + 540) % 360) - 180 } });
  }
}
const safely = (f) => () => { try { f(); } catch (e) { console.warn(`[pimp] guards: ${e}`); guards.clear(); } };
export const moveGuards = (to) => { off = to; };
export function startGuards(open = isOpen) { isOpen = open; system.runInterval(safely(muster), 60); system.runInterval(safely(step), 1); }
