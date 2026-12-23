// The Colosseum: shape shared by arena.js and worldgen/colosseum.mjs. Pure: no Minecraft imports.
// The long axis runs north-south. People stand at y = GROUND + 1; the arena floor is level with the street.
export const GROUND = 66;
export const CENTER = { x: -293, z: -97 };
export const DEEP = 53; // blocks from the arena wall to the outside of the facade
const ARENA = { a: 24, b: 41.5 }, OUTER = { a: 76.5, b: 93 };
// Half-widths (east-west, north-south) of the oval that lies d blocks outside the arena wall
export const oval = (d) => [ARENA.a + ((OUTER.a - ARENA.a) * d) / DEEP, ARENA.b + ((OUTER.b - ARENA.b) * d) / DEEP];
// Blocks from the arena wall: negative on the sand, 0 at the wall, DEEP at the facade
export function depth(x, z) {
  const u = x - CENTER.x, v = z - CENTER.z; let lo = -23, hi = 90;
  for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, [a, b] = oval(d); if ((u / a) ** 2 + (v / b) ** 2 > 1) lo = d; else hi = d; }
  return (lo + hi) / 2;
}
export const inColosseum = (p) => p.y > GROUND - 12 && p.y < GROUND + 60 && depth(p.x - 0.5, p.z - 0.5) < 58;
export const onSand = (p) => p.y > GROUND - 1 && depth(p.x - 0.5, p.z - 0.5) < 0.5;
// The two fighters' gates, at the ends of the long axis. Iron bars fill them during a fight.
export const GATES = [-1, 1].map((s) => ({ from: { x: CENTER.x - 2, y: GROUND + 1, z: CENTER.z + s * 42 }, to: { x: CENTER.x + 2, y: GROUND + 3, z: CENTER.z + s * 42 } }));
// Beasts and fighters enter through doors all round the wall. Each spot is on the sand in front of one.
export const DOORS = Array.from({ length: 12 }, (_, i) => { const t = ((i + 0.5) * Math.PI) / 6, [a, b] = oval(-3); return { x: Math.round(CENTER.x + Math.cos(t) * a) + 0.5, y: GROUND + 1, z: Math.round(CENTER.z + Math.sin(t) * b) + 0.5 }; });
export const SEAT = { x: CENTER.x - 27.5, y: GROUND + 5, z: CENTER.z + 9.5 }; // front row, where the World Menu and the defeated go
