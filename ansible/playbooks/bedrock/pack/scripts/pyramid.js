// The Great Pyramid of Giza: where it stands, in a natural desert far south-west of the other sites. Pure: no Minecraft imports.
export const GROUND = 70;
export const ORIGIN = { x: -3182, z: 2914 }; // the middle; the entrance faces north
export const HALF = 115; // 231 blocks along each side
export const inPyramid = (p) => Math.abs(p.x - ORIGIN.x) < HALF + 15 && p.z > ORIGIN.z - 151 && p.z < ORIGIN.z + HALF + 15 && p.y > GROUND - 36 && p.y < GROUND + 155;
// The chambers, counted from the middle: x1, x2, the height f people stand at, z1, z2
export const ROOMS = { subterranean: [-3, 11, -29, 3, 10], queen: [-3, 3, 22, -3, 2], king: [-2, 8, 44, 12, 17] };
