import { world, system, ItemStack, MolangVariableMap } from "@minecraft/server";
import { CENTRE, GROUND, CAROLS, PAUSE, PEOPLE, PRESENTS, dayOf, inVillage, showTime } from "./northpole.js";

// Life in the snow village: Santa with a present a day for everybody, elves, snowfall, twinkling lights, carols and a show each night
const PERSON = "pimp:person", POST = "person:", GIVEN = "pimp:present", SHOW = "pimp:northshow", TIP = GROUND + 51;
const dim = () => world.getDimension("overworld"), here = (more = 0) => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && inVillage(p.location, more)), pick = (a) => a[Math.floor(Math.random() * a.length)];
const COLORS = [[1, 0.25, 0.2], [0.3, 1, 0.4], [1, 0.85, 0.3], [0.4, 0.7, 1], [1, 0.5, 0.9], [1, 1, 1]], tint = ([red, green, blue]) => { const m = new MolangVariableMap(); m.setColorRGB("variable.color", { red, green, blue }); return m; };
const built = () => { const q = { x: CENTRE.x, y: TIP, z: CENTRE.z }; return dim().isChunkLoaded(q) && /glowstone|gold_block/.test(dim().getBlock(q)?.typeId ?? ""); };
let up = false; const song = new Map(), greeted = new Map(), who = new Map();

