import { world, system, ItemStack, BlockPermutation, BlockVolume, MolangVariableMap } from "@minecraft/server";
import { G, TOP, inLodge, inHall, RIDES, CAPSULE, WAVES, depth, TUBS, BUCKET, LIFT, RANGE, WAND, HOWL, QUEST, WON, BUDDIES, COLOURS, SIGNS } from "./lodge.js";

// Great Wolf Lodge: the rafts on the slides and the river, the big bucket, the waves, the hot tubs, the wand quest, the arcade and the
// animals. Nothing runs while nobody is there. Water that the bucket and the waves bring is taken away again, after a restart too.
const RAFT = "pimp:raft", BUDDY = "pimp:buddy", DIRTY = "pimp:lodge_dirty", FOUND = "pimp:lodge_quest", BEST = "pimp:lodge_best", IDS = Object.keys(RIDES), WAIT = 30;
const dim = () => world.getDimension("overworld"), here = (more = 0) => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld" && inLodge(p.location, more)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), say = (p, t) => p.onScreenDisplay.setActionBar(t), pick = (a) => a[Math.floor(Math.random() * a.length)];
const safe = (f) => { try { return f(); } catch (e) { console.warn(`[pimp] lodge: ${e}`); } }, tint = ([red, green, blue]) => { const m = new MolangVariableMap(); m.setColorRGB("variable.color", { red, green, blue }); return m; }, spark = (p, id, at, m) => { try { p.spawnParticle(id, at, m); } catch { /* still loading */ } };
const play = (id, at, more = 0) => { for (const p of here(more)) p.playSound(`pimp.lodge.${id}`, { location: at, volume: 1 }); }, loaded = (q) => dim().isChunkLoaded(q), is = (q, end) => loaded(q) && dim().getBlock(q)?.typeId.endsWith(end);
// Never all of it at once: from the slides' tower the far corner is not loaded. One known block in the hall or in the lobby will do
const built = () => is({ x: LIFT.x, y: G, z: LIFT.z }, "lime_concrete") || is({ x: HOWL.x, y: HOWL.y, z: HOWL.z }, "_button"), pools = () => [[WAVES.x1 - 1, WAVES.z1 - 1], [WAVES.x1 - 1, WAVES.z2 + 1], [BUCKET.x2 + 6, BUCKET.z1 - 6], [BUCKET.x2 + 6, WAVES.z2 + 1]].every(([x, z]) => loaded({ x, y: G, z }));
let up = false;

