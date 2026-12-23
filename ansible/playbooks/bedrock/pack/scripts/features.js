import { world, system, ItemStack, GameMode, TextPrimitive, BlockPermutation, BlockVolume } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { ORIGIN as O, SIZE, ARENA, PARKOUR, LAUNCHER } from "./data.js";
import { loadLauncher } from "./builder.js";
import { SUMMIT, REGION, ANIMALS } from "./fuji.js";
import { fujiDone } from "./fujibuild.js";
import { CLAW, VIEW, LOOK } from "./crab.js";
import { crabDone } from "./crabbuild.js";
import { ARCHES } from "./arches.js";
import { SPOTS } from "./spots.js";
import { inRanch } from "./ranch.js";
import { ranchBuilt } from "./ranchlife.js";
import { startTravel, travelMenu } from "./travel.js";

const dim = () => world.getDimension("overworld");
// Design coordinates face west; the placed site is turned to face south.
const at = (x, y, z) => ({ x: O.x + z + 0.5, y: O.y + y, z: O.z + SIZE - 1 - x + 0.5 });
const PLACES = {
  "Village square": at(24, 0, 80), "Castle courtyard": at(81, 6, 80), "Throne room": at(106, 6, 80), "Keep gallery": at(124, 65, 80),
  Coaster: at(50, 1, 137), Arena: at(51, 0, 26), Parkour: at(34, 0, 142), "Secret vault niche": at(68, 0, 102), Plots: at(96, 0, 23),
};
const TRAILHEAD = "Mount Fuji trail", TOP = "Mount Fuji summit", HIKED = "pimp:fuji", CRAB = "Crab claw";
PLACES[TRAILHEAD] = { x: -152.5, y: 68, z: -173.5 }; PLACES[TOP] = { x: SUMMIT.x + 0.5, y: SUMMIT.y + 0.5, z: SUMMIT.z + 0.5 }; PLACES[CRAB] = VIEW;
const FACING = { [CRAB]: LOOK };
for (const { name, at, look } of Object.values(SPOTS)) { PLACES[name] = at; FACING[name] = look; }
const PLOTS = [72, 96, 120];
const inSite = (p) => p.x >= O.x && p.x < O.x + SIZE && p.z >= O.z && p.z < O.z + SIZE && p.y > O.y - 50;
const onFuji = (p) => p.x >= REGION.x && p.x < REGION.x + REGION.w && p.z >= REGION.z && p.z < REGION.z + REGION.d && p.y > 50;
const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) <= r && Math.abs(p.y - q.y) < 3;
const go = (p, name) => { p.teleport(PLACES[name], { dimension: dim(), ...(FACING[name] && { facingLocation: FACING[name] }) }); p.playSound("mob.endermen.portal"); };
const safely = (f) => () => { try { f(); } catch (e) { console.warn(`[pimp] ${e}`); } };
let done = () => false;

/* Menu */
const STAR = "minecraft:nether_star", STAR_NAME = "§bWorld Menu";
function giveStar(p) {
  const inv = p.getComponent("minecraft:inventory")?.container;
  if (!inv) return;
  for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.typeId === STAR) return;
  const s = new ItemStack(STAR, 1); s.nameTag = STAR_NAME; s.keepOnDeath = true; inv.addItem(s);
}
async function choose(p, title, entries) {
  const f = new ActionFormData().title(title);
  for (const [text] of entries) f.button(text);
  const { selection } = await f.show(p);
  if (selection !== undefined && p.isValid) await entries[selection][1]();
}
const menu = (p) => choose(p, "World Menu", [
  ["§9Visit another world", () => travelMenu(p)], ["§3Teleport", () => teleportMenu(p)],
  ["§4Fight in the arena", () => startArena(p)], ["§5Launch fireworks", () => fireworks()], ["§2Claim a plot", () => claim(p)],
]);
function teleportMenu(p) {
  const names = Object.keys(PLACES).filter((n) => (n !== TRAILHEAD || fujiDone()) && (n !== TOP || (fujiDone() && p.getDynamicProperty(HIKED))) && (n !== CRAB || crabDone()));
  return choose(p, "Teleport", [...names.map((n) => [n, () => go(p, n)]), ["Back to world spawn", () => goToSpawn(p)]]);
}
function goToSpawn(p) {
  const q = p.getSpawnPoint(), w = world.getDefaultSpawnLocation(), y = w.y > 319 ? dim().getTopmostBlock({ x: w.x, z: w.z })?.y : w.y;
  if (q) p.teleport(q, { dimension: q.dimension }); else if (y !== undefined) p.teleport({ x: w.x, y: y + 1, z: w.z }, { dimension: dim() }); else p.sendMessage("Sleep in a bed first to set your way home.");
}
function claim(p) {
  const mine = PLOTS.findIndex((_, i) => world.getDynamicProperty(`pimp:plot${i}`) === p.name);
  const free = PLOTS.findIndex((_, i) => !world.getDynamicProperty(`pimp:plot${i}`));
  const i = mine >= 0 ? mine : free;
  if (i < 0) return p.sendMessage("Every plot is taken.");
  world.setDynamicProperty(`pimp:plot${i}`, p.name);
  labels(); p.teleport(at(PLOTS[i] + 8, 0, 23), { dimension: dim() });
}

