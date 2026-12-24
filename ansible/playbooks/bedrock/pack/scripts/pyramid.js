// The Great Pyramid of Giza: where it stands, in a natural desert far south-west of the other sites. Pure: no Minecraft imports.
export const GROUND = 70;
export const ORIGIN = { x: -3182, z: 2914 }; // the middle; the entrance faces north
export const HALF = 115; // 231 blocks along each side
export const inPyramid = (p) => Math.abs(p.x - ORIGIN.x) < HALF + 15 && p.z > ORIGIN.z - 151 && p.z < ORIGIN.z + HALF + 15 && p.y > GROUND - 36 && p.y < GROUND + 155;