/* ---- Rafts: one waits at each pad while somebody is near; it leaves with whoever sits in it, and the next one comes ---- */
let tail; const waiting = new Map(), runs = [], off = new Map(IDS.map((id) => [id, new Map()])); // off: when somebody was last seen in a seat there
const riders = (e) => (e?.isValid ? e.getComponent("rideable")?.getRiders() ?? [] : []).filter((q) => q.typeId === "minecraft:player");
const floorOf = (id) => (id === "river" ? G : id === "cub" ? G + 8 : TOP) + 1, onPad = (l, id) => { const [x, z] = RIDES[id].pad; return Math.abs(l.x - x - 0.5) < 1 && Math.abs(l.z - z - 0.5) < 1 && Math.abs(l.y - floorOf(id)) < 1; };
const touches = (l, q) => far(l, q) < 1 && l.y > q.y - 2.1 && l.y < q.y + 1; // in the river also from below
function raft(id) { const r = RIDES[id], e = dim().spawnEntity(RAFT, r.at(0)); e.setProperty("pimp:ride", IDS.indexOf(id)); e.setRotation({ x: 0, y: r.turn(0) }); return e; }
function rest(now, players) {
  const known = new Set([...[...waiting.values()].map((w) => w.e.id), ...runs.map((r) => r.e.id)]); if (now % 40 === 0) for (const e of dim().getEntities({ type: RAFT })) if (!known.has(e.id)) e.remove();
  for (const id of IDS) {
    if (RIDES[id].capsule) continue; const [x, z] = RIDES[id].pad, by = players.filter((p) => far(p.location, { x, z }) < 24), w = waiting.get(id); if (!by.length) { if (w) { if (w.e.isValid) w.e.remove(); waiting.delete(id); } continue; }
    if (!w?.e.isValid) { if (!w || now > w.next) waiting.set(id, { e: raft(id), next: now + 40 }); continue; }
    // The pad and the raft itself both give a seat. Whoever got off has a second to walk away, and is then seated again
    const seen = off.get(id); for (const p of by) { if (p.getComponent("riding")) { seen.set(p.id, now); continue; } if ((!onPad(p.location, id) && !touches(p.location, w.e.location)) || now - (seen.get(p.id) ?? -99) < 20) continue; if (w.e.getComponent("rideable").addRider(p)) seen.set(p.id, now); else say(p, "§eFull. The next one comes at once"); }
    const on = riders(w.e); if (!on.length) { w.leave = undefined; continue; } w.leave ??= now + WAIT; for (const p of on) say(p, `${RIDES[id].colour}${RIDES[id].name}: hold on!`);
    if (now >= w.leave) { runs.push({ id, e: w.e, s: 0, v: 0.1, people: on.map((p) => p.id) }); waiting.set(id, { e: { isValid: false }, next: now + 40 }); for (const p of on) { p.playSound("pimp.lodge.splash", { volume: 0.5 }); p.onScreenDisplay.setTitle(`${RIDES[id].colour}${RIDES[id].name}`, { fadeInDuration: 3, stayDuration: 20, fadeOutDuration: 8 }); } }
  }
}
// A player's game can drop them out of the seat on the way: they are put back, or the raft would vanish under them. In the river
// whoever sneaks may get off, and whoever is far away was taken there by something else
function keep(t) {
  if (!t.e.isValid) return; const l = t.e.location, seat = t.e.getComponent("rideable");
  t.people = t.people.filter((id) => { const p = world.getEntity(id); if (!p?.isValid || p.dimension.id !== t.e.dimension.id || Math.hypot(p.location.x - l.x, p.location.y - l.y, p.location.z - l.z) > 8) return false; if (p.getComponent("riding")) return true; if (RIDES[t.id].loop && p.isSneaking) return false; if (!t.lost) { t.lost = true; console.warn(`[pimp] lodge: back into the raft on the ${RIDES[t.id].name}, ${t.s.toFixed(1)} blocks down, sneaking ${p.isSneaking}, jumping ${p.isJumping}`); } seat.addRider(p); return true; });
}
// As with the boat at Niagara, the script owns the position: each tick it pushes the raft by what is missing to where it should be next
function run(t, now) {
  const r = RIDES[t.id]; keep(t); const on = riders(t.e); if (!t.e.isValid || (!on.length && !t.people.length)) { if (t.e.isValid) t.e.remove(); return false; }
  t.v = r.next(t.v, t.s); t.s = Math.min(r.length, t.s + t.v); const l = t.e.location, q = r.at(t.s); t.e.clearVelocity(); t.e.applyImpulse({ x: q.x - l.x, y: q.y - l.y, z: q.z - l.z }); t.e.setRotation({ x: 0, y: r.turn(t.s) });
  if (now % 3 === 0) { const a = r.at(t.s - 1); for (const p of here()) if (far(p.location, a) < 40) spark(p, "minecraft:water_splash_particle_manual", { ...a, y: a.y + 0.2 }); } if (!r.loop && now % 5 === 0) for (const p of on) say(p, `${r.colour}${Math.round(t.v * 72)} km/h`);
  if (t.s < r.length - 0.05) return true;
  t.e.clearVelocity(); t.e.getComponent("rideable").ejectRiders(); const end = r.at(r.length); play("splash", end); for (const p of here()) for (let i = 0; i < 14; i++) spark(p, "minecraft:water_splash_particle_manual", { x: end.x + (Math.random() - 0.5) * 3, y: end.y + Math.random() * 1.5, z: end.z + (Math.random() - 0.5) * 3 });
  on.forEach((p, i) => { p.teleport(r.loop ? { x: r.pad[0] + 0.5 + i, y: G + 1, z: r.pad[1] + 2 } : { x: end.x, y: G + 0.3, z: end.z + i }, { dimension: dim() }); if (!r.loop) say(p, pick(["§bSPLASH!", "§bAwooooo!", "§bAgain! Again!"])); }); console.warn(`[pimp] lodge: ${on.length} down the ${r.name}`); t.e.remove(); return false;
}

