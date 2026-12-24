import { world, system, ItemStack, BlockPermutation, TextPrimitive } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { GOALS, TRAILS, fresh, earned } from "./passport.js";
import { RACES, COUNT, Run, inCircle, enter, top, secs } from "./races.js";
import { HUNTS, CHESTS, open, wanted, warmth } from "./hunts.js";

// The World Menu's adventures: landmark passport, races and treasure hunts. What a player did is kept on the player, best times in
// the world. The rules are in passport.js, races.js and hunts.js.
const MINE = "pimp:adventures", BOARD = (id) => `pimp:race_${id}`, NEAR = 40;
const dim = () => world.getDimension("overworld"), here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld");
const read = (p) => ({ stamps: [], trails: [], trail: "", hunts: {}, won: [], ...JSON.parse(p.getDynamicProperty(MINE) ?? "{}") }), write = (p, m) => { p.setDynamicProperty(MINE, JSON.stringify(m)); cache.set(p.id, m); };
const cache = new Map(), mine = (p) => cache.get(p.id) ?? cache.set(p.id, read(p)).get(p.id); // read once: looked at many times a second
const safe = (f) => { try { return f(); } catch (e) { console.warn(`[pimp] adventures: ${e}`); } }, far = (l, [x, y, z]) => Math.hypot(l.x - x - 0.5, l.y - y, l.z - z - 0.5);
const note = (t) => console.warn(`[pimp] adventures: ${t}`);
const cheer = (p, title, subtitle, sound = "random.levelup") => { p.onScreenDisplay.setTitle(title, { subtitle, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 15 }); p.playSound(sound); };
const puff = (id, at) => { try { dim().spawnParticle(id, at); } catch {} }; // the land there may still be loading
const sparkle = (l, id = "minecraft:totem_particle", n = 12) => { for (let i = 0; i < n; i++) puff(id, { x: l.x + Math.random() * 2 - 1, y: l.y + Math.random() * 2, z: l.z + Math.random() * 2 - 1 }); };

/* ---- Passport ---- */
function stamp(p) {
  const m = mine(p), got = fresh(p.location, m.stamps); if (!got.length) return; const next = { ...m, stamps: [...m.stamps, ...got] }, won = earned(next.stamps, m.trails); next.trails = [...m.trails, ...won]; if (won.length) next.trail = won.at(-1); write(p, next);
  note(`${p.name} stamp ${got.join()}, ${next.stamps.length} in all${won.length ? `, won ${won.join()}` : ""}`); const name = GOALS.find((g) => g.id === got[0]).name; cheer(p, `§6${name}`, `§eNew stamp! ${next.stamps.length} of ${GOALS.length}`); sparkle(p.location);
  for (const t of TRAILS.filter((q) => won.includes(q.id))) { p.sendMessage(`§6[Passport]§r You are now a §6${t.rank}§r! You won the ${t.name}: it follows you when you walk.`); world.sendMessage(`§6[Passport]§r ${p.name} has ${next.stamps.length} stamps and is now a §6${t.rank}§r!`); }
}
const was = new Map(); // where each player was, so that the trail shows only behind somebody who moves
function trail(p) { const id = mine(p).trail, t = TRAILS.find((q) => q.id === id), l = p.location, o = was.get(p.id); was.set(p.id, l); if (t && o && Math.hypot(l.x - o.x, l.z - o.z) > 0.4) puff(t.particle, { x: o.x, y: o.y + 0.3, z: o.z }); }

