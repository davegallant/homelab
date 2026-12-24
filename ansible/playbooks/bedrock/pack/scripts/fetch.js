// Fetch: use a stick, and your own dog brings it back. The rules only. Pure: no Minecraft imports. Times are in ticks.
export const REACH = 14, TIRED = { out: 240, back: 300 }, WATCH = 12;
// How the stick flies: along the view, and never straight down or up. About ten blocks far, as a dog further off is called back by the game
export function toss({ x, y, z }) { const h = Math.hypot(x, z) || 1, f = 0.55 * Math.max(0.5, Math.min(1, h)); return { x: (x / h) * f, y: 0.22 + 0.2 * Math.max(-0.5, Math.min(1, y)), z: (z / h) * f }; }
// The dog that runs: their own one that is nearest. A dog that stands is never further from its owner than REACH. A dog whose owner is not known (tamed before this add-on) plays with whoever throws, one of somebody else never does.
// dogs: { id, owner, tamed, sitting, busy, leashed, far }
export function choose(dogs, me) {
  const can = dogs.filter((d) => d.tamed && !d.sitting && !d.busy && !d.leashed && d.far <= REACH && (d.owner === undefined || d.owner === me));
  return can.sort((a, b) => (b.owner === me) - (a.owner === me) || a.far - b.far)[0];
}
// Whether a dog sits. The game does not tell add-ons, so: its owner's touch makes it sit or stand up, and a dog that walks by itself stands, whatever was thought before
export const TREAT = /beef|porkchop|chicken|mutton|rabbit|cod|salmon|tropical_fish|rotten_flesh|bone|_dye|wolf_armor|shears|lead|name_tag|scute|spawn_egg|nether_star/;
export const sits = (was, { touch, item, moved }) => (moved > 0.4 ? false : touch && !TREAT.test(item ?? "") ? !was : was);
// One step towards the target: the push for this tick, on top of the speed v it has, and where it looks. Hops when something holds it back
const SPEED = 0.36, GRIP = 0.35;
export function run(l, v, to, { ground, wet, still }) {
  const dx = to.x - l.x, dz = to.z - l.z, d = Math.hypot(dx, dz) || 1, s = Math.min(SPEED, d * 0.3), lim = (n) => Math.max(-GRIP, Math.min(GRIP, n)), hop = ground && (still > 3 || (to.y - l.y > 0.6 && d < 1.6));
  return { push: { x: lim((dx / d) * s - v.x), y: hop ? 0.45 : wet ? 0.07 : 0, z: lim((dz / d) * s - v.z) }, yaw: (Math.atan2(-dx, dz) * 180) / Math.PI, dir: { x: dx / d, z: dz / d }, far: Math.hypot(dx, dz, to.y - l.y) };
}
// What comes next. leg: "out" to the stick, "back" to the owner. "home" brings the stick, "lost" is the end without one, "tired" gives the stick back another way
export function next({ leg, far, stick, owner, dog, ticks, stuck }) {
  if (!dog || !owner) return "tired"; if (!stick) return "lost";
  if (leg === "out") return ticks < WATCH ? "run" : far < 1.4 ? "pick" : ticks > TIRED.out || stuck ? "tired" : "run";
  return far < 2.2 ? "home" : ticks > TIRED.back || stuck ? "tired" : "run";
}