/* ---- Wolf Tail: a capsule, a countdown, and the floor opens ---- */
const C = CAPSULE, MOUTH = { x: (C.x1 + C.x2 + 1) / 2, y: TOP + 1, z: (C.z1 + C.z2 + 1) / 2 }, inside = (l, low = TOP) => l.x > C.x1 && l.x < C.x2 + 1 && l.z > C.z1 && l.z < C.z2 + 1 && l.y > low && l.y < TOP + 4;
function hatch(open, shut) { // the floor open or closed, the doorway shut or free
  dim().fillBlocks(new BlockVolume({ x: C.x1, y: TOP, z: C.z1 }, { x: C.x2, y: TOP, z: C.z2 }), open ? "minecraft:air" : `minecraft:${C.floor}`); for (const y of [TOP + 1, TOP + 2]) dim().getBlock({ x: C.door.x, y, z: C.door.z })?.setType(shut ? `minecraft:${C.glass}` : "minecraft:air");
}
function plunge(now, players) {
  if (!tail) {
    if (now % 10) return; const on = players.filter((p) => !p.getComponent("riding") && inside(p.location, TOP + 0.5)); if (now % 40 === 0 && dim().getBlock({ x: C.x1, y: TOP, z: C.z1 })?.typeId !== `minecraft:${C.floor}`) hatch(false, false); // a restart in the middle of a drop
    if (!on.length) return; tail = { at: now + 15 }; hatch(false, true); for (const p of on) p.teleport({ ...MOUTH, x: MOUTH.x + (Math.random() - 0.5) * (on.length > 1 ? 1 : 0) }, { dimension: dim(), rotation: { x: 0, y: -90 } });
    for (const p of on) say(p, "§cWolf Tail: cross your arms!"); return;
  }
  const t = now - tail.at, on = players.filter((p) => inside(p.location, C.catch - 6)); if (t === 0) play("count", MOUTH);
  if (t >= 0 && t < C.count && t % 20 === 0) for (const p of on) p.onScreenDisplay.setTitle(`§c${3 - t / 20}`, { fadeInDuration: 0, stayDuration: 16, fadeOutDuration: 4 });
  if (t === C.count) { hatch(true, true); for (let i = 0; i < on.length; i += 2) { const two = on.slice(i, i + 2), e = raft("drop"); e.setRotation({ x: 0, y: 0 }); for (const p of two) e.getComponent("rideable").addRider(p); runs.push({ id: "drop", e, s: 0, v: 0.1, people: two.map((p) => p.id) }); } // a body slide: what carries them cannot be seen
    play("rush", MOUTH); for (const p of on) { p.addEffect("resistance", 100, { amplifier: 4, showParticles: false }); p.onScreenDisplay.setTitle("§cAWOOOOO!", { fadeInDuration: 0, stayDuration: 16, fadeOutDuration: 6 }); } } // nobody is hurt, even if they fall out
  if (t >= C.count + C.open && !players.some((p) => inside(p.location, C.catch - 1))) { hatch(false, false); tail = undefined; }
}