/* Floating text */
let shown = [];
function labels() {
  const m = world.primitiveShapesManager;
  shown.forEach((t) => m.removeText(t)); shown = [];
  const add = (p, text, scale = 1) => { const t = new TextPrimitive(p, text); t.scale = scale; m.addText(t, dim()); shown.push(t); };
  PLOTS.forEach((x, i) => add(at(x + 8.5, 4, 21), world.getDynamicProperty(`pimp:plot${i}`) ? `§l§e${world.getDynamicProperty(`pimp:plot${i}`)}` : "§lFree plot", 2));
  add(at(56, 11, 80), "§l§bSchloss Himmelblau", 3); add(at(52, 5, 134), "§lCastle Coaster\n§rPlace a minecart and hop in", 1.5);
  add(at(50, 7, 26), "§l§cArena\n§rStart it from the World Menu", 1.5); add(at(33, 3, 142), "§lParkour\n§rStep on the plate to start", 1.5);
  if (fujiDone()) { add({ x: -152.5, y: 72, z: -174 }, "§l§fMount Fuji trail\n§rFollow the lanterns to the summit", 1.5); add({ x: SUMMIT.x + 0.5, y: SUMMIT.y + 6, z: SUMMIT.z + 0.5 }, "§l§fMount Fuji", 2); }
  if (crabDone()) add({ x: CLAW.x + 25, y: CLAW.y + 2, z: CLAW.z + 6 }, "§l§6Giant Crab Claw\n§rMonbetsu, Hokkaido, 1983\nThere is a small door in the rear", 1.5);
}

