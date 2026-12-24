// Niagara Falls in a gorge that was there: a lake below a plateau south-west of Himeji. The Horseshoe Falls and the American Falls come over
// the cliff in the east; the promenade, the Skylon Tower and the dock are on the Canadian side in the south-west. World coordinates.
// The water is real, but it falls without ever spreading: every falling block has water below it, so nothing keeps moving on the server.
import { site, survey, hash, noise } from "./grid.mjs";
import { TOPW, POOL, BEND, smallEdge, inBend, isle, edge, pool, river } from "../pack/scripts/niagara.js";
import { HATCHES } from "../pack/scripts/hatches.js";
export const SITE = { x1: -724, z1: 598, x2: -510, z2: 746 }, LOW = 52, HIGH = 168, G = 111, BED = 55; // G: the ground of the promenade and the plateau
export const FALL = "water|liquid_depth=9";
const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const TURN = { e: 0, w: 1, s: 2, n: 3 }, stairs = (id, d) => `${id}_stairs|weirdo_direction=${TURN[d]},upside_down_bit=false`, STAND = "lantern|hanging=false", HANG = "lantern|hanging=true", leaf = (k) => `${k}_leaves|persistent_bit=true`, RAIL = "iron_bars";

/* ---- The plan. Where there is water is in pack/scripts/niagara.js ---- */
export { pool, river };
export const ROCK = { x1: -606, z1: 695, x2: -580, z2: 724 }; // Table Rock: the lookout beside the Horseshoe Falls
export const LEDGE = { x1: -621, z1: 696, x2: -607, z2: 702, y: 65 }; // a shelf at the foot of the falls: the tunnel comes out there
const WALK = [[-717, 693], [-694, 704], [-672, 712], [-652, 718]], BRIDGE = { x1: -651, x2: -607, z1: 716, z2: 720 };
const toWalk = (x, z) => { let best = [1e9]; for (let i = 0; i < 3; i++) { const [a, b] = WALK[i], [c, d] = WALK[i + 1], t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)), u = x - a - t * (c - a), v = z - b - t * (d - b), s = Math.hypot(u, v) * Math.sign((c - a) * v - (d - b) * u || 1); if (Math.abs(s) < Math.abs(best[0])) best = [s]; } return best[0]; }; // blocks from the promenade's middle, positive away from the falls
export const FLIGHT = { x1: -684, x2: -682, z: 705 }; // the stairs from the promenade down to the dock, one block down for each block north
export const PIER = { x1: -692, z1: 645, x2: -674, z2: 657 };
export const HOUSES = [{ x1: -721, z1: 722, x2: -712, z2: 732, wall: "red_terracotta", roof: "dark_oak", kind: "snacks" }, { x1: -709, z1: 721, x2: -698, z2: 733, wall: "light_blue_terracotta", roof: "spruce", kind: "tickets" }, { x1: -695, z1: 723, x2: -686, z2: 733, wall: "yellow_terracotta", roof: "dark_oak", kind: "shop" }, { x1: -683, z1: 725, x2: -674, z2: 735, wall: "white_terracotta", roof: "spruce", kind: "inn" }];
export const TOWER = { x: -660, z: 733, pod: 150 }; // Skylon
// The tunnel behind the Horseshoe Falls: its floor is at DEEP, seven blocks behind the water
export const DEEP = 66, SHAFT = { x: -590, z: 708 }, HOUSE = { x1: -596, z1: 702, x2: -584, z2: 714 };
const bend = (grow) => (x, z) => { const u = (x - BEND.x) / (BEND.deep + grow), v = Math.abs(z - BEND.z) / (BEND.half + grow); return x >= BEND.x && u ** 2.6 + v ** 2.6 < 1; };
const [B5, B9] = [bend(5), bend(9)];
export const tube = (x, z) => x >= -601 && z >= 646 && B9(x, z) && !B5(x, z); // from the north wall round to the shaft
export const VIEW = { x: BEND.x + BEND.deep + 6, z: BEND.z }; // the viewing place
const WINDOWS = [[-0.95, 1], [-0.5, 1], [0, 2], [0.5, 1], [0.95, 1]]; // [angle from the middle, half its width]

