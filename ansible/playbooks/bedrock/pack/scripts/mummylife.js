import { world, system, BlockPermutation } from "@minecraft/server";
import { GROUND, ORIGIN as O, ROOMS } from "./pyramid.js";
import { COFFINS, Mummy, inRoom, lidColumns } from "./mummies.js";

// The mummies in the Great Pyramid. They exist only while someone is near their chamber, and never hurt anybody.
const TYPE = "pimp:mummy", TAG = "coffin:", NEAR = 32, dim = () => world.getDimension("overworld"), mummies = COFFINS.map((c) => new Mummy(c));
for (const m of mummies) m.beds = COFFINS.filter((c) => c.room === m.coffin.room);
const base = (room) => GROUND + ROOMS[room][2], place = (m, p = m.at) => ({ x: O.x + p.x, y: base(m.coffin.room) + p.y, z: O.z + p.z });
const local = (p) => ({ x: p.x - O.x, z: p.z - O.z }), bodies = new Map(), lids = new Map();
const players = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const inside = (room) => players().filter((p) => Math.abs(p.location.y - base(room) - 1) < 3 && inRoom(room, local(p.location))).map((p) => local(p.location));
const watched = (m) => { const at = place(m); return players().some((p) => Math.hypot(p.location.x - at.x, p.location.y - at.y, p.location.z - at.z) < NEAR); };
const corner = (c) => ({ x: O.x + c.x - 1, y: base(c.room), z: O.z + c.z });
const built = (c) => dim().isChunkLoaded(corner(c)) && dim().getBlock(corner(c))?.typeId === `minecraft:${c.rim}`;
function setLid(c) {
  const on = lidColumns(c.lidNow), slab = BlockPermutation.resolve(`minecraft:${c.lid}`, { "minecraft:vertical_half": "bottom" }), none = BlockPermutation.resolve("minecraft:air");
  for (const col of [-1, 0, 1]) for (let row = 0; row < 4; row++) dim().setBlockPermutation({ x: O.x + c.x + col, y: base(c.room) + 1, z: O.z + c.z + row }, on.includes(col) ? slab : none);
}
const SOUNDS = { scrape: ["block.grindstone.use", 0.5], rising: ["mob.husk.ambient", 0.6], moan: ["mob.husk.ambient", 0.8], closing: ["mob.husk.ambient", 0.5] };
// Every second or so: one body to a coffin, none left over from before a restart
function muster() {
  const found = dim().getEntities({ type: TYPE });
  for (const e of found) { const i = +(e.getTags().find((t) => t.startsWith(TAG))?.slice(TAG.length) ?? -1); if (bodies.get(i)?.id !== e.id) e.remove(); }
  mummies.forEach((m, i) => {
    const c = m.coffin, want = watched(m) && built(c), e = bodies.get(i);
    if (!want) { if (e?.isValid) e.remove(); if (e) { bodies.delete(i); m.reset(); if (built(c)) setLid(c); lids.delete(i); } return; }
    if (e?.isValid) return;
    m.reset(); setLid(c); lids.set(i, 0);
    const n = dim().spawnEntity(TYPE, place(m), { initialRotation: 0 }); n.addTag(TAG + i); n.setProperty("pimp:king", c.king); bodies.set(i, n);
  });
}
function step() {
  if (!bodies.size) return;
  const here = Object.fromEntries(Object.keys(ROOMS).map((r) => [r, inside(r)]));
  for (const [i, e] of bodies) {
    if (!e.isValid) continue;
    const m = mummies[i], c = m.coffin, before = m.at, yaw = m.yaw, news = m.tick(here[c.room], mummies.filter((q) => q.coffin.room === c.room));
    if (lids.get(i) !== c.lidNow) { setLid(c); lids.set(i, c.lidNow); for (let k = 0; k < 6; k++) dim().spawnParticle("minecraft:basic_smoke_particle", { x: O.x + c.x + Math.random() * 2, y: base(c.room) + 1.3, z: O.z + c.z + Math.random() * 4 }); }
    if (SOUNDS[news]) dim().playSound(SOUNDS[news][0], place(m), { pitch: SOUNDS[news][1], volume: 1 });
    if (e.getProperty("pimp:up") === m.lying) e.setProperty("pimp:up", !m.lying);
    if (e.getProperty("pimp:walk") !== m.moving) e.setProperty("pimp:walk", m.moving);
    if (m.at !== before || m.yaw !== yaw) e.teleport(place(m), { rotation: { x: 0, y: m.yaw } });
  }
}
const safely = (f) => () => { try { f(); } catch (e) { console.warn(`[pimp] mummies: ${e}`); } };
export function startMummies() { system.runInterval(safely(muster), 30); system.runInterval(safely(step), 1); }
