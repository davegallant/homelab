import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { krugerList } from "./krugerlife.js";
import { PEOPLE, LOOKS, HERDS, TALK, beat } from "./guides.js";

// Brings the people and animals of the far landmarks to life. People exist only while somebody is near enough to see them
const TYPE = "pimp:guide", POST = "guide:", HERD = "herd:", NEAR = 90, GRAZE = 70, WAIT = 200, AGAIN = 12000, LEASH = 20, dim = () => world.getDimension("overworld");
const here = () => world.getAllPlayers().filter((p) => p.dimension.id === "minecraft:overworld"), away = (p, [x, , z]) => Math.hypot(p.location.x - x, p.location.z - z), spot = ([x, y, z]) => ({ x, y, z });
const bodies = new Map(), herds = HERDS.map(() => ({ since: 0, next: 0 })), talking = new Map();
const tagged = (e, t) => e.getTags().find((q) => q.startsWith(t))?.slice(t.length);
// Every second or so: one body to a post, none left over from before a restart. No floor there means that the landmark is not in this world
function muster() {
  const people = here(); for (const e of dim().getEntities({ type: TYPE })) if (bodies.get(tagged(e, POST))?.id !== e.id) e.remove();
  for (const p of PEOPLE) {
    const at = spot(p.at), e = bodies.get(p.id), floor = dim().isChunkLoaded(at) ? dim().getBlock({ ...at, y: at.y - 1 }) : undefined, want = people.some((q) => away(q, p.at) < NEAR) && floor && !floor.isAir;
    if (!want) { if (e?.isValid) e.remove(); bodies.delete(p.id); continue; }
    if (e?.isValid) continue;
    const n = dim().spawnEntity(TYPE, at, { initialRotation: p.yaw }); n.addTag(POST + p.id); n.setProperty("pimp:look", LOOKS.indexOf(p.look)); bodies.set(p.id, n);
  }
}
function step() {
  PEOPLE.forEach((p, i) => {
    const e = bodies.get(p.id); if (!e?.isValid) return; const q = beat(p, system.currentTick, i), l = e.location;
    if (e.getProperty("pimp:walk") !== q.walk) e.setProperty("pimp:walk", q.walk);
    if (q.walk || Math.hypot(l.x - q.x, l.y - q.y, l.z - q.z) > 0.05 || Math.abs(((e.getRotation().y - q.yaw + 540) % 360) - 180) > 2) e.teleport(q, { rotation: { x: 0, y: q.yaw } });
  });
}
// Animals are topped up when somebody has been near for a while. Those that stray are brought back, and all the land they can be on
// must be loaded before they are counted, or a herd would grow a little on every visit
const loaded = (at) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, k]) => dim().isChunkLoaded({ ...at, x: at.x + i * LEASH, z: at.z + k * LEASH }));
function graze() {
  const now = system.currentTick, people = here();
  HERDS.forEach((h, i) => {
    const s = herds[i], at = spot(h.at); if (!people.some((p) => away(p, h.at) < GRAZE) || !loaded(at)) { s.since = 0; return; }
    const all = dim().getEntities({ tags: [HERD + h.id] }); for (const e of all) if (Math.max(Math.abs(e.location.x - at.x), Math.abs(e.location.z - at.z)) > LEASH) e.teleport(at);
    s.since ||= now; if (now - s.since < WAIT || now < s.next) return; s.next = now + AGAIN;
    for (let k = all.length; k < h.n; k++) { const e = dim().spawnEntity(`minecraft:${h.kind}`, { ...at, x: at.x + (k % 3) - 1 }); e.addTag(HERD + h.id); }
  });
}
function talk(p, who) {
  const { hello, facts } = TALK[who.talk ?? who.look]; let n = talking.get(p.id)?.who === who.id ? talking.get(p.id).n : 0;
  const show = (text) => { talking.set(p.id, { who: who.id, n, open: true }); const form = new ActionFormData().title(who.name).body(text).button("Tell me more").button("Goodbye"); if (who.talk === "bush") form.button("Which animals have I seen?"); return form.show(p).then(({ selection }) => { n = (n + 1) % facts.length; talking.set(p.id, { who: who.id, n }); if (selection === 2 && p.isValid) return show(krugerList(p).join("\n")); if (selection === 0 && p.isValid) return show(facts[n]); }, () => talking.delete(p.id)); };
  return show(`${hello}\n\n${facts[n]}`);
}
const safely = (f) => (...a) => { try { f(...a); } catch (e) { console.warn(`[pimp] guides: ${e}`); } };
const meet = safely((p, e) => { const who = e?.typeId === TYPE && PEOPLE.find((q) => q.id === tagged(e, POST)); if (who && p?.typeId === "minecraft:player" && !talking.get(p.id)?.open) talk(p, who).catch((x) => console.warn(`[pimp] guides: ${x}`)); });
export function startGuides() {
  system.runInterval(safely(muster), 30); system.runInterval(safely(step), 1); system.runInterval(safely(graze), 40);
  world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => meet(player, target)); // a tap, or a poke
  world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => { meet(damagingEntity, hitEntity); system.runTimeout(() => { if (hitEntity.isValid && hitEntity.typeId === TYPE) hitEntity.getComponent("minecraft:health")?.resetToMaxValue(); }, 2); });
  world.afterEvents.playerLeave.subscribe(({ playerId }) => talking.delete(playerId));
}