let made;
export function niagara() {
  if (made) return made;
  const { put, get, done } = site([SITE.x1, LOW, SITE.z1], [SITE.x2, HIGH, SITE.z2]), { ground, wet } = survey("niagara");
  const rock = (x, y, z) => { const n = noise(x + y, z - y, 7, 5), top = y + 3 * noise(x, z, 9, 2); return top > 104 ? (n < 0.4 ? "andesite" : "stone") : top > 96 ? (n < 0.5 ? "stone" : "calcite") : top > 84 ? (n < 0.45 ? "tuff" : "andesite") : n < 0.4 ? "tuff" : "stone"; };
  const fill = (x, z, a, b) => { for (let y = a; y <= b; y++) put(x, y, z, rock(x, y, z)); }, clear = (x, z, a, b) => { for (let y = a; y <= b; y++) if (y <= HIGH) put(x, y, z, "air"); };
  const all = (f) => { for (let z = SITE.z1; z <= SITE.z2; z++) for (let x = SITE.x1; x <= SITE.x2; x++) f(x, z); };
  // Land raised or cut to a height, with what grew there taken away
  const level = (x, z, h, top) => { const g = ground(x, z), w = wet(x, z); if (g < h) fill(x, z, w ? BED + 1 : Math.max(LOW, g - 1), h - 1); put(x, h, z, top); if (h > LOW + 3) for (let y = h - 1; y >= h - 3; y--) if (y <= g) put(x, y, z, y > h - 3 && top === "grass_block" ? "dirt" : rock(x, y, z)); clear(x, z, h + 1, Math.max(g, h) + 24); };

  // The gorge: open water at the foot of the falls, and firm walls round it, whatever caves lie behind them
  const deep = new Set(), key = (x, z) => x * 4096 + z; all((x, z) => { if (pool(x, z)) deep.add(key(x, z)); });
  const shelf = (x, z) => x >= LEDGE.x1 && x <= LEDGE.x2 && z >= LEDGE.z1 && z <= LEDGE.z2;
  all((x, z) => {
    const g = ground(x, z); if (deep.has(key(x, z))) { for (let y = BED - 1; y <= BED; y++) put(x, y, z, y === BED && noise(x, z, 5, 3) < 0.5 ? "gravel" : "stone"); for (let y = BED + 1; y <= POOL; y++) put(x, y, z, "water"); clear(x, z, POOL + 1, Math.max(g, G) + 24); return; }
    let by = false; for (let i = -2; i <= 2 && !by; i++) for (let j = -2; j <= 2 && !by; j++) if (deep.has(key(x + i, z + j))) by = true;
    if (by && !wet(x, z)) for (let y = BED - 1; y < g; y++) put(x, y, z, rock(x, y, z));
  });
  // The river and its banks
  const bank = (x, z) => { for (let r = 1; r <= 7; r++) for (const [i, j] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (river(Math.round(x + i), Math.round(z + j))) return r; return 0; };
  const brink = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => deep.has(key(x + i, z + j)));
  all((x, z) => {
    if (deep.has(key(x, z)) || shelf(x, z)) return; const g = ground(x, z);
    if (river(x, z)) { const lip = brink(x, z), b = lip || (x < -585 && hash(x, z, 4) < 0.1) ? TOPW - 1 : TOPW - 2, stone = !lip && x < -570 && hash(x, z, 8) < 0.035;
      const near = [-2, -1, 0, 1, 2].some((i) => [-2, -1, 0, 1, 2].some((j) => deep.has(key(x + i, z + j)))); fill(x, z, near ? BED - 1 : Math.min(b - 2, Math.max(LOW, g - 1)), b); for (let y = b + 1; y <= TOPW; y++) put(x, y, z, stone && y === TOPW ? "mossy_cobblestone" : "water"); clear(x, z, TOPW + 1, Math.max(g, G) + 24); return; }
    if (isle(x, z) || (x >= edge(z) && bank(x, z)) || (x >= -609 && x <= -574 && z >= 627 && z < 641)) { const r = isle(x, z) ? 0 : bank(x, z), h = r > 3 && g > G ? Math.round(lerp(G, g, (r - 3) / 5)) : r > 3 && g < G - 1 ? Math.round(lerp(G - 1, g, (r - 3) / 5)) : r ? G - 1 + (r > 1 ? 1 : 0) : G - (hash(x, z, 6) < 0.2 ? 1 : 0) + (noise(x, z, 6, 7) > 0.6 ? 1 : 0); if (h !== g || r <= 3) level(x, z, h, "grass_block"); }
  });
  // Behind falling water the rock is white with foam, so that the falls shine from afar. The lamps under the edge also keep it from freezing: winters are cold here
  all((x, z) => { if (deep.has(key(x, z)) || !river(x, z) || !brink(x, z)) return; for (let y = POOL - 1; y < TOPW; y++) { const n = noise(x + z, y / 5, 2.2, 9); put(x, y, z, y === TOPW - 1 && (x + z * 2) % 5 === 0 ? "sea_lantern" : y > TOPW - 5 ? (n < 0.5 ? "light_blue_concrete" : "packed_ice") : n < 0.62 ? "white_concrete" : n < 0.8 ? "snow" : "packed_ice"); } });
  // Fallen rocks below the American Falls, clear of the water that comes down
  for (let i = 0; i < 26; i++) { const x = Math.round(-616 + 7 * hash(i, 1, 21)), z = Math.round(605 + 21 * hash(i, 2, 21)), r = 1 + 1.4 * hash(i, 3, 21); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = BED + 1; y <= POOL + 3; y++) if (Math.hypot(a, b, Math.max(0, y - POOL) * 1.2) <= r && deep.has(key(x + a, z + b)) && x + a <= smallEdge(z + b) - 5) put(x + a, y, z + b, hash(x + a, z + b, y) < 0.3 ? "mossy_cobblestone" : "cobblestone"); }

  tableRock(); promenade(); flightAndPier(); bridge(); for (const h of HOUSES) house(h); skylon(); behind(); trees(); railings();
  const out = done(), falls = [];
  // The lake's boxes hold nothing but water: they come last, when every wall stands, and must not run through rocks and signs
  { const wat = new Set(), k = (x, y, z) => (y * 4096 + z) * 4096 + x + 2048; for (let y = LOW; y <= HIGH; y++) all((x, z) => { if (get(x, y, z) === "water") wat.add(k(x, y, z)); }); out.boxes = out.boxes.filter((q) => q[6] !== "water");
    for (let y = LOW; y <= HIGH; y++) all((x, z) => { if (!wat.has(k(x, y, z))) return; const full = (a, b, c, d, e, f) => { for (let q = b; q <= e; q++) for (let w = c; w <= f; w++) for (let u = a; u <= d; u++) if (!wat.has(k(u, q, w))) return false; return true; }; let x2 = x, y2 = y, z2 = z; while (x2 - x < 60 && full(x2 + 1, y, z, x2 + 1, y, z)) x2++; while (z2 - z < 60 && full(x, y, z2 + 1, x2, y, z2 + 1)) z2++; while (full(x, y2 + 1, z, x2, y2 + 1, z2) && y2 - y < 7) y2++; if (x2 === x && z2 === z) while (full(x, y2 + 1, z, x, y2 + 1, z)) y2++;
      for (let q = y; q <= y2; q++) for (let w = z; w <= z2; w++) for (let u = x; u <= x2; u++) wat.delete(k(u, q, w)); out.boxes.push([x, y, z, x2, y2, z2, "water"]); }); }
   all((x, z) => { if (deep.has(key(x, z)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => river(x + i, z + j) && !deep.has(key(x + i, z + j)))) falls.push([x, z]); });
  // The falling water itself, after the river and the pool: placed whole, so that it does not have to run down first
  const taken = new Set(), at = new Set(falls.map(([x, z]) => `${x},${z}`)); for (const [x, z] of falls) { if (taken.has(`${x},${z}`)) continue; let x2 = x; while (at.has(`${x2 + 1},${z}`)) x2++; let z2 = z; if (x2 === x) while (at.has(`${x},${z2 + 1}`) && !at.has(`${x - 1},${z2 + 1}`) && !at.has(`${x + 1},${z2 + 1}`)) z2++; for (let a = x; a <= x2; a++) for (let b = z; b <= z2; b++) taken.add(`${a},${b}`); out.boxes.push([x, POOL + 1, z, x2, TOPW - 1, z2, FALL]); }
  return (made = { name: "Niagara Falls", view: [-690.5, G + 1, 706.5], look: [-600, 88, 645], falls, ...out });

  /* ---- Table Rock and the house over the tunnel ---- */
  function tableRock() {
    for (let z = LEDGE.z1; z <= LEDGE.z2; z++) for (let x = LEDGE.x1; x <= LEDGE.x2; x++) { fill(x, z, BED - 1, LEDGE.y - 1); put(x, LEDGE.y, z, "polished_andesite"); clear(x, z, LEDGE.y + 1, G + 24); if (x === LEDGE.x1 || z === LEDGE.z1 || (z === LEDGE.z2 && x < -616)) put(x, LEDGE.y + 1, z, RAIL); }
    for (let z = LEDGE.z2 + 1; z <= LEDGE.z2 + 2; z++) for (let x = LEDGE.x1 - 1; x <= LEDGE.x2; x++) if (ground(x, z) > LEDGE.y && !wet(x, z)) fill(x, z, BED - 1, ground(x, z) - 1);
    for (let z = ROCK.z1; z <= ROCK.z2; z++) for (let x = ROCK.x1; x <= ROCK.x2; x++) { if (deep.has(key(x, z)) || river(x, z)) continue; level(x, z, G, (x + z) % 7 === 0 ? "polished_diorite" : "smooth_stone"); fill(x, z, BED - 1, G - 1); }
    const out2 = (x, z) => deep.has(key(x, z)) || river(x, z) || shelf(x, z) || x < ROCK.x1; // a rail wherever it goes down, but for the bridge
    for (let z = ROCK.z1; z <= ROCK.z2; z++) for (let x = ROCK.x1; x <= ROCK.x2; x++) if (get(x, G, z) && !river(x, z) && !deep.has(key(x, z)) && ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => out2(x + i, z + j)) || z === ROCK.z2) && !(x === ROCK.x1 && z >= BRIDGE.z1 && z <= BRIDGE.z2)) put(x, G + 1, z, RAIL);
    for (const [x, z] of [[-603, 698], [-586, 699], [-603, 713], [-603, 723], [-585, 722]]) lamp(x, z);
    for (const z of [702, 706, 710]) put(-603, G + 1, z, stairs("spruce", "e"));
    const { x1, z1, x2, z2 } = HOUSE; for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const ex = x === x1 || x === x2, ez = z === z1 || z === z2, k = ex ? z - z1 : x - x1; for (let y = G + 1; y <= G + 6; y++) put(x, y, z, y === G + 6 ? "smooth_stone" : ex && ez ? "stone_bricks" : ex || ez ? (y === G + 1 || y === G + 5 || k % 4 === 0 ? "stone_bricks" : "glass") : "air"); if (ex || ez) put(x, G + 7, z, "stone_brick_wall"); }
    for (const z of [707, 708, 709]) for (let y = G + 1; y <= G + 3; y++) put(x1, y, z, "air"); put(x1 - 1, G + 4, 708, "light_blue_concrete"); for (const [x, z] of [[-595, 703], [-595, 713], [-585, 703], [-585, 713]]) put(x, G + 5, z, HANG);
  }
  function lamp(x, z) { put(x, G + 1, z, "stone_brick_wall"); put(x, G + 2, z, "stone_brick_wall"); put(x, G + 3, z, STAND); }

  /* ---- Down behind the falls ---- */
  function behind() {
    const { x: X, z: Z } = SHAFT, R = 4; // stairs two wide round a lift
    for (let y = DEEP - 2; y < G; y++) for (let a = -R - 1; a <= R + 1; a++) for (let b = -R - 1; b <= R + 1; b++) { const m = Math.max(Math.abs(a), Math.abs(b)); put(X + a, y, Z + b, m > R || y <= DEEP ? "stone_bricks" : m <= 1 ? (a || b ? "glass" : "water") : "air"); }
    // The ring of steps between the lift and the wall: twelve blocks to a side of four, three wide lanes 2..4
    const ring = []; for (let i = -3; i < 3; i++) ring.push([i, -3, "e"]); for (let i = -3; i < 3; i++) ring.push([3, i, "s"]); for (let i = 3; i > -3; i--) ring.push([i, 3, "w"]); for (let i = 3; i > -3; i--) ring.push([-3, i, "n"]);
    const lane = ([i, j, d]) => { const ax = d === "e" || d === "w"; return [-1, 0, 1].map((q) => (ax ? [i, j + q] : [i + q, j])); }, away = { e: "w", w: "e", s: "n", n: "s" };
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) put(X + a, G, Z + b, "polished_andesite"); for (const n of [2, 3, 4, 5]) for (const [a, b] of lane(ring[n])) put(X + a, G, Z + b, "air"); // the floor of the house is open over the first steps
    let h = G, n = 1; const slab = []; while (h > DEEP) { const [i, j, d] = ring[n % 24], turn = n % 6 === 0; if (turn) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) slab.push([i + a, h, j + b, "stone_bricks"]); } else if (n % 6 !== 1 && n % 6 !== 5) { for (const [a, b] of lane([i, j, d])) slab.push([a, h, b, stairs("stone_brick", away[d])]); h--; } n++; }
    for (const [a, y, b, m] of slab) put(X + a, y, Z + b, m);
    put(X, DEEP, Z, "soul_sand"); for (let y = DEEP + 1; y <= G; y++) put(X, y, Z, "water"); for (const y of [DEEP + 1, DEEP + 2]) put(X, y, Z - 1, "wall_sign|facing_direction=5"); // the lift's door; the signs hold the water back
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) { put(X + a, G, Z + b, "stone_bricks"); put(X + a, G + 1, Z + b, "air"); }
    for (let y = DEEP + 8; y < G; y += 8) for (const [a, b] of [[-5, 0], [5, 0]]) put(X + a, y, Z + b, "sea_lantern");
    // The gallery, lined with stone and lit from its floor
    const open = new Set(); all((x, z) => { if (tube(x, z)) open.add(key(x, z)); if (Math.hypot(x - VIEW.x, z - VIEW.z) < 5 && !inBend(x - 5, z)) open.add(key(x, z)); }); for (let z = 696; z <= 703; z++) for (let x = X - 1; x <= X + 1; x++) open.add(key(x, z)); for (let x = -607; x <= -598; x++) for (let z = 697; z <= 699; z++) open.add(key(x, z)); for (let x = -601; x <= X; x++) for (let z = 697; z <= 699; z++) open.add(key(x, z));
    const hole = new Set(); for (const [a, w] of WINDOWS) for (let q = -w; q <= w; q++) for (let r = 0; r <= 16; r += 0.5) { const c = Math.cos(a), s = Math.sin(a), x = Math.round(BEND.x + 4 + (BEND.deep - 6 + r) * c - q * s), z = Math.round(BEND.z + (BEND.half - 3 + r) * s + q * c); if (!inBend(x, z) && !open.has(key(x, z)) && B9(x, z)) hole.add(key(x, z)); }
    const free = (x, z) => open.has(key(x, z)) || hole.has(key(x, z)); let n2 = 0;
    all((x, z) => { if (x < -607 || inBend(x, z)) return; if (free(x, z)) return; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (free(x + i, z + j)) { if (shelf(x, z) || (Math.abs(x - X) <= R + 1 && Math.abs(z - Z) <= R + 1) || (river(x, z) && brink(x, z))) return; for (let y = DEEP - 1; y <= DEEP + 5; y++) put(x, y, z, noise(x + z, y, 3, 11) < 0.35 ? "mossy_stone_bricks" : "stone_bricks"); return; } });
    all((x, z) => { if (!free(x, z)) return; if (shelf(x, z)) return; const win = !open.has(key(x, z)); put(x, DEEP - 1, z, "stone_bricks"); put(x, DEEP, z, win ? "stone_bricks" : (x * 3 + z * 5) % 23 === 0 ? "sea_lantern" : "polished_andesite"); for (let y = DEEP + 1; y <= DEEP + 4; y++) put(x, y, z, win && (y === DEEP + 1 || y === DEEP + 4) ? "stone_bricks" : y === DEEP + 4 ? "stone_bricks" : "air"); put(x, DEEP + 5, z, "stone_bricks"); if (win && river(x, z) && brink(x, z)) for (const y of [DEEP + 2, DEEP + 3]) put(x, y, z, "glass"); n2++; });
    for (let z = 697; z <= 699; z++) for (let y = DEEP + 1; y <= DEEP + 3; y++) for (let x = -607; x <= -602; x++) put(x, y, z, "air"); // out onto the ledge
    for (let y = DEEP + 1; y <= DEEP + 3; y++) for (let x = X - 1; x <= X + 1; x++) for (let z = Z - R - 1; z <= Z - R; z++) put(x, y, z, "air");
    for (let z = 697; z <= 699; z++) put(-608, LEDGE.y, z, "polished_andesite"), put(-607, LEDGE.y + 1, z, stairs("andesite", "e"));
  }

  /* ---- The Canadian side ---- */
  function promenade() {
    all((x, z) => { const s = toWalk(x, z), g = ground(x, z); if (x > -648 || x < SITE.x1 + 1 || s < -6) return; const back = Math.max(0, x > -652 ? (x + 652) : 0, z - 738), y = back ? Math.round(lerp(G, g, smooth(back / 8))) : G; if (s <= 4) { if (s < -4.6) return; level(x, z, G, Math.abs(s) > 3.4 ? "stone_bricks" : (Math.floor(x / 3) + Math.floor(z / 3)) % 2 ? "smooth_stone" : "polished_andesite"); } else if (y !== g || !back) level(x, z, y, "grass_block"); });
    // The rail on the side of the falls
    all((x, z) => { if (x > -651 || toWalk(x, z) > 0 || !get(x, G, z) || get(x, G + 1, z) !== "air" || !/smooth_stone|brick|andesite/.test(get(x, G, z))) return; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => { const s = toWalk(x + i, z + j); return s < -4.6; })) put(x, G + 1, z, RAIL); });
    for (const [x, z] of [[-712, 700], [-701, 705], [-690, 710], [-676, 715], [-664, 719]]) { lamp(x, z); } for (const [x, z] of [[-706, 702], [-696, 707], [-670, 716]]) for (const i of [0, 1]) put(x + i, G + 1, z, stairs("spruce", "s"));
    for (const h of HOUSES) { const m = (h.x1 + h.x2) >> 1; for (let z = 700; z < h.z1; z++) for (let x = m; x <= m + 1; x++) if (toWalk(x, z) > 3.4 && get(x, G, z) === "grass_block") put(x, G, z, "smooth_stone"); }
    for (let i = 0; i < 40; i++) { const x = Math.round(-720 + 64 * hash(i, 1, 31)), z = Math.round(706 + 16 * hash(i, 2, 31)); if (get(x, G, z) === "grass_block" && get(x, G + 1, z) === "air") put(x, G + 1, z, ["red_tulip", "poppy", "oxeye_daisy", "allium"][i % 4]); }
  }
  function flightAndPier() {
    for (let k = 0; k <= 48; k++) { const z = FLIGHT.z - k, y = G - k, end = k === 48; for (let x = FLIGHT.x1 - 1; x <= FLIGHT.x2 + 1; x++) { const side = x < FLIGHT.x1 || x > FLIGHT.x2, g = ground(x, z); fill(x, z, wet(x, z) ? BED + 1 : Math.max(LOW, Math.min(g, y) - 2), y - 1); put(x, y, z, side ? "stone_bricks" : !k || end ? "stone_bricks" : stairs("stone_brick", "s")); if (k > 0 || !side) clear(x, z, y + 1, Math.max(y + 4, g + 1)); if (side) { put(x, y + 1, z, "stone_brick_wall"); if (k % 8 === 4) put(x, y + 2, z, STAND); } } 
      for (const x of [FLIGHT.x1 - 2, FLIGHT.x2 + 2]) { const g = ground(x, z); if (k > 5 && g > y + 1 && !wet(x, z)) fill(x, z, y - 1, g - 1); } }
    const { x1, z1, x2, z2 } = PIER, F = POOL + 1; for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const out = x === x1 || x === x2 || z === z1; put(x, F, z, out ? "spruce_planks" : "stripped_spruce_log|pillar_axis=x"); clear(x, z, F + 1, Math.max(F + 6, ground(x, z) + 1)); if ((x - x1) % 6 === 0 && (z - z1) % 6 === 0) for (let y = BED + 1; y < F; y++) put(x, y, z, "spruce_log|pillar_axis=y"); if ((out || z === z2) && !(z === z2 && x >= FLIGHT.x1 && x <= FLIGHT.x2) && !(z === z1 && Math.abs(x + 683) <= 3)) put(x, F + 1, z, "spruce_fence"); }
    for (const [x, z] of [[x1, z1], [x2, z1], [x1, z2], [x2, z2], [-687, z1], [-679, z1]]) put(x, F + 2, z, STAND);
    for (let x = -691; x <= -687; x++) for (let z = 652; z <= 656; z++) { const w = x === -691 || x === -687 || z === 652 || z === 656; for (let y = F + 1; y <= F + 4; y++) put(x, y, z, y === F + 4 ? "blue_wool" : w ? (x === -687 && z === 654 && y < F + 3 ? "air" : y === F + 2 && (x === -689 || z === 654) ? "glass" : "white_concrete") : "air"); } put(-690, F + 1, 653, "barrel|facing_direction=1"); put(-689, F + 3, 654, HANG);
  }
  function bridge() { // a steel arch, like the Rainbow Bridge
    const { x1, x2, z1, z2 } = BRIDGE, m = (x1 + x2) / 2, half = (x2 - x1) / 2 + 1; for (let x = x1; x <= x2; x++) for (let z = z1 - 1; z <= z2 + 1; z++) { const rim = z < z1 || z > z2; put(x, G, z, rim ? "smooth_stone" : "gray_concrete"); put(x, G - 1, z, rim ? "light_gray_concrete" : "stone_bricks"); for (let y = G + 1; y <= G + 6; y++) put(x, y, z, "air"); if (rim) { put(x, G + 1, z, RAIL); if ((x - x1) % 11 === 5) { put(x, G + 1, z, "stone_brick_wall"); put(x, G + 2, z, STAND); } } if (!rim && z === (z1 + z2) / 2 && x % 4 < 0 && x % 4 !== -1) put(x, G, z, "yellow_concrete");
      if (rim) { const a = Math.round(G - 3 - 20 * ((x - m) / half) ** 2), b = Math.round(G - 3 - 20 * ((Math.abs(x - m) + 1) / half) ** 2); for (let y = Math.min(a, b); y <= a; y++) if (!get(x, y, z) || get(x, y, z) === "air") put(x, y, z, "light_gray_concrete"); if ((x - x1) % 4 === 0) for (let y = a + 1; y < G - 1; y++) put(x, y, z, "light_gray_concrete"); } }
    for (const x of [x1 - 1, x1, x2, x2 + 1]) for (let z = z1 - 1; z <= z2 + 1; z++) { const g = ground(x, z); for (let y = Math.max(LOW, Math.min(g, 86)); y < G - 1; y++) if (!wet(x, z) && y > g - 2) put(x, y, z, "stone_bricks"); }
  }
  function house({ x1, z1, x2, z2, wall, roof, kind }) { // the door is in the north, towards the falls
    const mid = (x1 + x2) >> 1, W = (x2 - x1) / 2; for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) { const ex = x === x1 || x === x2, ez = z === z1 || z === z2, k = ex ? z - z1 : x - x1; put(x, G, z, ex || ez ? "stone_bricks" : kind === "tickets" ? "polished_andesite" : `${roof}_planks`); for (let y = G + 1; y <= G + 4; y++) put(x, y, z, ex && ez ? `stripped_${roof}_log|pillar_axis=y` : ex || ez ? ((y === G + 2 || y === G + 3) && k % 3 !== 0 ? "glass" : wall) : "air"); }
    for (let x = x1 - 1; x <= x2 + 1; x++) { const d = Math.min(x - x1 + 1, x2 + 1 - x), top = Math.floor(W + 1); for (let z = z1 - 1; z <= z2 + 1; z++) { const y = G + 4 + d, w = x < (x1 + x2) / 2; put(x, y, z, x >= x1 && x <= x2 || d === 0 ? stairs(roof, w ? "e" : "w") : stairs(roof, w ? "e" : "w")); if ((z === z1 || z === z2) && d > 0) for (let q = G + 5; q < y; q++) put(x, q, z, wall); else if (z > z1 && z < z2 && d > 0) for (let q = G + 5; q < y; q++) put(x, q, z, "air"); } }
    for (const x of [mid, mid + 1]) { for (const y of [G + 1, G + 2]) put(x, y, z1, "air"); put(x, G + 3, z1, wall); } put(mid - 1, G + 3, z1 - 1, `wall_sign|facing_direction=2`); for (const z of [z1 + 3, z2 - 3]) { for (let x = x1 + 1; x < x2; x++) put(x, G + 5, z, `stripped_${roof}_log|pillar_axis=x`); put(mid, G + 4, z, HANG); put(mid + 1, G + 4, z, HANG); }
    const F = G + 1; if (kind === "snacks") { for (let x = x1 + 1; x < x2 - 2; x++) put(x, F, z1 + 5, x === x1 + 3 ? "smoker|minecraft:cardinal_direction=north" : "polished_blackstone"); put(x1 + 1, F + 1, z1 + 5, "cake"); put(x1 + 4, F + 1, z1 + 5, STAND); put(x1 + 1, F, z2 - 1, "barrel|facing_direction=1"); put(x1 + 2, F, z2 - 1, "barrel|facing_direction=1"); }
    if (kind === "shop") { for (const x of [x1 + 1, x1 + 2, x2 - 2, x2 - 1]) for (const z of [z1 + 4, z1 + 7]) { put(x, F, z, "spruce_planks"); put(x, F + 1, z, ["blue_carpet", "red_carpet", "white_carpet", "light_blue_carpet"][(x + z) & 3]); } }
    if (kind === "inn") { for (const z of [z1 + 5, z1 + 8]) for (const x of [x1 + 1, x2 - 1]) { put(x, F, z, "red_wool"); put(x, F, z + 1, "white_wool"); } put(x1 + 1, F, z1 + 2, "bookshelf"); put(x1 + 1, F + 1, z1 + 2, STAND); }
    if (kind === "tickets") { for (let x = x1 + 1; x < x2 - 2; x++) put(x, F, z1 + 4, "polished_diorite"); put(x1 + 2, F + 1, z1 + 4, STAND); for (const z of [z1 + 7, z1 + 8, z1 + 9]) put(x1 + 1, F, z, "barrel|facing_direction=1"); }
  }
  function skylon() { // the lookout tower: a lift of bubbles up, and a second tube to sink down again
    const { x: X, z: Z, pod: P } = TOWER; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const d = Math.hypot(a, b); if (d <= 6.4) level(X + a, Z + b, G, d < 5.4 ? "polished_diorite" : "stone_bricks"); }
    for (let y = G + 1; y <= P; y++) { for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) put(X + a, y, Z + b, (Math.abs(a) === 1 && !b) ? "water" : b && Math.abs(a) === 1 && y > G + 3 && y < P ? "light_blue_stained_glass" : "white_concrete"); }
    put(X - 1, G, Z, "soul_sand"); for (const x of [X - 1, X + 1]) for (const y of [G + 1, G + 2]) put(x, y, Z - 1, `wall_sign|facing_direction=${x < X ? 5 : 4}`);
    for (let y = P - 4; y <= P + 5; y++) { const r = [2.6, 4.2, 6, 7.4, 8.3, 8.3, 8.3, 8.3, 7.4, 4.5][y - P + 4]; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const d = Math.hypot(a, b); if (d > r || (Math.abs(a) <= 2 && Math.abs(b) <= 1 && y <= P)) continue; put(X + a, y, Z + b, y === P ? (d > r - 1 ? "yellow_concrete" : "light_gray_concrete") : y < P ? (d > r - 1.2 ? "white_concrete" : "smooth_stone") : y <= P + 3 ? (d > r - 1 ? (y === P + 1 && (a + b) % 2 ? "white_concrete" : "glass") : "air") : d < 1.2 || (Math.abs(a) === 4 && Math.abs(b) === 4) ? "sea_lantern" : "white_concrete"); } }
    for (const a of [-1, 1]) for (const y of [P + 1, P + 2]) put(X + a, y, Z, "air"); for (let y = P + 6; y <= P + 16; y++) put(X, y, Z, y < P + 10 ? "white_concrete" : y === P + 16 ? "redstone_block" : RAIL);
    for (const [a, b] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) for (let y = G + 1; y <= G + 3; y++) put(X + a, y, Z + b, y === G + 3 ? STAND : "stone_brick_wall");
    for (let z = 716; z < Z - 6; z++) for (let x = X - 1; x <= X + 1; x++) if (get(x, G, z) === "grass_block") put(x, G, z, "smooth_stone");
  }
  // Wherever somebody on foot could step off into a long fall there is a rail, two blocks high: nobody jumps over it. Corners are
  // filled too, as a child slips between two posts that only touch diagonally
  function railings() {
    const at = (x, y, z) => { const b = get(x, y, z); if (b) return b; const g = ground(x, z); return g === undefined || y > g ? "air" : wet(x, z) && y > BED ? "water" : "stone"; };
    const open = (b) => /^(air|lantern|poppy|.*tulip|oxeye|allium|.*_carpet|wall_sign)/.test(b), thin = (b) => b === RAIL || /fence|_wall$/.test(b), hard = (b) => !open(b) && b !== "water" && !thin(b), SAFE = 3;
    // How far down somebody falls who steps to x, z with feet at y; 0 when there is no room for them
    const falls = (x, y, z) => { if (!open(at(x, y, z)) || !open(at(x, y + 1, z))) return 0; let d = 0; while (open(at(x, y - 1 - d, z)) && d < 60) d++; return thin(at(x, y - 1 - d, z)) ? 0 : d; };
    for (let round = 0; round < 6; round++) {
      const start = [-690, G + 1, 706], seen = new Set([start.join()]), queue = [[...start, 0]], leaks = new Map();
      while (queue.length) {
        const [x, y, z, wild] = queue.shift(); // wild: blocks away from what was built here
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue; const u = x + i, w = z + j; if (u < SITE.x1 || u > SITE.x2 || w < SITE.z1 || w > SITE.z2) continue;
          if (i && j && (hard(at(u, y, z)) || hard(at(x, y, w)))) continue; // no way round a full corner
          let f = y; if (hard(at(u, y, w))) { f = y + 1; if (!open(at(u, f, w)) || !open(at(u, f + 1, w)) || !open(at(x, y + 2, z))) continue; } else { const d = falls(u, y, w); if (!open(at(u, y, w)) || !open(at(u, y + 1, w)) || thin(at(u, y - 1, w))) continue; if (d > SAFE) { leaks.set(`${x},${y},${z}`, [x, y, z]); continue; } f = y - d; if (at(u, f - 1, w) === "water") continue; }
          const k = `${u},${f},${w}`; const far = get(u, f - 1, w) ? 0 : wild + 1; if (far <= 3 && !seen.has(k)) { seen.add(k); queue.push([u, f, w, far]); }
        }
      }
      if (!leaks.size) break;
      for (const [x, y, z] of leaks.values()) for (const q of [y, y + 1]) if (at(x, q, z) === "air" || /tulip|poppy|daisy|allium/.test(at(x, q, z))) put(x, q, z, RAIL);
    }
    all((x, z) => { if (get(x, G + 1, z) === RAIL && get(x, G + 2, z) !== RAIL && open(at(x, G + 2, z)) && !/lantern/.test(at(x, G + 2, z))) put(x, G + 2, z, RAIL); if (get(x, LEDGE.y + 1, z) === RAIL && shelf(x, z) && open(at(x, LEDGE.y + 2, z))) put(x, LEDGE.y + 2, z, RAIL); });
  }
  function trees() {
    const grow = (x, z, kind, tall) => { if (get(x, G - 1, z) === "" && !get(x, G, z)) return; let y = G + 3; while (y > G - 3 && !/grass_block/.test(get(x, y, z))) y--; if (get(x, y, z) !== "grass_block") return; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = tall - 3; k <= tall + 1; k++) { const r = kind === "spruce" ? (tall + 2 - k) * 0.55 : k > tall - 1 ? 1.5 : 2.4; const q = get(x + i, y + k, z + j); if (Math.hypot(i, j) <= r && (q === "air" || q === "")) put(x + i, y + k, z + j, leaf(kind)); } for (let k = 1; k <= tall; k++) put(x, y + k, z, `${kind}_log|pillar_axis=y`); };
    for (const [x, z, k, t] of [[-603, 632, "oak", 6], [-597, 635, "spruce", 8], [-592, 632, "oak", 5], [-586, 636, "spruce", 9], [-580, 635, "oak", 6], [-574, 639, "spruce", 7], [-568, 638, "oak", 5], [-604, 637, "spruce", 7], [-717, 706, "oak", 6], [-707, 714, "oak", 5], [-690, 717, "oak", 6], [-670, 723, "oak", 6], [-651, 733, "spruce", 8], [-652, 741, "oak", 6], [-672, 741, "spruce", 9], [-690, 738, "oak", 6], [-705, 739, "spruce", 8]]) grow(x, z, k, t);
    for (let x = -609; x <= -600; x++) for (let z = 627; z <= 640; z++) if (get(x, G, z) && !river(x, z) && !deep.has(key(x, z)) && deep.has(key(x - 1, z))) { let y = G + 2; while (get(x, y, z) === "air" || !get(x, y, z)) y--; if (/grass/.test(get(x, y, z))) put(x, y + 1, z, "spruce_fence"); }
  }
}
