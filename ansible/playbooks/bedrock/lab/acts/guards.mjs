// The King's Guard turn out, one to a post, and keep marching: lab.mjs act acts/guards.mjs 90.5 71 113.5
export default async ({ dim, wait, check }) => {
  await wait(200); const all = () => dim.getEntities({ type: "pimp:guard" }), first = new Map(all().map((e) => [e.id, e.location]));
  check("18 guards on parade", first.size === 18, `${first.size}`);
  const low = all().filter((e) => Math.abs(e.location.y - 71) > 0.1).length; check("all on the ground", !low, `${low} not`);
  const path = new Map(); let jump = 0;
  for (let t = 0; t < 400; t += 5) { await wait(5); for (const e of all()) { const l = e.location, p = path.get(e.id); if (p) { const d = Math.hypot(l.x - p.l.x, l.z - p.l.z); jump = Math.max(jump, d); p.sum += d; p.l = l; } else path.set(e.id, { l, sum: 0 }); } }
  const moved = [...path.values()].filter((p) => p.sum > 5).length; check("at least 12 of them marched", moved >= 12, `${moved}`); check("no jumps", jump < 1.5, jump.toFixed(2)); check("still 18", all().length === 18, `${all().length}`);
  const e = all()[0]; for (let i = 0; i < 8; i++) { e.applyDamage(9, { cause: "entityAttack" }); await wait(12); } check("cannot be killed", e.isValid, `${e.isValid && e.getComponent("health")?.currentValue} health`); check("wearing their march", all().some((q) => q.getProperty("pimp:march")));
};