/* ---- Races ---- */
const runs = new Map(), hinted = new Map(), board = (r) => JSON.parse(world.getDynamicProperty(BOARD(r.id)) ?? "[]"), bar = (p, t) => p.onScreenDisplay.setActionBar(t); let boards = new Map();
function show(r) { const m = world.primitiveShapesManager, old = boards.get(r.id); if (old) m.removeText(old); const [x, y, z] = r.start, t = new TextPrimitive({ x: x + 0.5, y: y + 3.4, z: z + 0.5 }, `§l§a${r.name}§r\n${r.goal}\n${top(board(r))}\n§eStand here and sneak to start`); t.scale = 1.2; m.addText(t, dim()); boards.set(r.id, t); }
function race(p, now) {
  const run = runs.get(p.id);
  if (!run) { const r = RACES.find((q) => inCircle(q, p.location)); if (!r) return; if (p.isSneaking && !p.isFlying) { runs.set(p.id, new Run(r, now)); return; } if (now - (hinted.get(p.id) ?? -99) >= 40) { hinted.set(p.id, now); bar(p, `§a${r.name}: sneak to start`); } return; }
  const what = run.update(p.location, now, { flying: p.isFlying || p.isGliding, riding: !!p.getComponent("riding") }), t = run.elapsed(now);
  if (what === "count") { const left = Math.ceil((COUNT - t) / 20); if (run.said !== left) { run.said = left; p.onScreenDisplay.setTitle(`§e${left}`, { fadeInDuration: 0, stayDuration: 15, fadeOutDuration: 3 }); p.playSound("note.pling"); } }
  else if (what === "go") { p.onScreenDisplay.setTitle("§aGo!", { subtitle: run.race.goal, fadeInDuration: 0, stayDuration: 30, fadeOutDuration: 5 }); p.playSound("random.orb"); }
  else if (what === "point") { p.playSound("random.orb"); run.note = now + 30; }
  else if (what?.off) { runs.delete(p.id); note(`${p.name} race ${run.race.id}: ${what.off}`); bar(p, `§c${what.off}`); p.playSound("note.bass"); }
  else if (what) { runs.delete(p.id); finish(p, run.race, what.ticks); }
  if (run.going && runs.has(p.id) && t > 30) bar(p, now < (run.note ?? 0) ? `§b${secs(t)}  Checkpoint ${run.next} of ${run.race.via.length}` : `§a${secs(t)}`);
}
function finish(p, r, ticks) {
  const { record, first, board: b } = enter(board(r), { id: p.id, name: p.name, ticks }); world.setDynamicProperty(BOARD(r.id), JSON.stringify(b)); show(r); sparkle(p.location);
  note(`${p.name} race ${r.id}: ${secs(ticks)}, ${b.length} on the board`); cheer(p, `§a${secs(ticks)}`, first ? "§6The fastest of all!" : record ? "§eYour best time!" : `Your best is ${secs(b.find((q) => q.id === p.id).ticks)}`); world.sendMessage(`§a[Race]§r ${p.name}: ${r.name} in ${secs(ticks)}${first ? " §6(fastest of all!)" : record ? " §e(own best)" : ""}`);
}