/* ---- The big bucket and the waves ---- */
let FALL, AIR; /* the game knows no blocks yet while the script loads */ const WET = ["minecraft:water", "minecraft:flowing_water"], volume = (a, b, c, d, e, f) => new BlockVolume({ x: a, y: b, z: c }, { x: d, y: e, z: f });
const pour = (v) => dim().fillBlocks(v, FALL, { blockFilter: { includeTypes: ["minecraft:air"] }, ignoreChunkBoundErrors: true }), dry = (v) => dim().fillBlocks(v, AIR, { blockFilter: { includeTypes: WET }, ignoreChunkBoundErrors: true });
let SHOWER, ROUND, SURF;
let bucket, wave; const mid = { x: (BUCKET.x1 + BUCKET.x2 + 1) / 2, y: G + 1, z: (BUCKET.z1 + BUCKET.z2 + 1) / 2 };
const fillUp = (full) => dim().fillBlocks(volume(BUCKET.x1 + 1, BUCKET.y + 2, BUCKET.z1 + 1, BUCKET.x2 - 1, BUCKET.y + 2, BUCKET.z2 - 1), full ? "minecraft:light_blue_stained_glass" : "minecraft:air"); // what is in the bucket
function tidy() { dry(ROUND); dry(SURF); fillUp(true); world.setDynamicProperty(DIRTY, undefined); }
function tip(now, players) {
  if (!bucket) { bucket = { at: now + 200, last: -999 }; return; } const left = bucket.at - now, hall = players.filter((p) => inHall(p.location)); if (!hall.length && left > 0) { bucket.at = now + 200; return; }
  if (left > 100 && now - bucket.last > 200 && hall.some((p) => Math.abs(p.location.x - mid.x) < 3 && Math.abs(p.location.z - mid.z) < 3)) { bucket.at = now + 101; return; } // somebody is waiting for it
  if (left <= 100 && left > 0 && left % 20 === 0) { play("bell", { ...mid, y: BUCKET.y }); for (const p of hall) say(p, `§bThe Big Bucket tips in ${left / 20}!`); }
  if (left === 0) { world.setDynamicProperty(DIRTY, true); fillUp(false); pour(SHOWER); play("splash", mid); play("rush", mid); for (const p of hall) if (Math.abs(p.location.x - mid.x) < 3 && Math.abs(p.location.z - mid.z) < 3) { p.onScreenDisplay.setTitle("§bSPLOOOSH!", { fadeInDuration: 2, stayDuration: 30, fadeOutDuration: 10 }); p.playSound("random.levelup"); } }
  if (left <= 0 && left > -80 && now % 2 === 0) for (const p of hall) for (let i = 0; i < 8; i++) spark(p, "minecraft:water_splash_particle_manual", { x: mid.x + (Math.random() - 0.5) * 8, y: G + 1.2 + Math.random() * 2, z: mid.z + (Math.random() - 0.5) * 8 });
  if (left <= -80) { dry(ROUND); fillUp(true); bucket = { at: now + BUCKET.every, last: now }; if (!wave?.on) world.setDynamicProperty(DIRTY, undefined); }
}
// A wall of water runs from the deep end to the beach, three times, while anybody is in the hall: it can be seen from the slides
function surf(now, players) {
  const near = players.filter((p) => p.location.x < WAVES.x2 + 8 && p.location.z > WAVES.z1 - 6 && inHall(p.location)); if (!wave) wave = { at: now + 100 }; if (!wave.on) { if (!players.some((p) => inHall(p.location))) { wave.at = Math.max(wave.at, now + 100); return; } if (now === wave.at - 60) { play("horn", { x: WAVES.x1, y: G + 3, z: 549 }); for (const p of near) say(p, "§3Waves are coming!"); } if (now >= wave.at) { wave.on = { n: 0, x: WAVES.x1 }; world.setDynamicProperty(DIRTY, true); } return; }
  if (now % 3) return; const w = wave.on, last = WAVES.x2 - 3, high = Math.max(1, Math.min(3, depth(w.x))); if (w.x - 3 >= WAVES.x1) dry(volume(w.x - 3, G + 1, WAVES.z1, w.x - 3, G + 3, WAVES.z2));
  if (w.x <= last) { pour(volume(w.x, G + 1, WAVES.z1, w.x, G + high, WAVES.z2)); if (w.x % 3 === 0) play("wave", { x: w.x, y: G + 1, z: 549 }); for (const p of near) { const l = p.location; if (Math.abs(l.x - w.x - 0.5) < 1.8 && l.y < G + 3.5 && !p.getComponent("riding")) p.applyKnockback({ x: 0.7, z: 0 }, 0.32); for (let i = 0; i < 6; i++) spark(p, "minecraft:water_splash_particle_manual", { x: w.x + 1, y: G + 1 + high, z: WAVES.z1 + Math.random() * 14 }); } }
  if (++w.x > last + 4) { w.x = WAVES.x1; if (++w.n >= 3) { dry(SURF); wave = { at: now + 240 }; if (!bucket || bucket.at > now) world.setDynamicProperty(DIRTY, undefined); } }
}
/* ---- Hot tubs: steam, and tired players feel better ---- */
function soak(players) { for (const p of players) for (const t of TUBS) { const d = far(p.location, { x: t.x + 0.5, z: t.z + 0.5 }); if (d > 30) continue; spark(p, "minecraft:basic_smoke_particle", { x: t.x + 0.5 + (Math.random() - 0.5) * 4, y: G + 2, z: t.z + 0.5 + (Math.random() - 0.5) * 4 }); spark(p, "minecraft:basic_bubble_particle_manual", { x: t.x + 0.5 + (Math.random() - 0.5) * 4, y: G + 1.7, z: t.z + 0.5 + (Math.random() - 0.5) * 4 }); if (d < t.r && p.isInWater && p.location.y < G + 2.5) { p.addEffect("regeneration", 80, { amplifier: 0, showParticles: false }); say(p, "§6Aaaaah... that is nice and warm"); } } }