/* Arena: players borrow survival mode and are pulled out before they can die */
const TAG = "pimp_arena", SWORD = "§cArena Sword", FIGHT = "pimp:mode";
const WAVES = [["husk", 5], ["spider", 6], ["bogged", 6], ["vindicator", 5], ["ravager", 1]];
let arena = null;
const mid = () => at(ARENA.x, 0, ARENA.z);
const fighters = () => world.getAllPlayers().filter((p) => p.getDynamicProperty(FIGHT));
const mobs = () => dim().getEntities({ tags: [TAG] });
function leave(p, msg) {
  const mode = p.getDynamicProperty(FIGHT);
  if (!mode) return;
  p.setGameMode(mode); p.setDynamicProperty(FIGHT, undefined);
  p.getComponent("minecraft:health")?.resetToMaxValue(); p.extinguishFire(); p.removeEffect("resistance");
  const inv = p.getComponent("minecraft:inventory").container;
  for (let i = 0; i < inv.size; i++) if (inv.getItem(i)?.nameTag === SWORD) inv.setItem(i, undefined);
  go(p, "Arena"); if (msg) p.onScreenDisplay.setTitle(msg);
}
function endArena(msg) {
  mobs().forEach((m) => m.remove()); fighters().forEach((p) => leave(p, msg)); arena = null;
}
function startArena(p) {
  if (!done()) return p.sendMessage("The arena is not built yet.");
  if (arena && arena.wave >= 0) return p.sendMessage("A fight is already running.");
  if (p.getDynamicProperty(FIGHT)) return;
  p.setDynamicProperty(FIGHT, p.getGameMode()); p.teleport(mid(), { dimension: dim() }); p.setGameMode(GameMode.Survival);
  p.addEffect("resistance", 20 * 900, { amplifier: 1, showParticles: false });
  const s = new ItemStack("minecraft:diamond_sword", 1); s.nameTag = SWORD; p.getComponent("minecraft:inventory").container.addItem(s);
  arena ??= { wave: -1, at: system.currentTick + 200 };
  world.sendMessage("§c[Arena]§r A fight starts in 10 seconds. Join from the World Menu.");
}
function tickArena() {
  for (const p of fighters()) {
    const h = p.getComponent("minecraft:health")?.currentValue ?? 20, l = p.location;
    if (h <= 7) leave(p, "§cKnocked out"); else if (!arena || p.dimension.id !== "minecraft:overworld" || Math.hypot(l.x - mid().x, l.z - mid().z) > 22) leave(p, "§7You left the arena");
  }
  if (!arena) return;
  if (!fighters().length) return endArena();
  if (arena.at) {
    if (system.currentTick < arena.at) return;
    arena.at = 0; arena.wave++;
    const [type, n] = WAVES[arena.wave], count = type === "ravager" ? 1 : n + 2 * (fighters().length - 1);
    for (let i = 0; i < count; i++) { const a = (i / count) * 2 * Math.PI; dim().spawnEntity(`minecraft:${type}`, at(ARENA.x + Math.round(Math.cos(a) * 9), 0, ARENA.z + Math.round(Math.sin(a) * 9))).addTag(TAG); }
    fighters().forEach((p) => { p.onScreenDisplay.setTitle(`§cWave ${arena.wave + 1}`); p.playSound("raid.horn"); });
  } else if (!mobs().length) {
    if (arena.wave + 1 >= WAVES.length) { endArena("§6Champion!"); fireworks(); } else arena.at = system.currentTick + 80;
  }
}

/* Parkour */
const runs = new Map(), START = () => at(PARKOUR.x + 9, 0, PARKOUR.z - 4), FINISH = () => at(PARKOUR.x + 2, PARKOUR.steps + 1, PARKOUR.z);
function tickParkour(p) {
  const l = p.location, t0 = runs.get(p.id);
  if (near(l, START(), 0.9)) { runs.set(p.id, system.currentTick); return; }
  if (t0 === undefined) return;
  const t = (system.currentTick - t0) / 20;
  if (p.isFlying || Math.hypot(l.x - START().x, l.z - START().z) > 30) { runs.delete(p.id); return p.onScreenDisplay.setActionBar("Parkour run cancelled"); }
  p.onScreenDisplay.setActionBar(`§a${t.toFixed(1)}s`);
  if (near(l, FINISH(), 1.2)) {
    runs.delete(p.id);
    const best = p.getDynamicProperty("pimp:best");
    if (best === undefined || t < best) p.setDynamicProperty("pimp:best", t);
    world.sendMessage(`§a[Parkour]§r ${p.name} finished in ${t.toFixed(1)}s${best === undefined || t < best ? " §6(personal best)" : ""}`);
    p.playSound("random.levelup");
  }
}

/* Fireworks: pulses real redstone under the launcher button */
let show = 0;
function fireworks() {
  if (!done() || show) return;
  const q = at(LAUNCHER.x + 2, 1, LAUNCHER.z + 2), p = { x: Math.floor(q.x), y: q.y, z: Math.floor(q.z) };
  if (!dim().isChunkLoaded(p)) return;
  loadLauncher(); show = 60;
  const id = system.runInterval(() => {
    try { dim().setBlockPermutation(p, BlockPermutation.resolve(show % 2 ? "minecraft:stone_bricks" : "minecraft:redstone_block")); } catch { show = 1; }
    if (--show <= 0) { system.clearRun(id); show = 0; try { dim().setBlockPermutation(p, BlockPermutation.resolve("minecraft:stone_bricks")); } catch {} }
  }, 8);
}

