// The adventures of the World Menu, one part a run: PART is "hunt" (two players hunt at once), "chests" (those of the other hunts), "stamps" or "races".
//   lab.mjs act acts/adventures.mjs -95.5 74 -112.5
// A simulated player's tap does not reach the script (no playerInteractWithBlock event), so it hits the chests, which counts too.
// What the pack itself noted is in the log: docker logs <lab> | grep "\[pimp\] adventures"
import { spawnSimulatedPlayer } from "@minecraft/server-gametest";
import { GameMode } from "@minecraft/server";
import { HUNTS } from "./hunts.js";
import { GOALS } from "./passport.js";
import { RACES } from "./races.js";
const PART = "hunt";
export default async ({ player, dim, wait, check, log }) => {
  // The land is loaded first: a simulated player loads far land only slowly. A new name each time, as a removed area lingers
  let hops = 0; const start = Date.now() % 100000, to = async (p, [x, y, z]) => { const n = hops++, name = (i) => `hop${start}_${i}`; dim.runCommand(`tickingarea add circle ${x} ${y} ${z} 3 ${name(n)} true`); for (let i = 0; i < 100 && !dim.isChunkLoaded({ x, y, z }); i++) await wait(5); p.teleport({ x: x + 0.5, y, z: z + 0.5 }); await wait(40); if (n) dim.runCommand(`tickingarea remove ${name(n - 1)}`); }, block = ([x, y, z]) => dim.getBlock({ x, y, z }), id = (at) => block(at)?.typeId.slice(10);
  const beside = ([x, y, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y, z + b]).find((q) => (block(q)?.isAir || id(q) === "snow_layer") && block([q[0], y + 1, q[2]])?.isAir && !block([q[0], y - 1, q[2]])?.isAir);
  if (PART === "hunt") {
    const friend = spawnSimulatedPlayer({ dimension: dim, ...player.location }, "Friend", GameMode.Creative); await wait(20); const h = HUNTS[0], bag = (p) => { const c = p.getComponent("inventory").container; return Array.from({ length: c.size }, (_, i) => c.getItem(i)?.nameTag).filter(Boolean); };
    player.addTag(`hunt_${h.id}`); friend.addTag(`hunt_${h.id}`);
    for (const [i, { at }] of h.steps.entries()) {
      await to(player, at); friend.teleport(player.location); await wait(60); check(`chest ${i + 1} stands there`, id(at) === "chest", id(at)); const q = beside(at); check(`and can be reached`, q); if (!q) continue;
      for (const p of [player, friend]) { p.teleport({ x: q[0] + 0.5, y: q[1], z: q[2] + 0.5 }); await wait(6); p.lookAtBlock({ x: at[0], y: at[1], z: at[2] }); p.breakBlock({ x: at[0], y: at[1], z: at[2] }); await wait(8); p.stopBreakingBlock(); await wait(12); }
      check("it cannot be broken", id(at) === "chest");
      if (i === 0) { block(at).setType("minecraft:air"); await wait(60); check("a lost chest comes back", id(at) === "chest"); }
    }
    for (const p of [player, friend]) check(`${p.name} has the prize`, bag(p).includes(h.prize.name), bag(p).join()); friend.remove?.(); return;
  }
  if (PART === "chests") { for (const h of HUNTS.slice(1)) for (const { at } of h.steps) { await to(player, at); await wait(60); check(`${h.id} chest at ${at}`, id(at) === "chest" && beside(at), id(at)); } return; }
  if (PART === "stamps") { for (const g of GOALS) { const at = Array.isArray(g.at[0]) ? g.at[0] : g.at; await to(player, at); await wait(10); log(`${g.id}: stands at y ${player.location.y.toFixed(1)}`); } return; }
  // Races: in hops of five blocks from point to point, as the paths themselves are walked in the tests of the designs
  player.setGameMode("Survival");
  for (const r of RACES) { await to(player, r.start); player.isSneaking = true; await wait(4); player.isSneaking = false; await wait(70); let l = { ...player.location };
    for (const [x, y, z] of [...r.via, r.end]) for (;;) { const d = [x + 0.5 - l.x, y - l.y, z + 0.5 - l.z], n = Math.hypot(...d); l = n <= 5 ? { x: x + 0.5, y, z: z + 0.5 } : { x: l.x + (d[0] / n) * 5, y: l.y + (d[1] / n) * 5, z: l.z + (d[2] / n) * 5 }; player.teleport(l); await wait(2); if (n <= 5) break; } await wait(20); log(`${r.id} done`); }
  await to(player, RACES[0].start); player.isSneaking = true; await wait(4); player.isSneaking = false; await wait(70); player.teleport({ x: player.location.x + 60, y: 90, z: player.location.z }); await wait(10); log("teleported out of a race");
  player.setGameMode("Creative"); await to(player, RACES[0].start); player.isSneaking = true; await wait(4); player.isSneaking = false; await wait(70); player.fly(); await wait(10); log(`flew in a race: ${player.isFlying}`); check("races ran", true);
};
