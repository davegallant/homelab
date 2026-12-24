// Château Frontenac: where it stands. Pure: no Minecraft imports. The river side and the terrace face west, over the ranch.
export const GROUND = 117;
export const ORIGIN = { x: 436, z: -76 }; // the plan in worldgen/frontenac.mjs counts from here
export const GROUNDS = { x1: 368, x2: 552, z1: -138, z2: -8 };
export const inFrontenac = (p) => p.x >= GROUNDS.x1 && p.x < GROUNDS.x2 + 1 && p.z >= GROUNDS.z1 && p.z < GROUNDS.z2 + 1 && p.y > GROUND - 6 && p.y < GROUND + 90;