/* ---- Treasure hunts ---- */
// The chests look like any other but only open for the hunt, so nothing can be put in or lost. One that is gone comes back
const chest = { at: (k) => { const [x, y, z] = k.split(",").map(Number); return { x, y, z }; }, is: (b) => b?.typeId === "minecraft:chest", room: (b) => b?.isAir || /snow_layer|grass$|leaf_litter/.test(b?.typeId) }; // it snows, and grass grows
function tend(players) {
  for (const k of CHESTS.keys()) { const q = chest.at(k); if (!players.some((p) => far(p.location, [q.x, q.y, q.z]) < NEAR) || !dim().isChunkLoaded(q)) continue; const b = dim().getBlock(q); if (chest.room(b) && b.below()?.isAir === false && !b.below().isLiquid) b.setPermutation(BlockPermutation.resolve("minecraft:chest")); }
  for (const p of players) for (const s of wanted(mine(p).hunts)) if (far(p.location, s.at) < 14) sparkle({ x: s.at[0] + 0.5, y: s.at[1] + 0.5, z: s.at[2] + 0.5 }, "minecraft:endrod", 4);
}
const tell = (p, text) => p.sendMessage(`§d[Treasure hunt]§r ${text}`);
function prize(p, h) {
  const i = new ItemStack(`minecraft:${h.prize.item}`, 1); i.nameTag = h.prize.name; i.setLore(h.prize.lore.map((l) => `§7${l}`)); i.keepOnDeath = true;
  const rest = p.getComponent("minecraft:inventory")?.container?.addItem(i); if (rest) dim().spawnItem(rest, p.location);
}
const riddle = (h, i) => `Chest ${i + 1} of ${h.steps.length}:\n§o${h.steps[i].riddle}§r`;
const touched = new Map(); // one tap or a held-down hit comes in several times
function touch(p, key) { const now = system.currentTick; if (!p.isValid) return; if (now - (touched.get(p.id) ?? -99) < 10) { touched.set(p.id, now); return; } touched.set(p.id, now); knock(p, key); }
function knock(p, key) {
  const m = mine(p), tag = CHESTS.get(key)?.hunt.id; if (tag && m.hunts[tag] === undefined && p.hasTag(`hunt_${tag}`)) m.hunts[tag] = 0; // the test world's player cannot use the menu
  const r = open(key, m.hunts); if (!r) return; note(`${p.name} hunt ${r.hunt.id} chest ${(r.step ?? 0) + 1}: ${r.say}`);
  if (r.say === "new") return tell(p, `This chest is part of "${r.hunt.name}". Start it in the World Menu under Adventures.`);
  if (r.say === "again") return tell(p, "You found this one already. Look at your riddle in the World Menu."); if (r.say === "early") return tell(p, "Not yet! Another chest comes first. Your riddle is in the World Menu.");
  write(p, { ...m, hunts: r.mine, won: r.say === "won" ? [...new Set([...m.won, r.hunt.id])] : m.won }); sparkle(chest.at(key)); p.playSound("random.chestopen");
  if (r.say === "next") { cheer(p, "§dYou found it!", `Chest ${r.step + 1} of ${r.hunt.steps.length}`); return tell(p, riddle(r.hunt, r.step + 1)); }
  cheer(p, "§6Treasure!", r.hunt.prize.name); prize(p, r.hunt); world.sendMessage(`§d[Treasure hunt]§r ${p.name} found the §6${r.hunt.name}§r!`);
}

