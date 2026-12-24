// Landmarks are protected from members, not from operators, and only there: lab.mjs act acts/protect.mjs -984.5 70 -3.5  (Pisa's lawn).
// Only the console can make somebody an operator: when it says "waiting for", run lab.mjs console op Tester or deop Tester
import { BlockPermutation, ItemStack, PlayerPermissionLevel } from "@minecraft/server";
import { spawnSimulatedPlayer } from "@minecraft/server-gametest";
export default async ({ player, dim, wait, check, log }) => {
  const l = player.location, X = Math.floor(l.x), Z = Math.floor(l.z), Y = 70, id = (x, y, z) => dim.getBlock({ x, y, z }).typeId.slice(10), level = () => player.playerPermissionLevel, as = async (want) => { if (level() !== PlayerPermissionLevel[want]) console.warn(`[lab] waiting for ${want}`); for (let k = 0; k < 60 && level() !== PlayerPermissionLevel[want]; k++) await wait(10); if (level() !== PlayerPermissionLevel[want]) throw new Error(`still ${level()}, not ${want}`); };
  const hold = (item) => { const s = new ItemStack(`minecraft:${item}`, 1); player.setItem(s, player.selectedSlotIndex, true); return s; }, at = (x, y, z) => ({ x, y, z });
  player.setGameMode("Creative"); log(`joined with level ${level()}`); await as("Member");
  // Two steps from where they stand
  const g = at(X + 2, Y - 1, Z), was = id(g.x, g.y, g.z); player.breakBlock(g); await wait(20); player.stopBreakingBlock(); check("a member cannot break the lawn", id(g.x, g.y, g.z) === was, `${was} -> ${id(g.x, g.y, g.z)}`);
  const put = async (item, q = g) => { dim.getBlock(at(q.x, q.y + 1, q.z)).setType("minecraft:air"); await wait(2); player.useItemOnBlock(hold(item), q, "Up"); await wait(8); return id(q.x, q.y + 1, q.z); };
  for (const i of ["stone", "torch", "water_bucket", "oak_sign", "tnt"]) check(`a member cannot place ${i}`, (await put(i)) !== i, id(g.x, Y, g.z));
  player.useItemOnBlock(hold("wooden_hoe"), g, "Up"); await wait(8); check("a hoe does nothing", id(g.x, g.y, g.z) === was, id(g.x, g.y, g.z));
  // Things to use still work: put there by the script, as scripts must work too
  const use = at(X, Y, Z + 2); dim.getBlock(use).setType("minecraft:lever"); await wait(4); check("scripts can still place", id(use.x, use.y, use.z) === "lever"); player.setItem(new ItemStack("minecraft:stone"), 0, true); player.interactWithBlock(use); await wait(8); check("a lever works, also with a block in hand", dim.getBlock(use).permutation.getState("open_bit") === true);
  for (const b of ["wooden_button", "trapdoor", "fence_gate"]) { dim.getBlock(use).setPermutation(BlockPermutation.resolve(`minecraft:${b}`, b === "wooden_button" ? { facing_direction: 1 } : {})); await wait(3); const before = JSON.stringify(dim.getBlock(use).permutation.getAllStates()); player.interactWithBlock(use); await wait(6); check(`${b} works`, JSON.stringify(dim.getBlock(use).permutation.getAllStates()) !== before); }
  dim.getBlock(use).setType("minecraft:air");
  dim.runCommand(`fill ${X - 2} ${Y} ${Z} ${X - 2} ${Y} ${Z} gold_block`); await wait(4); check("commands can still place", id(X - 2, Y, Z) === "gold_block"); dim.getBlock(at(X - 2, Y, Z)).setType("minecraft:air");
  dim.createExplosion(at(X + 0.5, Y + 0.5, Z - 6), 4, { breaksBlocks: true }); await wait(20); let holes = 0; for (let x = X - 4; x <= X + 4; x++) for (let z = Z - 10; z <= Z - 2; z++) if (id(x, Y - 1, z) === "air") holes++; check("an explosion makes no hole", holes === 0, holes);
  await as("Operator"); check("an operator can place", (await put("stone")) === "stone", id(g.x, Y, g.z)); player.breakBlock(at(g.x, Y, g.z)); await wait(20); player.stopBreakingBlock(); check("an operator can break", id(g.x, Y, g.z) === "air", id(g.x, Y, g.z));
  // Protection of this one landmark off, and on again
  await as("Member"); dim.runCommand("scriptevent pimp:protect pisa"); await wait(10); check("switched off, a member can place", (await put("stone")) === "stone", id(g.x, Y, g.z)); dim.getBlock(at(g.x, Y, g.z)).setType("minecraft:air");
  dim.runCommand("scriptevent pimp:protect pisa"); await wait(10); check("switched on again, not any more", (await put("stone")) !== "stone", id(g.x, Y, g.z));
  // Outside, by the shore south of the site, a member builds as always
  await as("Member"); player.teleport(at(X, 120, 40)); await wait(80); let y = 119; while (y > 50 && /air|snow_layer|grass$|flower/.test(id(X + 2, y, 40))) y--; player.teleport(at(X + 0.5, y + 1, 40.5)); await wait(20); const o = at(X + 2, y, 40), ground = id(o.x, o.y, o.z);
  check("outside a member can place", (await put("stone", o)) === "stone", `${ground} ${id(o.x, y + 1, o.z)}`); player.breakBlock(at(o.x, y + 1, o.z)); await wait(20); player.stopBreakingBlock(); check("and break", id(o.x, y + 1, o.z) === "air", id(o.x, y + 1, o.z));
};