/* ---- The wand quest ---- */
const foundBy = (p) => { try { return JSON.parse(p.getDynamicProperty(FOUND) ?? "[]"); } catch { return []; } }, bag = (p) => p.getComponent("minecraft:inventory")?.container;
const give = (p, id, n, name, lore) => { const s = new ItemStack(id, n); s.nameTag = name; if (lore) s.setLore([lore]); const left = bag(p)?.addItem(s); if (left) dim().spawnItem(left, p.location); };
const isWand = (i) => i?.typeId === WAND.item && i.nameTag === WAND.name;
function wand(p) {
  const c = bag(p), has = c && Array.from({ length: c.size }, (_, i) => c.getItem(i)).some(isWand); if (!has) give(p, WAND.item, 1, WAND.name, WAND.lore); let got = foundBy(p); if (got.length >= QUEST.length) { got = []; p.setDynamicProperty(FOUND, "[]"); }
  p.playSound("random.levelup"); p.sendMessage(`§d[Wand quest]§r Find ${QUEST.length} magic things in the lodge, look at each and use your wand. You have ${got.length}.`); p.sendMessage(`§d${QUEST.find((q) => !got.includes(q.id)).hint}`);
}
function cast(p) {
  const eye = p.getHeadLocation(), v = p.getViewDirection(), got = foundBy(p), m = tint(pick(COLOURS)); for (let d = 1; d < 7; d++) for (const o of here()) spark(o, "pimp:glitter", { x: eye.x + v.x * d, y: eye.y - 0.2 + v.y * d, z: eye.z + v.z * d }, m); p.playSound("random.orb", { pitch: 1.6 });
  const q = QUEST.find(({ at }) => { const d = [at[0] - eye.x, at[1] - eye.y, at[2] - eye.z], n = Math.hypot(...d); return n < 16 && (n < 2.5 || (d[0] * v.x + d[1] * v.y + d[2] * v.z) / n > 0.93); });
  if (!q || got.includes(q.id)) { const next = QUEST.find((k) => !got.includes(k.id)); if (next) say(p, q ? `§7You have ${q.name} already. ${next.hint}` : `§7${next.hint}`); return; }
  got.push(q.id); p.setDynamicProperty(FOUND, JSON.stringify(got)); for (const o of here()) { for (let i = 0; i < 5; i++) spark(o, "pimp:glitter", { x: q.at[0] + (Math.random() - 0.5) * 2, y: q.at[1] + 0.5 + Math.random(), z: q.at[2] + (Math.random() - 0.5) * 2 }, tint(COLOURS[i])); o.playSound("random.levelup", { location: { x: q.at[0], y: q.at[1], z: q.at[2] } }); }
  p.sendMessage(`§d[Wand quest]§r You found §d${q.name}§r! ${got.length} of ${QUEST.length}`); if (got.length < QUEST.length) return void p.sendMessage(`§d${QUEST.find((k) => !got.includes(k.id)).hint}`);
  give(p, WON.item, 1, WON.name, `§7${p.name} found all the magic of Great Wolf Lodge`); p.onScreenDisplay.setTitle("§6Leader of the Pack!", { subtitle: "§eYou found all the magic", fadeInDuration: 10, stayDuration: 80, fadeOutDuration: 20 }); world.sendMessage(`§6${p.name} has found all the magic of Great Wolf Lodge!`); play("howl", p.location, 40); for (const o of here(20)) for (let i = 0; i < 8; i++) spark(o, "pimp:burst", { x: p.location.x + (Math.random() - 0.5) * 14, y: p.location.y + 5, z: p.location.z + (Math.random() - 0.5) * 14 }, tint(pick(COLOURS)));
}

