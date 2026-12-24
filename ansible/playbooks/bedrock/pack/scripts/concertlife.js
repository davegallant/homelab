import { world, system, ItemStack, BlockPermutation, MolangVariableMap, TextPrimitive } from "@minecraft/server";
import { CX, G, HOME, STAGE, CENTRE, START, MERCH, GROUP, MEMBERS, FORMS, SONGS, SAID, REST, SCENES, COLOURS, EDGE, TINTS, STICK, SPOTS5, FANS, FAN_LOOKS, FAN_MOVES, fanMove, moveOf, inArena, onStage, plan, wallCells, sideCells, graph, edge, edgeColour } from "./concert.js";

// The concert: five members on their stage, and a show of two songs that somebody starts with the big button. What the show changes
// (the screens and the lamps in the stage's edge) is put back at its end, or when somebody comes by after a restart.
const IDOL = "pimp:idol", FAN = "pimp:fan", WHO = "idol:", DIRTY = "pimp:concert_dirty", NEAR = 24, ALONE = 200;
const dim = () => world.getDimension("overworld"), here = (more = 0) => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && inArena(p.location, more)), block = (id) => BlockPermutation.resolve(`minecraft:${id}`);
const safe = (f) => { try { return f(); } catch (e) { console.warn(`[pimp] concert: ${e}`); } }, note = (t) => console.warn(`[pimp] concert: ${t}`), HUES = Object.values(TINTS);
const tint = ([red, green, blue]) => { const m = new MolangVariableMap(); m.setColorRGB("variable.color", { red, green, blue }); return m; }, spark = (p, id, at, m) => { try { p.spawnParticle(id, at, m); } catch { /* the land there may still be loading */ } };
const LIGHTS = new Set(Object.values(COLOURS).map((c) => `minecraft:${c}`)), perms = new Map(), perm = (k) => perms.get(k) ?? perms.set(k, block(COLOURS[k])).get(k);
const fans = new Map(), who = new Map(), told = new Map(), labels = []; let up = false, show, rested = 0, paint = [];

/* ---- The group ---- */
// Both ends of the ground, as the place is wider than what a player at the gate has loaded
const loaded = () => [[CX - 26, 0], [CX + 26, 0], [CX - 20, 43], [CX + 20, 43]].every(([x, z]) => dim().isChunkLoaded({ x, y: G, z }));
const built = () => loaded() && dim().getBlock({ x: CX, y: STAGE.top, z: CENTRE.z })?.typeId === "minecraft:gold_block" && dim().getBlock(START)?.typeId.endsWith("_button");
function muster() {
  up = here(30).length > 0 && built(); if (!up) return; who.clear(); const all = dim().getEntities({ type: IDOL });
  MEMBERS.forEach((m, i) => {
    const at = { x: CX + m.u + 0.5, y: STAGE.top + 1, z: HOME + 0.5 }, [first, ...more] = all.filter((e) => e.hasTag(WHO + m.id)); for (const e of more) e.remove(); let e = first;
    if (!e) { e = dim().spawnEntity(IDOL, at); e.addTag(WHO + m.id); e.nameTag = m.name; } if (e.getProperty("pimp:who") !== i) e.setProperty("pimp:who", i);
    const l = e.location, r = e.getRotation().y; if (!first || Math.hypot(l.x - at.x, l.y - at.y, l.z - at.z) > 0.2 || Math.abs(Math.abs(r) - 180) > 2) e.teleport(at, { rotation: { x: 0, y: 180 } }); who.set(m.id, e);
  });
}
function crowd() {
  fans.clear(); for (const e of dim().getEntities({ type: FAN })) { const n = +(e.getTags().find((t) => t.startsWith("fan:"))?.slice(4) ?? -1); if (!FANS[n] || fans.has(n)) e.remove(); else fans.set(n, e); }
  FANS.forEach((at, n) => {
    let e = fans.get(n); if (!e) { e = dim().spawnEntity(FAN, at); e.addTag(`fan:${n}`); fans.set(n, e); } const w = (n * 7) % FAN_LOOKS; if (e.getProperty("pimp:who") !== w) e.setProperty("pimp:who", w);
    const l = e.location, yaw = (Math.atan2(-(CX + 0.5 - at.x), 24 - at.z) * 180) / Math.PI; if (Math.hypot(l.x - at.x, l.y - at.y, l.z - at.z) > 0.2 || Math.abs(e.getRotation().y - yaw) > 2) e.teleport(at, { rotation: { x: 0, y: yaw } }); // they look at the middle of the stage
  });
}
const join = (f) => { for (const [n, e] of fans) if (e.isValid) { const m = f(n); if (e.getProperty("pimp:move") !== m) e.setProperty("pimp:move", m); } };
function dance({ move, form, song }) { join((n) => fanMove(n, move, song)); MEMBERS.forEach((m, i) => { const e = who.get(m.id); if (!e?.isValid) return; const [u, f] = FORMS[form][i]; e.setProperty("pimp:move", moveOf(song, move)); e.setProperty("pimp:dx", u - m.u); e.setProperty("pimp:dz", f); }); }
const talk = (p, id) => { const m = MEMBERS.find((q) => q.id === id), key = `${p.id}${id}`, now = system.currentTick; if (now - (told.get(key) ?? -99) < 40) return; told.set(key, now); p.sendMessage(`${m.name}:§r ${m.line}`); p.playSound("random.orb"); };

