import { world, system, BlockPermutation } from "@minecraft/server";
import { TOWER, GROUND, DIAL, FACE, HAND, HUB, SIDES, CELLS, cellAt, clock, hands, struck, strikes, CHIME } from "./bigben.js";

// Big Ben's hands follow the game's time, and it strikes the hour for whoever is near. The dials belong to the building; only their glass is touched.
const FAR = 160, HEAR = 110, EVERY = 20;
const dim = () => world.getDimension("overworld"), block = (id) => BlockPermutation.resolve(`minecraft:${id}`);
const near = (r) => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && Math.hypot(p.location.x - TOWER.x, p.location.z - TOWER.z) < r);
let before, shown = "";
// Each cell is compared with the world, so a hand left over from before a restart goes as well
function show(time) {
  const on = hands(time), key = `${time.hour} ${Math.floor(time.minute / 5)}`; if (key === shown) return;
  for (let s = 0; s < SIDES.length; s++) for (const [u, v] of CELLS) {
    const b = dim().getBlock(cellAt(s, u, v)), want = `minecraft:${!u && !v ? HUB : on.has(`${u},${v}`) ? HAND : FACE}`; if (!b || b.typeId === want) continue;
    if (![FACE, HAND, HUB].some((id) => b.typeId === `minecraft:${id}`)) continue; // no clock here, or somebody changed it: leave that be
    b.setPermutation(block(want.slice(10)));
  }
  shown = key;
}
function ring(hour) {
  const play = (id, volume, pitch) => { for (const p of near(HEAR)) p.playSound(id, { location: { x: TOWER.x, y: p.location.y, z: TOWER.z }, volume, pitch }); };
  for (const [t, n] of CHIME) system.runTimeout(() => safe(() => play("note.bell", 6, 2 ** ((n - 12) / 12))), t + 1);
  for (let i = 0; i < strikes(hour); i++) system.runTimeout(() => safe(() => play("block.bell.hit", 8, 0.5)), CHIME.at(-1)[0] + 40 + i * 32);
}
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] big ben: ${e}`); } };
export function startBigBen() {
  system.runInterval(() => safe(() => {
    const now = world.getTimeOfDay(), was = before; before = now; if (!near(FAR).length || !dim().isChunkLoaded({ ...TOWER, y: GROUND + DIAL.h })) { shown = ""; return; }
    show(clock(now)); if (struck(was, now)) ring(clock(now).hour);
  }), EVERY);
}