/* ---- The arcade: snowballs at targets ---- */
let game; const BALL = "§bArcade snowball", TARGETS = new Set(RANGE.targets.map((q) => q.join()));
const sweep = (p) => { const c = bag(p); for (let i = 0; i < (c?.size ?? 0); i++) if (c.getItem(i)?.nameTag === BALL) c.setItem(i, undefined); };
function shoot(p, now) { if (game) return say(p, "§eA game is on. You are next!"); game = { id: p.id, until: now + RANGE.secs * 20, points: 0 }; sweep(p); give(p, "minecraft:snowball", 16, BALL); give(p, "minecraft:snowball", 16, BALL); p.sendMessage("§b[Arcade]§r Hit the targets! You have 30 seconds."); p.playSound("random.levelup"); }
function score(now) { const p = world.getEntity(game.id); if (!p?.isValid) { game = undefined; return; } const left = Math.ceil((game.until - now) / 20); if (left > 0) return say(p, `§b${game.points} points, ${left} seconds`); const best = p.getDynamicProperty(BEST) ?? 0, n = game.points; game = undefined; sweep(p); if (n > best) p.setDynamicProperty(BEST, n); p.onScreenDisplay.setTitle(`§b${n} points`, { subtitle: n > best ? "§eYour new record!" : `§7Your record: ${best}`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 15 }); p.playSound(n > best ? "random.levelup" : "random.orb"); }

