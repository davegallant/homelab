// The mummies of the Great Pyramid: their coffins, and what each one does from tick to tick. Pure: no Minecraft imports.
// Positions count from the middle of the pyramid; y counts from the chamber's floor.
import { ROOMS } from "./pyramid.js";

// A coffin is 3 by 4 blocks and hollow for 1 by 2, with the head to the north. x is its middle, z its north end.
export const COFFINS = [
  { room: "king", x: 0, z: 13, king: true, rim: "polished_granite", lid: "polished_granite_slab" },
  { room: "queen", x: -2, z: -2 }, { room: "subterranean", x: -1, z: 6 }, { room: "subterranean", x: 3, z: 6 }, { room: "subterranean", x: 7, z: 6 },
].map((c) => ({ rim: "cut_sandstone", lid: "smooth_sandstone_slab", king: false, ...c }));
export const WAKE = 5, SPEED = 0.07, OPEN = 40, RISE = 40, PATIENCE = 160, REACH = 1.8;
export const bed = (c) => ({ x: c.x + 0.5, y: 0.05, z: c.z + 2.85 }); // where its feet are; it lies back from there

const over = (c, x, z) => x >= c.x - 1 && x < c.x + 2 && z >= c.z && z < c.z + 4;
// Which columns of the lid are in place: it slides west, off the east side first, and stops on the west rim
export const lidColumns = (lid) => [[-1, 0, 1], [-1, 0], [-1]][lid];
export function floor(coffins, x, z) {
  const c = coffins.find((q) => over(q, x, z)); if (!c) return 0;
  const col = Math.floor(x) - c.x, row = Math.floor(z) - c.z; if (lidColumns(c.lidNow ?? 0).includes(col)) return 1.5;
  return col === 0 && (row === 1 || row === 2) ? 0.05 : 1;
}
export const inRoom = (name, p, edge = 0) => { const [x1, x2, , z1, z2] = ROOMS[name]; return p.x >= x1 + edge && p.x <= x2 + 1 - edge && p.z >= z1 + edge && p.z <= z2 + 1 - edge; };

export class Mummy {
  constructor(coffin) { this.coffin = coffin; this.reset(); }
  reset() { this.state = "asleep"; this.since = 0; this.alone = 0; this.at = bed(this.coffin); this.yaw = 0; this.moving = false; this.coffin.lidNow = 0; }
  get lying() { return !["rising", "awake", "back"].includes(this.state); }
  go(state) { this.state = state; this.since = 0; return state; }
  // people: positions in this chamber. all: every mummy in it. Returns what just began, so that the caller can play a sound
  tick(people, all) {
    const { coffin: c } = this, home = bed(c), n = ++this.since; this.moving = false;
    const away = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), near = people.reduce((b, p) => (!b || away(p, this.at) < away(b, this.at) ? p : b), undefined);
    this.alone = people.length ? 0 : this.alone + 1;
    if (this.state === "asleep") return near && away(near, home) < WAKE ? this.go("opening") : undefined;
    if (this.state === "opening") { c.lidNow = n < OPEN / 2 ? 1 : 2; return n >= OPEN ? this.go("rising") : n === 1 || n === OPEN / 2 ? "scrape" : undefined; }
    if (this.state === "rising") return n >= RISE ? this.go("awake") : undefined;
    if (this.state === "awake") {
      if (this.alone > PATIENCE) return this.go("back");
      if (near && away(near, this.at) > REACH) this.walk(near, all); else if (near) this.face(near);
      return n % 120 === 0 ? "moan" : undefined;
    }
    if (this.state === "back") {
      if (people.length) return this.go("awake");
      if (away(home, this.at) < SPEED * 1.5) { this.at = home; this.yaw = 0; return this.go("lying"); }
      this.walk(home, []); return undefined;
    }
    if (this.state === "lying") return n >= RISE ? this.go("closing") : undefined;
    if (people.length) return this.go("opening"); // never close the lid on a visitor
    c.lidNow = n < OPEN / 2 ? 1 : 0; if (n >= OPEN) { this.reset(); return undefined; } return n === 1 || n === OPEN / 2 ? "scrape" : undefined;
  }
  face(p) { this.yaw = (Math.atan2(this.at.x - p.x, p.z - this.at.z) * 180) / Math.PI; }
  walk(to, all) {
    this.face(to); const d = Math.hypot(to.x - this.at.x, to.z - this.at.z), x = this.at.x + ((to.x - this.at.x) / d) * SPEED, z = this.at.z + ((to.z - this.at.z) / d) * SPEED;
    const crowded = (q) => all.some((m) => m !== this && !m.lying && Math.hypot(m.at.x - q.x, m.at.z - q.z) < 0.9 && Math.hypot(m.at.x - q.x, m.at.z - q.z) < Math.hypot(m.at.x - this.at.x, m.at.z - this.at.z));
    const spot = [{ x, z }, { x, z: this.at.z }, { x: this.at.x, z }].find((q) => inRoom(this.coffin.room, q, 0.35) && !crowded(q)); if (!spot) return;
    // Climbs or drops at a walking pace, so that nothing jumps
    const goal = floor(this.beds ?? [this.coffin], spot.x, spot.z), dy = goal - this.at.y; this.moving = true;
    if (dy > 0.3) { this.at = { ...this.at, y: this.at.y + 0.12 }; return; }
    this.at = { ...spot, y: this.at.y + Math.max(-0.2, Math.min(0.12, dy)) };
  }
}