/* ---- Screens and lamps. Only blocks that are lamps still are changed, a few hundred at a time ---- */
function turn({ x, y, z }, k) { const b = dim().getBlock({ x, y, z }); if (b && LIGHTS.has(b.typeId) && b.typeId !== `minecraft:${COLOURS[k]}`) b.setPermutation(perm(k)); }
const wipe = (cells, colour) => paint.push(...cells.map((q) => [q, colour(q)])); // it runs down the screen in a third of a second
const screen = (scene) => wipe(wallCells, (q) => SCENES[scene](q.c, q.r)), graphs = (n) => wipe(sideCells, (q) => graph(q.side, q.c, q.r, n)), rim = (n, lively) => wipe(edge.map((q, i) => ({ ...q, i })), (q) => (n < 0 ? EDGE : edgeColour(q.i, n, lively)));
const brush = () => { for (const [q, k] of paint.splice(0, 90)) turn(q, k); };
function reset() { paint = []; screen("logo"); graphs(0); rim(-1); while (paint.length) brush(); dance({ move: "idle", form: "line", song: 0 }); world.setDynamicProperty(DIRTY, undefined); }

/* ---- The show ---- */
const cues = plan(), hush = (p) => { for (const s of SONGS) p.runCommand(`stopsound @s pimp.concert.${s.id}`); };
function start(p) {
  const now = system.currentTick; if (show) return bar(p, "§dThe show is on! Find a good place."); if (now < rested) return bar(p, `§dThe group takes a breath. ${Math.ceil((rested - now) / 20)} s`); if (!up || who.size < MEMBERS.length) return bar(p, "§dThe group is on its way. Try again.");
  show = { t0: now, i: 0, seen: now, song: 0, heard: new Set() }; world.setDynamicProperty(DIRTY, true); note(`${p.name} starts the show`);
  world.sendMessage(`§d[Concert]§r ${p.name} starts the show! §d${GROUP}§r is on stage now, south of the castle road.`); for (const q of here()) bar(q, "§dCome up on the stage and you dance along!");
}
const bar = (p, text) => p.onScreenDisplay.setActionBar(text);
function stop(why) { note(`the show ends: ${why}`); show = undefined; rested = system.currentTick + (why === "over" ? REST : 100); for (const p of world.getAllPlayers()) safe(() => hush(p)); if (loaded()) safe(reset); }
const play = (id) => { for (const p of here(12)) p.playSound(`pimp.concert.${id}`); };
function rays(n) { // each lamp swings slowly from side to side
  SPOTS5.forEach((s, i) => { const a = Math.sin(n * 0.7 + i * 1.3) * 7, to = { x: CX + 0.5 + (i - 2) * 5 + a, y: STAGE.top + 1, z: 22 + Math.cos(n * 0.5 + i) * 7 }, d = { x: to.x - s.x, y: to.y - s.y, z: to.z - s.z }, l = Math.hypot(d.x, d.y, d.z), m = tint(HUES[(i + (n >> 2)) % 5]); m.setVector3("variable.dir", { x: -d.x / l, y: -d.y / l, z: -d.z / l }); m.setFloat("variable.reach", l / 2); const mid = { x: s.x + d.x / 2, y: s.y + d.y / 2, z: s.z + d.z / 2 }; for (const p of here(12)) spark(p, "pimp:beam", mid, m); });
}
const isStick = (i) => i?.typeId === STICK.item && i.nameTag === STICK.name;
const DO = {
  cheer: () => { play("cheer"); join((n) => show.song * FAN_MOVES.length + FAN_MOVES.indexOf(n % 2 ? "wave" : "jump")); }, screen: ({ scene }) => screen(scene), say: ({ n }) => { const { id, text } = SAID[n], m = MEMBERS.find((q) => q.id === id); play(`say${n}`); for (const p of here(12)) p.sendMessage(`${m.name}:§r ${text}`); },
  song: ({ song }) => { show.song = song; const s = SONGS[song]; play(s.id); show.heard = new Set(here(12).map((p) => p.id)); for (const p of here(12)) p.onScreenDisplay.setTitle(`§d${s.name}`, { subtitle: GROUP, fadeInDuration: 10, stayDuration: 40, fadeOutDuration: 20 }); },
  dance: (c) => { dance(c); if (c.long) for (const p of here()) if (onStage(p.location) && !p.isSneaking) safe(() => p.playAnimation(`animation.pimp.idol.${c.move}.${c.song}`, { blendOutTime: 0.3, stopExpression: `query.anim_time > ${(c.long / 20 - 0.05).toFixed(2)}` })); },
  lamps: ({ n, lively }) => { graphs(n); rim(lively ? n : n >> 1, lively); rays(n); },
  beat: ({ n }) => { for (let k = 0; k < 6; k++) { const f = FANS[(n * 11 + k * 7) % FANS.length]; for (const p of here(12)) spark(p, "pimp:glitter", { ...f, y: f.y + 2.3 }, tint(HUES[(n + k) % 5])); } for (const p of here(12)) { if (!isStick(p.getComponent("minecraft:equippable")?.getEquipment("Mainhand"))) continue; const h = p.getHeadLocation(), a = (p.getRotation().y * Math.PI) / 180, at = { x: h.x - Math.cos(a) * 0.45 - Math.sin(a) * 0.5, y: h.y + 0.35, z: h.z - Math.sin(a) * 0.45 + Math.cos(a) * 0.5 }; for (const q of here(12)) spark(q, "pimp:glitter", at, tint(HUES[n % 5])); } },
  confetti: () => { for (const p of here(12)) p.playSound("pimp.concert.cheer", { volume: 0.4 }); for (const p of here(12)) for (const c of HUES) for (const z of [8, 26]) spark(p, "pimp:confetti", { x: CX + 0.5, y: G + 18, z }, tint(c)); },
  firework: ({ n }) => { const q = { x: CX + 0.5 + Math.sin(n * 2.4) * 24, y: G + 36 + (n % 4) * 4, z: 34 + Math.cos(n * 1.7) * 8 }; for (const p of here(12)) { spark(p, "pimp:burst", q, tint(HUES[n % 5])); p.playSound(n % 5 === 4 ? "firework.large_blast" : "firework.blast", { location: { ...p.location, y: p.location.y + 12 }, volume: 0.6, pitch: 0.9 + (n % 3) * 0.15 }); } }, end: () => stop("over"),
};
function tick() {
  const now = system.currentTick; if (paint.length && up) safe(brush); if (!show) return;
  if (here(12).length) show.seen = now; else if (now - show.seen > ALONE) return stop("nobody is there");
  while (show && show.i < cues.length && cues[show.i].t <= now - show.t0) { const c = cues[show.i++]; if (up || c.what === "end") safe(() => DO[c.what](c)); }
  if (show && now % 20 === 0) for (const p of world.getAllPlayers()) if (show.heard.has(p.id) && !inArena(p.location, 40)) { show.heard.delete(p.id); safe(() => hush(p)); } // the music stays here
}