/* Mount Fuji: summit unlock and animals. Herds are topped up when somebody is near. */
const herds = ANIMALS.map(() => ({ since: 0, next: 0 }));
function tickFuji() {
  const here = world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && onFuji(p.location));
  for (const p of here) if (!p.getDynamicProperty(HIKED) && Math.hypot(p.location.x - SUMMIT.x, p.location.z - SUMMIT.z) < 10 && Math.abs(p.location.y - SUMMIT.y) < 5) {
    p.setDynamicProperty(HIKED, true); p.onScreenDisplay.setTitle("§fMount Fuji", { subtitle: "§eSummit reached", fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20 });
    p.playSound("random.levelup"); world.sendMessage(`§f[Fuji]§r ${p.name} reached the summit. The summit teleport is now in their World Menu.`);
  }
  const now = system.currentTick;
  if (!here.length || dim().getEntities({ tags: ["fuji"] }).length > 130) return;
  ANIMALS.forEach(([type, x, y, z, n], i) => {
    const h = herds[i], pos = { x: x + 0.5, y, z: z + 0.5 };
    if (!here.some((p) => Math.hypot(p.location.x - x, p.location.z - z) < 90) || !dim().isChunkLoaded(pos)) { h.since = 0; return; }
    h.since ||= now;
    if (now - h.since < 200 || now < h.next) return;
    h.next = now + 12000;
    const have = dim().getEntities({ tags: [`fuji_${i}`], location: pos, maxDistance: 80 }).length;
    for (let k = have; k < n; k++) { const e = dim().spawnEntity(`minecraft:${type}`, { ...pos, x: pos.x + (type === "cat" ? 0 : (k % 3) - 1) }); e.addTag("fuji"); e.addTag(`fuji_${i}`); }
  });
}

const CLEARED = "pimp:arches";
function clearArches() {
  if (!done() || world.getDynamicProperty(CLEARED) || !ARCHES.every(({ from, to }) => [from, to].every((c) => dim().isChunkLoaded(at(...c))))) return;
  for (const { from, to, was, now } of ARCHES) dim().fillBlocks(new BlockVolume(at(...from), at(...to)), `minecraft:${now}`, { blockFilter: { includeTypes: was.map((b) => `minecraft:${b}`) } });
  world.setDynamicProperty(CLEARED, true); console.warn("[pimp] arches cleared");
}

export function startFeatures(isDone) {
  done = isDone; startTravel();
  let labelled = false, lastTime = world.getTimeOfDay();
  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => { if (done() && itemStack.typeId === STAR) menu(source).catch((e) => console.warn(`[pimp] ${e}`)); });
  world.afterEvents.playerSpawn.subscribe(({ player }) => system.runTimeout(safely(() => { if (player.isValid) { leave(player); if (done()) giveStar(player); } }), 20));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => runs.delete(playerId));
  world.afterEvents.entitySpawn.subscribe(({ entity }) => system.runTimeout(safely(() => {
    if (done() && entity.isValid && entity.dimension.id === "minecraft:overworld" && (inSite(entity.location) || (fujiDone() && onFuji(entity.location)) || (inRanch(entity.location) && ranchBuilt())) && !entity.hasTag(TAG) && !entity.nameTag && entity.matches({ families: ["monster"] })) entity.remove();
  }), 2));
  system.runInterval(safely(clearArches), 100);
  let signed = "";
  system.runInterval(safely(() => { const built = `${fujiDone()},${crabDone()}`; if (built !== signed) { signed = built; labels(); } if (fujiDone()) tickFuji(); }), 40);
  system.runInterval(safely(() => {
    if (!done()) return;
    if (!labelled) { labelled = true; labels(); world.getAllPlayers().forEach(giveStar); mobs().forEach((m) => m.remove()); }
    const here = world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && inSite(p.location));
    for (const p of here) {
      tickParkour(p);
    }
    tickArena();
    const t = world.getTimeOfDay();
    if (here.length && lastTime < 13500 && t >= 13500) fireworks();
    lastTime = t;
    if (here.length && system.currentTick % 8 === 0) {
      const a = system.currentTick / 20;
      for (const [cx, cy, cz, r] of [[88, 12, 80, 2], [38, 27, 80, 1.5], [133, 118, 80, 3]]) for (let k = 0; k < 3; k++)
        dim().spawnParticle("minecraft:endrod", at(cx + Math.cos(a + k * 2.1) * r, cy, cz + Math.sin(a + k * 2.1) * r));
    }
  }), 4);
}
