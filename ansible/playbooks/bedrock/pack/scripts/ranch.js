// Lon Lon Ranch: positions and race rules shared by ranchlife.js and worldgen/ranch.mjs. Pure: no Minecraft imports.
// People stand at y = GROUND + 1. The entrance faces north, towards the CN Tower.
export let GROUND = 64;
export const SITE = { x1: 93, x2: 203, z1: -66, z2: 65, y1: 50, y2: 92 };
export const CORRAL = { x: 148, z: 13, a: 50, b: 38, r: 26, track: 10 };
export let LINE = 156; // the start line crosses the north straight at this x; riders head east
export const SONG = { x: CORRAL.x, y: GROUND + 2, z: CORRAL.z }; // the button that calls Epona
export const SILO = { x: 193, z: 55, r: 7 };
export const inRanch = (p) => p.x >= SITE.x1 && p.x < SITE.x2 + 1 && p.z >= SITE.z1 && p.z < SITE.z2 + 1 && p.y > SITE.y1 && p.y < SITE.y2;

// Blocks from the corral's outer edge: 0 on the edge, positive inside. The corral is a rounded rectangle.
export function depth(x, z) {
  const { a, b, r } = CORRAL, u = Math.abs(x - CORRAL.x) - (a - r), v = Math.abs(z - CORRAL.z) - (b - r);
  return r - Math.hypot(Math.max(u, 0), Math.max(v, 0)) - Math.min(Math.max(u, v), 0);
}
const inside = (x, z, d) => depth(x, z) >= d - 0.3;
const edge = (x, z, d) => { if (!inside(x, z, d)) return false; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (!inside(x + u, z + v, d)) return true; return false; };
export const outerRail = (x, z) => edge(x, z, 0);
export const innerRail = (x, z) => edge(x, z, CORRAL.track);
export const onTrack = (x, z) => inside(x, z, 0) && !outerRail(x, z) && !inside(x, z, CORRAL.track);

// One rider's lap. update() returns "start", "cancel", { ticks } when a lap is done, or undefined.
export class Race {
  #last; #began; #turned = 0;
  get running() { return this.#began !== undefined; }
  elapsed(tick) { return tick - this.#began; }
  #stop() { const was = this.running; this.#began = undefined; this.#turned = 0; return was ? "cancel" : undefined; }
  update(x, z, riding, tick) {
    const d = depth(x - 0.5, z - 0.5), last = this.#last;
    if (!riding || d < -1.5 || d > CORRAL.track + 1.5) { this.#last = undefined; return this.#stop(); }
    const angle = Math.atan2(z - CORRAL.z, x - CORRAL.x); this.#last = { x, angle };
    if (!last) return;
    let step = angle - last.angle; if (step > Math.PI) step -= 2 * Math.PI; if (step < -Math.PI) step += 2 * Math.PI;
    this.#turned += step;
    const crossed = z < CORRAL.z && last.x < LINE && x >= LINE;
    if (crossed && this.running && this.#turned > 5) { const ticks = tick - this.#began; this.#began = tick; this.#turned = 0; return { ticks }; }
    if (crossed) { this.#began = tick; this.#turned = 0; return "start"; }
    if (this.running && this.#turned < -0.3) return this.#stop();
  }
}
export const INGO = 40; // seconds to beat

// Vanilla colours: 0 white, 1 cream, 2 chestnut, 3 brown, 4 black, 5 grey, 6 dark brown. Markings: 0 none, 1 details, 2 fields.
const Y = GROUND + 1;
export const HORSES = [
  { id: "epona", name: "Epona", colour: 2, marks: [1, 2], at: [152.5, Y, 9.5] },
  { id: "white", colour: 0, at: [134.5, Y, 18.5] }, { id: "black", colour: 4, at: [164.5, Y, 20.5] },
  { id: "cream", colour: 1, at: [119.5, Y, -54.5] }, { id: "grey", colour: 5, at: [125.5, Y, -45.5] }, { id: "brown", colour: 3, at: [131.5, Y, -54.5] },
];
// [type, x, y, z, count]
export const HERDS = [
  ["cow", 118.5, Y, 58.5, 4], ["cow", 160.5, Y, 58.5, 4], ["cow", SILO.x + 0.5, Y, SILO.z + 0.5, 2],
  ["chicken", 168.5, Y, -50.5, 5], ["chicken", 142.5, Y, -38.5, 3],
];

// ranchpack builds the ranch elsewhere. Moves every position above; importers see the new values.
export function moveRanch(dx, dy, dz) {
  GROUND += dy; LINE += dx;
  SITE.x1 += dx; SITE.x2 += dx; SITE.z1 += dz; SITE.z2 += dz; SITE.y1 += dy; SITE.y2 += dy;
  CORRAL.x += dx; CORRAL.z += dz; SONG.x += dx; SONG.y += dy; SONG.z += dz; SILO.x += dx; SILO.z += dz;
  for (const { at } of HORSES) { at[0] += dx; at[1] += dy; at[2] += dz; }
  for (const h of HERDS) { h[1] += dx; h[2] += dy; h[3] += dz; }
}