/* ---- Menus ---- */
async function pick(p, title, body, entries) { const f = new ActionFormData().title(title); if (body) f.body(body); for (const [text] of entries) f.button(text); const { selection } = await f.show(p); if (selection !== undefined && p.isValid) await entries[selection][1](); }
const back = (f) => ["Back", f];
export function adventureMenu(p) {
  const m = mine(p), won = m.won.length;
  return pick(p, "Adventures", "", [[`§6Landmark passport\n§r${m.stamps.length} of ${GOALS.length} stamps`, () => passportMenu(p)], [`§2Races\n§r${RACES.length} races with best times`, () => raceMenu(p)], [`§5Treasure hunts\n§r${won} of ${HUNTS.length} found`, () => huntMenu(p)], ...(m.trails.length ? [["§9My trail", () => trailMenu(p)]] : [])]);
}
function passportMenu(p) {
  const m = mine(p), next = TRAILS.find((t) => !m.trails.includes(t.id)), left = GOALS.filter((g) => !m.stamps.includes(g.id)), done = GOALS.filter((g) => m.stamps.includes(g.id));
  return pick(p, "Landmark passport", `You have ${done.length} of ${GOALS.length} stamps.${next ? ` With ${next.need} you are a §6${next.rank}§r and win the ${next.name}.` : " You are a §6World Traveller§r!"}\nPick a landmark to see where its stamp is.`,
    [...left.map((g) => [g.name, () => pick(p, g.name, g.hint, [back(() => passportMenu(p))])]), ...done.map((g) => [`§2${g.name}: got it!`, () => passportMenu(p)]), back(() => adventureMenu(p))]);
}
const trailMenu = (p) => pick(p, "My trail", "What follows you when you walk?", [...TRAILS.filter((t) => mine(p).trails.includes(t.id)).map((t) => [t.name, () => write(p, { ...mine(p), trail: t.id })]), ["Nothing", () => write(p, { ...mine(p), trail: "" })], back(() => adventureMenu(p))]);
function raceMenu(p) {
  return pick(p, "Races", "Go to the start, stand in the circle and sneak.\nNo flying! Pick a race to see the best times.", [...(runs.has(p.id) ? [["§4Stop my race", () => { runs.delete(p.id); }]] : []), ...RACES.map((r) => [r.name, () => {
    const b = board(r), own = b.find((q) => q.id === p.id); return pick(p, r.name, `${r.goal}.\n\n${top(b, 10)}${own ? `\n\nYour best: ${secs(own.ticks)}` : ""}`, [["Take me to the start", () => { const [x, y, z] = r.start; p.teleport({ x: x + 0.5, y, z: z + 0.5 }, { dimension: dim() }); p.playSound("mob.endermen.portal"); }], back(() => raceMenu(p))]); }]), back(() => adventureMenu(p))]);
}
function huntMenu(p) {
  const m = mine(p).hunts, { won } = mine(p); return pick(p, "Treasure hunts", "Each hunt has five riddles. Each riddle leads to a chest. A treasure waits in the last one!", [...HUNTS.map((h) => { const n = m[h.id]; return [`${h.name}\n§r${n === undefined ? "New" : n === h.steps.length ? "§2Found!" : `Chest ${n + 1} of ${h.steps.length}${won.includes(h.id) ? ", found before" : ""}`}`, () => oneHunt(p, h)]; }), back(() => adventureMenu(p))]);
}
function oneHunt(p, h) {
  const m = mine(p), n = m.hunts[h.id]; if (n === undefined) { write(p, { ...m, hunts: { ...m.hunts, [h.id]: 0 } }); return oneHunt(p, h); }
  const begin = () => { write(p, { ...mine(p), hunts: { ...mine(p).hunts, [h.id]: 0 } }); return oneHunt(p, h); };
  if (n === h.steps.length) return pick(p, h.name, "You found all five chests!", [["Give me my treasure again", () => prize(p, h)], ["Play it again", begin], back(() => huntMenu(p))]);
  return pick(p, h.name, `${riddle(h, n)}\n\n${p.dimension.id === "minecraft:overworld" ? warmth(far(p.location, h.steps[n].at)) : ""}`, [["Help me", () => pick(p, h.name, h.steps[n].hint, [back(() => oneHunt(p, h))])], ...(m.won.includes(h.id) ? [["Give me my treasure again", () => prize(p, h)]] : []), back(() => huntMenu(p))]);
}

export function startAdventures() {
  // Before the game acts: a hunt's chest neither opens nor breaks
  world.beforeEvents.playerInteractWithBlock.subscribe((e) => { const k = CHESTS.size && `${e.block.x},${e.block.y},${e.block.z}`; if (e.player.dimension.id !== "minecraft:overworld" || !CHESTS.has(k)) return; if (chest.is(e.block)) e.cancel = true; if (e.isFirstEvent !== false) system.run(() => safe(() => touch(e.player, k))); });
  // A hit counts as a tap: in creative mode small children mix them up. It cannot break the chest
  world.beforeEvents.playerBreakBlock.subscribe((e) => { const k = `${e.block.x},${e.block.y},${e.block.z}`; if (e.dimension.id === "minecraft:overworld" && chest.is(e.block) && CHESTS.has(k)) { e.cancel = true; system.run(() => safe(() => touch(e.player, k))); } });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => { for (const m of [cache, was, runs, hinted, touched]) m.delete(playerId); });
  system.runTimeout(() => RACES.forEach((r) => safe(() => show(r))), 60);
  let turn = 0; // counted here: the clock may be odd at every run, and then never divides by 10
  system.runInterval(() => { const now = system.currentTick, players = here(); // each on its own: a fault for one player must not stop the others
    for (const id of runs.keys()) if (!players.some((p) => p.id === id)) runs.delete(id);
    for (const p of players) { safe(() => race(p, now)); if (turn % 5 === 0) safe(() => stamp(p)); if (turn % 2 === 0) safe(() => trail(p)); }
    if (turn++ % 20 === 0) safe(() => tend(players)); }, 2);
}