/* ---- The animals, and the great howl ---- */
const who = new Map(), told = new Map(); let howl = 0;
function muster() {
  who.clear(); const all = dim().getEntities({ type: BUDDY }); BUDDIES.forEach((b, i) => { const [x, y, z] = b.at, at = { x, y, z }, [first, ...more] = all.filter((e) => e.hasTag(`buddy:${b.id}`)); for (const e of more) e.remove(); let e = first; if (!e) { if (!loaded(at)) return; e = dim().spawnEntity(BUDDY, at); e.addTag(`buddy:${b.id}`); e.nameTag = b.name; } if (e.getProperty("pimp:who") !== i) e.setProperty("pimp:who", i); const l = e.location; if (!first || Math.hypot(l.x - x, l.y - y, l.z - z) > 0.2) e.teleport(at, { rotation: { x: 0, y: b.yaw } }); who.set(b.id, e); });
  for (const e of all) if (!BUDDIES.some((b) => e.hasTag(`buddy:${b.id}`))) e.remove();
}
function talk(p, b, now) { const key = `${p.id}${b.id}`, t = told.get(key) ?? { n: 0, at: -99 }; if (now - t.at < 30) return; p.sendMessage(`${b.name}:§r ${b.lines[t.n % b.lines.length]}`); p.playSound("random.pop"); told.set(key, { n: t.n + 1, at: now }); }
const mood = (m) => { for (const e of who.values()) if (e.isValid && e.getProperty("pimp:mood") !== m) e.setProperty("pimp:mood", m); };
function greatHowl(p, now) { if (now < howl) return say(p, "§9The pack takes a breath..."); howl = now + 400; for (const o of here(10)) { o.sendMessage("§9Howie the Wolf:§r Everybody together. One, two, three..."); } [40, 150, 230].forEach((t) => system.runTimeout(() => safe(() => { play("howl", { x: HOWL.x, y: G + 2, z: HOWL.z }, 60); mood(2); for (const o of here(10)) { if (t === 40) o.onScreenDisplay.setTitle("§9AWOOOOOOO!", { fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 15 }); for (let i = 0; i < 6; i++) spark(o, "pimp:snowfall", { x: -612 + (Math.random() - 0.5) * 14, y: G + 14, z: 526 + (Math.random() - 0.5) * 20 }); } }), t)); system.runTimeout(() => safe(() => mood(0)), 320); }

