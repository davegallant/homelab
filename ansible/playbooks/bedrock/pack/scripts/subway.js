// The secret subway under the shared world: every position. Pure: no Minecraft imports, so worldgen/ can build and test it.
// Floor blocks are at FLOOR; rails and feet one above. Trains keep right: dir 1 runs in the order of the stations.
export const FLOOR = 12;
export const LINES = {
  red: { color: "red_concrete", corners: [[-102, -630], [-102, -85], [-300, -85]], stations: ["claw", "fuji", "bunker", "colosseum"] },
  blue: { color: "blue_concrete", corners: [[-46, -80], [500, -80]], stations: ["bunker", "cntower", "ranch", "chateau"] },
  yellow: { color: "yellow_concrete", corners: [[185, -60], [185, 190], [60, 190]], stations: ["ranch", "palace"] },
};
export const STATIONS = {
  bunker: { name: "Bunker Central", platforms: { red: { x: -102, z: -107, axis: "z" }, blue: { x: -46, z: -80, axis: "x" } } },
  claw: { name: "Crab Claw", platforms: { red: { x: -102, z: -630, axis: "z" } } },
  fuji: { name: "Mount Fuji", platforms: { red: { x: -102, z: -262, axis: "z" } } },
  colosseum: { name: "Colosseum", platforms: { red: { x: -300, z: -85, axis: "x" } } },
  cntower: { name: "CN Tower", platforms: { blue: { x: 62, z: -80, axis: "x" } } },
  ranch: { name: "Lon Lon Ranch", platforms: { blue: { x: 173, z: -80, axis: "x" }, yellow: { x: 185, z: -60, axis: "z" } } },
  chateau: { name: "Château Frontenac", platforms: { blue: { x: 500, z: -80, axis: "x" } } },
  palace: { name: "Buckingham Palace", platforms: { yellow: { x: 60, z: 190, axis: "x" } } },
};
export const HALL = { long: 12, wide: 5, high: 7 }; // inside: blocks each way from the centre, and height

