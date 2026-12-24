// Buckingham Palace: where it stands. Pure: no Minecraft imports. The front faces north, down the Mall to the castle.
export const GROUND = 70;
export const PALACE = { x1: 38, x2: 143, z1: 146, z2: 240 }; // outside walls
export const MEMORIAL = { x: 90.5, z: 88, r: 20 };
export const GROUNDS = { x1: 30, x2: 151, z1: 68, z2: 256 };
export const inPalace = (p) => p.x >= GROUNDS.x1 && p.x < GROUNDS.x2 + 1 && p.z >= GROUNDS.z1 && p.z < GROUNDS.z2 + 1 && p.y > GROUND - 6 && p.y < GROUND + 60;