const named = new Set(), lifted = new Map();
function name(players) { for (const g of SIGNS) { const [x, y, z] = g.at; if (named.has(g) || !players.some((p) => far(p.location, { x, z }) < 48) || !loaded({ x, y, z })) continue; const c = dim().getBlock({ x, y, z })?.getComponent("sign"); if (c) { c.setText(g.text); c.setWaxed(true); named.add(g); } } }
function lift(players, now) { for (const p of players) { const l = p.location; if (Math.abs(l.x - LIFT.x - 0.5) > 0.8 || Math.abs(l.z - LIFT.z - 0.5) > 0.8 || Math.abs(l.y - G - 1) > 0.6) { lifted.delete(p.id); continue; } if (!lifted.has(p.id)) { lifted.set(p.id, now); say(p, "§aGoing up!"); } else if (now - lifted.get(p.id) > 12) { lifted.delete(p.id); p.teleport(LIFT.to, { dimension: dim(), rotation: { x: 0, y: 90 } }); p.playSound("random.orb", { pitch: 0.8 }); } } }
// Whoever comes near a pad or the lift is told what to do there
const PADS = { tornado: "yellow", drop: "red", rapids: "light blue", cub: "orange", river: "green" };
function guide(players) {
  for (const p of players) { if (p.getComponent("riding")) continue; const l = p.location, id = IDS.filter((q) => Math.abs(l.y - floorOf(q)) < 2 && far(l, { x: RIDES[q].pad[0] + 0.5, z: RIDES[q].pad[1] + 0.5 }) < 5).sort((a, b) => far(l, { x: RIDES[a].pad[0], z: RIDES[a].pad[1] }) - far(l, { x: RIDES[b].pad[0], z: RIDES[b].pad[1] }))[0];
    if (id && RIDES[id].capsule) { if (!inside(l)) say(p, `${RIDES[id].colour}${RIDES[id].name}§r: step into the red tube, if you dare`); } else if (id && !onPad(l, id)) say(p, `${RIDES[id].colour}${RIDES[id].name}§r: stand on the ${PADS[id]} block`); else if (!id && Math.abs(l.y - G - 1) < 2 && far(l, LIFT) < 9) say(p, "§aSlides:§r stand on the lime green block to go up"); }
}
const same = (b, q) => b.x === q.x && b.y === q.y && b.z === q.z;
export function startLodge() {
  system.run(() => { FALL = BlockPermutation.resolve("minecraft:water", { liquid_depth: 9 }); AIR = BlockPermutation.resolve("minecraft:air"); SHOWER = volume(BUCKET.x1, G + 1, BUCKET.z1, BUCKET.x2, BUCKET.y - 1, BUCKET.z2); ROUND = volume(BUCKET.x1 - 6, G + 1, BUCKET.z1 - 6, BUCKET.x2 + 6, BUCKET.y - 1, BUCKET.z2 + 5); SURF = volume(WAVES.x1 - 1, G + 1, WAVES.z1 - 4, WAVES.x2 + 4, G + 3, WAVES.z2 + 1); });
  world.afterEvents.buttonPush.subscribe(({ block: b, source: p }) => safe(() => { if (p?.typeId !== "minecraft:player" || b.dimension.id !== "minecraft:overworld") return; const now = system.currentTick; if (same(b, WAND.button)) wand(p); else if (same(b, RANGE.button)) shoot(p, now); else if (same(b, HOWL)) greatHowl(p, now); }));
  world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => safe(() => { if (p?.typeId === "minecraft:player" && isWand(itemStack) && inLodge(p.location, 10)) cast(p); }));
  world.afterEvents.projectileHitBlock.subscribe((ev) => safe(() => { if (!game || ev.source?.id !== game.id || ev.projectile?.isValid && ev.projectile.typeId !== "minecraft:snowball") return; const b = ev.getBlockHit().block; if (!TARGETS.has([b.x, b.y, b.z].join())) return; game.points += 10; ev.source.playSound("random.orb", { pitch: 1 + game.points / 200 }); }));
  world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => safe(() => { const b = target?.isValid && target.typeId === BUDDY && BUDDIES.find((q) => target.hasTag(`buddy:${q.id}`)); if (b) talk(player, b, system.currentTick); }));
  world.afterEvents.playerLeave.subscribe(({ playerId }) => { lifted.delete(playerId); for (const s of off.values()) s.delete(playerId); for (const k of told.keys()) if (k.startsWith(playerId)) told.delete(k); });
  let now = -1; system.runInterval(() => {
    if (!SURF) return;
    now++; for (let i = runs.length - 1; i >= 0; i--) { let on = false; safe(() => { on = run(runs[i], now); }); if (!on) runs.splice(i, 1); }
    if (now % 40 === 0) safe(() => { const all = here(40); up = all.length > 0 && built(); if (!up) return; muster(); name(all); if (world.getDynamicProperty(DIRTY) && pools() && !wave?.on && !(bucket && bucket.at <= now)) tidy(); for (const t of TUBS) try { dim().fillBlocks(volume(t.x - t.r, G + 1, t.z - t.r, t.x + t.r, G + 1, t.z + t.r), "minecraft:water", { blockFilter: { includeTypes: ["minecraft:ice"] }, ignoreChunkBoundErrors: true }); } catch { /* still loading */ } /* no hot tub freezes */ for (const e of dim().getEntities({ families: ["monster"], location: { x: -635, y: G, z: 526 }, maxDistance: 60 })) if (!e.nameTag) e.remove(); });
    if (!up) { if (waiting.size) safe(() => rest(now, [])); return; } const players = here(); safe(() => plunge(now, players)); if (pools()) { safe(() => tip(now, players)); safe(() => surf(now, players)); } if (now % 4 === 0) { safe(() => rest(now, players)); safe(() => lift(players, now)); } if (now % 10 === 0) { safe(() => guide(players)); safe(() => soak(players)); if (game) safe(() => score(system.currentTick)); }
    if (now % 40 === 20 && system.currentTick > howl) safe(() => { for (const b of BUDDIES) { const e = who.get(b.id); if (!e?.isValid) continue; const m = players.some((p) => far(p.location, { x: b.at[0], z: b.at[2] }) < 9) ? 1 : 0; if (e.getProperty("pimp:mood") !== m) e.setProperty("pimp:mood", m); } });
  }, 1);
}
