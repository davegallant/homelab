// No Minecraft imports, so ../../rules.test.mjs can run it.
const AHEAD = 4, LONGEST = 24;

// at is the lower left corner of the doorway; axis is the direction the doorway spans.
export function portalAhead(feet, look) {
  const alongX = Math.abs(look.x) > Math.abs(look.z), s = Math.sign(alongX ? look.x : look.z) || 1;
  const x = Math.floor(feet.x), y = Math.floor(feet.y), z = Math.floor(feet.z);
  return alongX ? { x: x + s * AHEAD, y, z, axis: "z" } : { x, y, z: z + s * AHEAD, axis: "x" };
}
export function frame({ x, y, z, axis }) {
  const edge = [], hole = [];
  for (let u = -1; u <= 2; u++) for (let h = -1; h <= 3; h++)
    (u >= 0 && u <= 1 && h >= 0 && h <= 2 ? hole : edge).push({ x: axis === "x" ? x + u : x, y: y + h, z: axis === "z" ? z + u : z });
  return { edge, hole };
}
export function frameBlock({ x, y, z, axis }, c, color) {
  const u = axis === "x" ? c.x - x : c.z - z;
  return (u === -1 || u === 2) && (c.y === y - 1 || c.y === y + 3) ? "minecraft:sea_lantern" : `minecraft:${color}_concrete`;
}
export const inside = (portal, at) => frame(portal).hole.some((c) => c.x === Math.floor(at.x) && c.y === Math.floor(at.y + 0.1) && c.z === Math.floor(at.z));

// People come back to a world where they left it: in the doorway. They must step out before it works again.
export class Doorman {
  #ready = new Set();
  enters(id, isInside) {
    if (!isInside) { this.#ready.add(id); return false; }
    return this.#ready.delete(id);
  }
  forget(id) { this.#ready.delete(id); }
}
export const placeName = (text) => (text ?? "").replace(/§./g, "").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim() || undefined;
export const others = (worlds, here) => worlds.filter((w) => w.id !== here);