const right = ([dx, dz]) => [-dz, dx], heading = ([a, b], [c, d]) => [Math.sign(c - a), Math.sign(d - b)];
// The middle of a line one block at a time: [x, z, heading]
function middle(id, dir) { const c = dir > 0 ? LINES[id].corners : [...LINES[id].corners].reverse(); return c.slice(1).map((q, i) => ({ from: c[i], to: q, way: heading(c[i], q) })); }
// The cells of one track, from the first stop's three rails to the last stop's
export function track(id, dir) {
  const legs = middle(id, dir), out = [];
  legs.forEach(({ from, to, way }, i) => {
    const r = right(way), before = legs[i - 1], after = legs[i + 1], a = from.map((v, k) => v + 2 * r[k] + (before ? 2 * right(before.way)[k] : -way[k])), b = to.map((v, k) => v + 2 * r[k] + (after ? 2 * right(after.way)[k] : way[k]));
    for (let [x, z] = a; ; x += way[0], z += way[1]) { if (!out.length || out.at(-1)[0] !== x || out.at(-1)[1] !== z) out.push([x, z]); if (x === b[0] && z === b[1]) break; }
  });
  return out;
}
// Which way a cart at x, z has to go to follow its track
const tracks = new Map();
export function onward(id, dir, x, z) {
  const k = `${id} ${dir}`, t = tracks.get(k) ?? tracks.set(k, track(id, dir)).get(k); let best = 0, d = Infinity;
  for (let i = 0; i < t.length - 1; i++) { const q = Math.hypot(t[i][0] + 0.5 - x, t[i][1] + 0.5 - z); if (q < d) { d = q; best = i; } }
  return [t[best + 1][0] - t[best][0], t[best + 1][1] - t[best][1]];
}
export const STOPS = Object.entries(LINES).flatMap(([line, { stations }]) => [1, -1].flatMap((dir) => (dir > 0 ? stations : [...stations].reverse()).map((station, i, all) => {
  const p = STATIONS[station].platforms[line], leg = middle(line, dir).find(({ from, to, way }) => (way[0] ? p.z === from[1] && (p.x - from[0]) * (p.x - to[0]) <= 0 : p.x === from[0] && (p.z - from[1]) * (p.z - to[1]) <= 0)), way = leg.way, r = right(way), last = i === all.length - 1;
  return { id: `${line}-${station}-${dir > 0 ? "out" : "back"}`, station, line, dir, way, rail: { x: p.x + 2 * r[0], y: FLOOR + 1, z: p.z + 2 * r[1] }, button: last ? undefined : { x: p.x + r[0], y: FLOOR + 3, z: p.z + r[1] }, last, next: all[i + 1], end: all.at(-1) };
})));
// Wall signs: the station's name on both long walls, twice. facing is the block state.
export const SIGNS = Object.entries(STATIONS).flatMap(([station, { platforms }]) => Object.entries(platforms).flatMap(([line, { x, z, axis }]) => [-1, 1].flatMap((s) => [-6, 6].map((o) => ({
  station, line, at: axis === "z" ? { x: x + s * HALL.wide, y: FLOOR + 3, z: z + o } : { x: x + o, y: FLOOR + 3, z: z + s * HALL.wide }, facing: axis === "z" ? (s < 0 ? 5 : 4) : s < 0 ? 3 : 2,
})))));
// Hidden ways out. Two blocks that match the floor open: the lift is a water column up, the drop a fall into deep water.
// The shaft's foot opens on side (1 south, -1 north) into ways: [x1, z1, x2, z2] of passage to the platform.
const hatch = (x, y, z, floor, side, button, ways) => ({ lift: { x, y, z }, drop: { x: x + 2, y, z }, floor, side, button: { x: x + 3, y: y + 1, z }, look: `${button}|facing_direction=1`, ways });
export const HATCHES = {
  bunker: hatch(-71, 67, -107, "polished_blackstone", 1, "polished_blackstone_button", [[-71, -105, -69, -105]]),
  claw: hatch(-103, 64, -651, "white_concrete", 1, "stone_button", [[-103, -649, -101, -643]]),
  fuji: hatch(-93, 67, -256, "stone_bricks", -1, "stone_button", [[-96, -260, -91, -258]]),
  colosseum: hatch(-305, 59, -110, "stone_bricks", 1, "stone_button", [[-305, -108, -303, -91]]),
  cntower: hatch(62, 64, -120, "smooth_stone", 1, "stone_button", [[62, -118, 64, -86]]),
  ranch: hatch(172, 64, -46, "spruce_planks", -1, "spruce_button", [[172, -74, 174, -48]]),
  chateau: hatch(510, 117, -62, "polished_andesite", -1, "stone_button", [[503, -66, 512, -64], [503, -74, 505, -67]]),
  palace: hatch(39, 70, 190, "polished_diorite", 1, "stone_button", [[39, 192, 47, 194]]),
  pyramid: hatch(-3184, 40, 2918, "sandstone", -1, "stone_button", [[-3184, 2902, -3182, 2916]]), // to the Shinkansen: shinkansen.js, as are the next ones
  machupicchu: hatch(555, 131, -688, "packed_mud", -1, "stone_button", [[555, -704, 557, -690]]),
  pisa: hatch(-1032, 69, -53, "polished_diorite", 1, "stone_button", [[-1032, -51, -1030, -46], [-1037, -48, -1033, -46]]),
  tajmahal: hatch(-927, 64, -74, "smooth_red_sandstone", -1, "stone_button", [[-927, -88, -925, -76]]),
  greatwall: hatch(-557, 129, -49, "polished_andesite", 1, "stone_button", [[-557, -47, -555, -42], [-562, -44, -558, -42]]),
  himeji: hatch(-647, 88, 322, "dark_oak_planks", -1, "stone_button", [[-647, 315, -645, 320], [-652, 315, -648, 317]]),
};