/* ---- The shop ---- */
function stick(p) {
  const c = p.getComponent("minecraft:inventory")?.container; for (let i = 0; i < (c?.size ?? 0); i++) if (isStick(c.getItem(i))) return bar(p, "§dYou have your light stick already. Hold it in your hand during the show!");
  const s = new ItemStack(STICK.item, 1); s.nameTag = STICK.name; s.setLore([STICK.lore]); s.keepOnDeath = true; const left = c?.addItem(s); if (left) dim().spawnItem(left, p.location); p.playSound("random.pop"); bar(p, "§dA light stick! Hold it in your hand during the show.");
}
function label() { for (const [q, text, y] of [[START, "§l§dStart the show\n§rPress the button", 1.5], [MERCH, "§l§dLight sticks\n§rPress the button, they are free", 1.6]]) { const t = new TextPrimitive({ x: q.x + 0.5, y: q.y + y, z: q.z + 0.5 }, text); world.primitiveShapesManager.addText(t, dim()); labels.push(t); } }
const same = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
export function startConcert() {
  world.afterEvents.buttonPush.subscribe(({ block: b, source: p }) => safe(() => { if (p?.typeId !== "minecraft:player" || b.dimension.id !== "minecraft:overworld") return; if (same(b, START)) start(p); else if (same(b, MERCH)) stick(p); }));
  world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => safe(() => { const m = target?.isValid && target.typeId === IDOL && MEMBERS.find((q) => target.hasTag(WHO + q.id)); if (m && !show) talk(player, m.id); }));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => { for (const k of told.keys()) if (k.startsWith(playerId)) told.delete(k); show?.heard.delete(playerId); });
  system.runInterval(tick, 1);
  system.runInterval(() => safe(() => {
    muster(); if (!up) return; crowd(); if (!labels.length) label();
    if (show) return; if (world.getDynamicProperty(DIRTY)) { note("puts the stage back after a show that was cut off"); reset(); }
    join((n) => FAN_MOVES.indexOf((n + Math.floor(system.currentTick / 200)) % 6 === 0 ? "wave" : (n + Math.floor(system.currentTick / 300)) % 5 === 0 ? "clap" : "idle"));
    // Between the shows they wave to whoever comes near
    for (const m of MEMBERS) { const e = who.get(m.id); if (!e?.isValid) continue; const l = e.location, near = here().some((p) => Math.hypot(p.location.x - l.x, p.location.z - l.z) < NEAR), want = moveOf(0, near && Math.floor(system.currentTick / 160 + m.u / 4) % 3 === 0 ? "wave" : "idle"); if (e.getProperty("pimp:move") !== want) e.setProperty("pimp:move", want); }
  }), 40);
}
