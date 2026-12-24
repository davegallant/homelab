// Rides the subway and uses the hidden exits, one route a run: the one that starts where the player joins.
//   Rides:  lab.mjs act acts/subway.mjs -101.5 13 -630.5 (red out) | -299.5 13 -84.5 (red back) | -45.5 13 -79.5 (blue out)
//           500.5 13 -79.5 (blue back) | 185.5 13 -59.5 (yellow out) | 60.5 13 190.5 (yellow back)
//   Exits:  the passage at the foot of one, two blocks from the lift, as printed by: node lab/acts/subway-starts.mjs
import { ItemStack } from "@minecraft/server";
import { FLOOR, STOPS, STATIONS, HATCHES, SIGNS, LINES } from "./subway.js";
export default async ({ player, world, dim, wait, check, log }) => {
  const at = () => player.location, near = (x, z, d) => Math.hypot(at().x - x - 0.5, at().z - z - 0.5) < d, seat = () => player.getComponent("riding")?.entityRidingOn, carts = () => dim.getEntities({ type: "minecraft:minecart", tags: ["pimp:subway"] });
  world.gameRules.doDayLightCycle = false;
  const midnight = at().y < FLOOR + 5 && !Object.values(HATCHES).some((h) => Math.hypot(at().x - h.lift.x - 0.5, at().z - h.lift.z - 0.5 - 2 * h.side) < 2.5);
  world.setTimeOfDay(midnight ? 18000 : 6000); // rides at midnight; exits at noon, as monsters roam the land above
  const go = async (x, z, ticks = 100) => { for (; ticks > 0; ticks -= 2) { const dx = x - at().x, dz = z - at().z, d = Math.hypot(dx, dz); if (d < 0.25) break; player.move(dx / d, dz / d, Math.min(1, d)); await wait(2); } player.stopMoving(); return ticks > 0; };
  player.setGameMode("Survival"); await wait(60);
  const hatch = Object.entries(HATCHES).find(([, h]) => near(h.lift.x, h.lift.z + 2 * h.side, 2.5));
  if (hatch) {
    const [id, { lift: l, drop: d, button: b, side, floor }] = hatch, lid = (q) => dim.getBlock(q).typeId.slice(10);
    let wet = 0; for (let x = l.x - 1; x <= d.x + 1; x++) for (let k = 1; k <= 4; k++) if (/water/.test(dim.getBlock({ x, y: FLOOR + 1, z: l.z + side * k })?.typeId)) wet++; check(`${id}: no water on the floor`, wet === 0, wet);
    await go(l.x + 0.5, l.z + 0.5 + 2 * side); player.move(0, -side, 1); let t = 0; for (; t < 400 && at().y < l.y + 0.9; t += 2) { if (at().y < FLOOR + 3) player.move(0, -side, 1); else player.stopMoving(); await wait(2); }
    check(`${id}: the lift reaches the top`, at().y >= l.y + 0.9, `y ${at().y.toFixed(1)} after ${t / 20} s`);
    for (let k = 0; k < 40 && Math.floor(at().z) === l.z; k++) { player.move(0, side, 1); await wait(2); } player.stopMoving(); await wait(10);
    const out = at(); check(`${id}: they step out onto the floor`, Math.abs(out.y - l.y - 1) < 0.6, `${out.x.toFixed(1)} ${out.y.toFixed(1)} ${out.z.toFixed(1)}`);
    await wait(120); check(`${id}: the hatch closes and matches the floor`, lid(l) === floor && lid(d) === floor, `${lid(l)}, ${lid(d)}`);
    for (const q of [l, d]) dim.getBlock(q).setType("minecraft:air"); dim.spawnItem(new ItemStack("minecraft:stick"), { x: l.x + 0.5, y: l.y + 0.2, z: l.z + 0.5 }); await wait(10); check(`${id}: a hatch left open by a restart closes, also over a floating item`, lid(l) === floor && lid(d) === floor);
    await go(d.x + 0.5, out.z); check(`${id}: the button can be pressed`, player.interactWithBlock(b)); await wait(6); check(`${id}: it opens`, lid(d) === "air", lid(d));
    await go(d.x + 0.5, d.z + 0.5, 40); await wait(70); check(`${id}: the drop is safe`, player.getComponent("health").currentValue >= 20 && at().y < FLOOR + 2, `health ${player.getComponent("health").currentValue}, y ${at().y.toFixed(1)}`);
    for (let k = 0; k < 60 && Math.abs(at().z - d.z - 0.5) < 1.6; k++) { player.jump(); player.move(0, side, 1); await wait(2); } player.stopMoving(); check(`${id}: they climb out at the foot`, Math.abs(at().z - d.z - 0.5) >= 1.5 && at().y > FLOOR + 0.8, `${at().y.toFixed(1)} ${at().z.toFixed(1)}`);
    return;
  }
  // Find the first stop of the line that starts here
  const first = STOPS.filter((s) => s.button && !STOPS.some((q) => q.next === s.station && q.line === s.line && q.dir === s.dir)).find((s) => { const p = STATIONS[s.station].platforms[s.line]; return near(p.x, p.z, 3); });
  if (!first) return check("a route starts here", false);
  const halfway = at().x > 61.2; // 62.5 13 190.5 gets out halfway; 60.5 13 190.5 rides to the end
  const name = `${first.line} ${first.dir > 0 ? "out" : "back"}`, ride = STOPS.filter((s) => s.line === first.line && s.dir === first.dir);
  // A simulated player does not load the land ahead while it rides, as a real one does: keep the line loaded
  const land = LINES[first.line].corners.flatMap(([a, b], i, all) => { if (!i) return []; const [p, q] = all[i - 1], [x1, x2] = [Math.min(a, p) - 7, Math.max(a, p) + 7], [z1, z2] = [Math.min(b, q) - 7, Math.max(b, q) + 7], out = []; for (let x = x1; x <= x2; x += 144) for (let z = z1; z <= z2; z += 144) out.push([x, z, Math.min(x + 143, x2), Math.min(z + 143, z2)]); return out; });
  const missing = ([x1, z1, x2, z2]) => { let n = 0; for (let x = x1; ; x = Math.min(x + 16, x2)) { for (let z = z1; ; z = Math.min(z + 16, z2)) { if (!dim.isChunkLoaded({ x, y: 64, z })) n++; if (z === z2) break; } if (x === x2) return n; } };
  for (const [i, a] of land.entries()) for (let tries = 0; tries < 6; tries++) { if (tries) { dim.runCommand(`tickingarea remove ride${i}`); await wait(20); } dim.runCommand(`tickingarea add ${a[0]} 0 ${a[1]} ${a[2]} 0 ${a[3]} ride${i} true`); let k = 0; for (; k < 12 && missing(a); k++) await wait(10); if (!missing(a)) break; }
  check("the whole line is loaded", land.every((a) => !missing(a)), land.map(missing).join());
  const post = (s) => go(STATIONS[s.station].platforms[s.line].x + 0.5, STATIONS[s.station].platforms[s.line].z + 0.5);
  await post(first); check(`${name}: the button works`, player.interactWithBlock(first.button)); await wait(4); player.interactWithBlock(first.button); await wait(3);
  check(`${name}: pressing leaves the brake on`, dim.getBlock(first.rail)?.permutation.getState("rail_data_bit") === false); await wait(27);
  { const wolf = dim.spawnEntity("minecraft:wolf", { x: first.rail.x + 0.5, y: FLOOR + 1.5, z: first.rail.z + 0.5 }), c = carts()[0]; c?.getComponent("rideable").addRider(wolf); await wait(20); check(`${name}: an animal cannot take the cart`, c?.isValid && Math.hypot(c.location.x - first.rail.x - 0.5, c.location.z - first.rail.z - 0.5) < 2 && !c.getComponent("rideable").getRiders().length); if (wolf.isValid) wolf.remove(); }
  check(`${name}: two presses bring one cart`, carts().length === 1, carts().length);
  const sign = SIGNS.find((g) => g.station === first.station && g.line === first.line); check(`${name}: the sign has the name`, dim.getBlock(sign.at)?.getComponent("sign")?.getText()?.includes(STATIONS[first.station].name));
  const cart = carts()[0]; player.interactWithEntity(cart); await wait(6); check(`${name}: they can sit in it`, seat()?.id === cart?.id); if (!seat()) return;
  if (name === "yellow back" && halfway) { // get out halfway: the cart goes, the way is walkable, and the next cart gets past
    await wait(200); const lost = at(); { const l = seat().location; seat().getComponent("rideable").ejectRiders(); await wait(4); player.teleport({ x: l.x, y: FLOOR + 1, z: l.z }); } await wait(230); check(`${name}: an abandoned cart is cleared away`, carts().length === 0, carts().length);
    const z0 = at(), x = z0.x + 12; check(`${name}: they can walk on through the tunnel`, await go(x, 190.5, 200), `${lost.x.toFixed(1)} ${lost.z.toFixed(1)} to ${at().x.toFixed(1)} ${at().y.toFixed(1)} ${at().z.toFixed(1)}, seated ${!!seat()}, from ${z0.x.toFixed(1)}`); return;
  }
  for (const s of ride.slice(1)) {
    const t0 = Date.now(); let still = 0, prev = { x: 1e9, z: 0 }; await wait(40); for (let t = 0; t < 1500 && still < 5; t += 4) { await wait(4); const l = cart.location; still = Math.hypot(l.x - prev.x, l.z - prev.z) < 0.02 ? still + 1 : 0; prev = l; }
    const ok = Math.hypot(cart.location.x - s.rail.x - 0.5, cart.location.z - s.rail.z - 0.5) < 2; check(`${name}: stops at ${STATIONS[s.station].name}`, ok, `${cart.location.x.toFixed(1)} ${cart.location.z.toFixed(1)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (!ok) { const l = cart.location, see = []; for (let k = -3; k <= 3; k++) for (const [i, j] of [[k, 0], [0, k]]) { const b = dim.getBlock({ x: l.x + i, y: FLOOR + 1, z: l.z + j }); if (/rail/.test(b?.typeId)) see.push(`${b.x},${b.z} ${b.typeId.slice(10)} ${JSON.stringify(b.permutation.getAllStates())}`); } log(see.join("\n  ")); await wait(100); log(`5 s later: ${cart.location.x.toFixed(1)} ${cart.location.z.toFixed(1)}`); return; }
    if (!s.last) { check(`${name}: the button can be pressed from the seat`, player.interactWithBlock(s.button)); await wait(4); }
  }
  seat()?.getComponent("rideable").ejectRiders(); await wait(230); check(`${name}: the empty cart is gone`, carts().length === 0, carts().length);
  const mobs = dim.getEntities({ families: ["monster"], location: at(), maxDistance: 24 }).filter((e) => e.location.y < FLOOR + 9 && e.location.y >= FLOOR); check(`${name}: no monsters in the station`, mobs.length === 0, mobs.map((m) => m.typeId).join());
};