// Everybody at their place, and nobody twice
function muster(players) {
  up = players.length > 0 && built(); if (!up) return; who.clear();
  const all = dim().getEntities({ type: PERSON, tags: ["pimp:northpole"] });
  for (const q of PEOPLE) {
    const [first, ...more] = all.filter((e) => e.hasTag(POST + q.id)); for (const e of more) e.remove(); let e = first;
    if (!e) { if (!dim().isChunkLoaded(q.at)) continue; e = dim().spawnEntity(PERSON, q.at); e.addTag("pimp:northpole"); e.addTag(POST + q.id); e.setProperty("pimp:who", q.who); e.nameTag = q.who ? "Elf" : "Santa Claus"; }
    const l = e.location; if (Math.hypot(l.x - q.at.x, l.y - q.at.y, l.z - q.at.z) > 0.2 || !first) e.teleport(q.at, { rotation: { x: 0, y: q.at.yaw } }); who.set(q.id, e);
  }
}
function present(p) {
  const { id, amount, name } = pick(PRESENTS), item = new ItemStack(`minecraft:${id}`, amount), bag = p.getComponent("minecraft:inventory")?.container; item.nameTag = `§c${name}`; item.setLore([`§rTo ${p.name}, from Santa`, `§r§7${dayOf(Date.now())}`]);
  const left = bag?.addItem(item); if (left) dim().spawnItem(left, p.location);
  p.setDynamicProperty(GIVEN, dayOf(Date.now())); p.sendMessage(`§c[Santa]§r Ho ho ho! Merry Christmas, ${p.name}! This is for you: §e${name}§r. Come back tomorrow for another.`);
  p.playSound("random.levelup"); dim().spawnParticle("pimp:burst", { ...p.location, y: p.location.y + 3 }, tint([1, 0.85, 0.3]));
}
// Walking up to Santa is enough; a tap works too
function greet(p, tapped) {
  const now = system.currentTick; if (p.getDynamicProperty(GIVEN) !== dayOf(Date.now())) { greeted.set(p.id, now); return present(p); }
  if (now - (greeted.get(p.id) ?? -1e9) < (tapped ? 40 : 1200)) return; greeted.set(p.id, now); p.sendMessage(`§c[Santa]§r ${pick(["Your next present is ready tomorrow. Have you tried the rink?", "The reindeer say hello, " + p.name + "!", "At night we light fireworks. Stay a while!", "The elves are in the workshop, if you want to see the toys."])}`);
}
function wave() { for (const q of PEOPLE) { const e = who.get(q.id); if (!e?.isValid || !q.wave) continue; const near = world.getAllPlayers().some((p) => Math.hypot(p.location.x - q.at.x, p.location.z - q.at.z) < 12); if (e.getProperty("pimp:wave") !== near) e.setProperty("pimp:wave", near); } }
// Only for those who are there, so it costs nobody else anything
function sparkle(p) {
  const a = Math.random() * 2 * Math.PI, h = Math.random() * 40, r = 13 * (1 - h / 43) + 0.8; const q = { x: CENTRE.x + 0.5 + Math.cos(a) * r, y: GROUND + 5 + h, z: CENTRE.z + 0.5 + Math.sin(a) * r }; if (dim().isChunkLoaded(q)) p.spawnParticle("pimp:twinkle", q, tint(pick(COLORS))); // from the rim, the tree may still be loading
}
const hush = (p) => { for (const c of CAROLS) p.runCommand(`stopsound @s pimp.carol.${c}`); };
function sing(players, now) {
  const ids = new Set(players.map((p) => p.id)); for (const id of song.keys()) if (!ids.has(id)) { song.delete(id); const p = world.getEntity(id); if (p?.isValid) hush(p); }
  for (const p of players) { const s = song.get(p.id) ?? { n: 0, next: now + 20 }; if (now >= s.next) { p.playSound(`pimp.carol.${CAROLS[s.n % CAROLS.length]}`); s.n++; s.next = now + PAUSE; } song.set(p.id, s); }
}
function burst(n) {
  const q = { x: CENTRE.x + 0.5 + (Math.random() - 0.5) * 60, y: GROUND + 62 + Math.random() * 16, z: CENTRE.z + 0.5 + (Math.random() - 0.5) * 50 }, big = n % 6 === 5;
  if (dim().isChunkLoaded(q)) for (const p of here(60)) { for (let k = 0; k < (big ? 3 : 1); k++) p.spawnParticle("pimp:burst", { x: q.x + k * 4, y: q.y + k * 3, z: q.z }, tint(pick(COLORS))); p.playSound(big ? "firework.large_blast" : "firework.blast", { location: { ...p.location, y: p.location.y + 12 }, volume: 0.7, pitch: 0.9 + Math.random() * 0.3 }); }
}
export function show(count = 45) { let n = 0; const id = system.runInterval(() => { safe(() => burst(n)); if (++n >= count) system.clearRun(id); }, 14); console.warn("[pimp] snow village: the show starts"); }
const safe = (f) => { try { f(); } catch (e) { console.warn(`[pimp] snow village: ${e}`); } };
export function startNorthpole() {
  world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => safe(() => { if (target?.isValid && target.typeId === PERSON && target.hasTag(`${POST}santa`)) greet(player, true); }));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => { song.delete(playerId); greeted.delete(playerId); });
  let now = -4; // counted here: the server's own tick is not always a multiple of four
  system.runInterval(() => {
    now += 4; const players = here(); if (now % 40 === 0) safe(() => muster(here(40))); safe(() => sing(up ? players : [], now)); if (!up || !players.length) return;
    safe(() => { for (const p of players) { sparkle(p); if (now % 20 === 0) p.spawnParticle("pimp:snowfall", { x: p.location.x, y: p.location.y + 10, z: p.location.z }); } });
    if (now % 20 !== 0) return; safe(wave);
    safe(() => { for (const p of players) if (Math.hypot(p.location.x - PEOPLE[0].at.x, p.location.z - PEOPLE[0].at.z) < 3 && Math.abs(p.location.y - GROUND - 1) < 2) greet(p); });
    safe(() => { for (const e of dim().getEntities({ families: ["monster"], location: { ...CENTRE, y: GROUND }, maxDistance: 50 })) if (!e.nameTag) e.remove(); });
    safe(() => { const day = world.getDay(); if (showTime(world.getTimeOfDay(), day, world.getDynamicProperty(SHOW))) { world.setDynamicProperty(SHOW, day); show(); } });
  }, 4);
}
