// Where the World Menu's Teleport puts people for each landmark in signs.js, and what they face. The viewing spots come
// from worldgen/landmarks.mjs; its tests keep them in step. Pure: no Minecraft imports.
export const SPOTS = {
  torii: { name: "Floating torii", at: { x: -120.5, y: 65, z: -650.5 }, look: { x: -166, y: 78, z: -651 } },
  pumpkin: { name: "Yellow pumpkin", at: { x: -101.5, y: 64, z: -675.5 }, look: { x: -102, y: 73, z: -701 } },
  inari: { name: "Thousand gates", at: { x: -69.5, y: 64, z: -650.5 }, look: { x: -71.5455403410434, y: 68, z: -634.0262157117909 } },
  cntower: { name: "CN Tower", at: { x: 92.5, y: 65, z: -127.5 }, look: { x: 72, y: 124, z: -128 } },
  edgewalk: { name: "CN Tower EdgeWalk", at: { x: 87.5, y: 233, z: -127.5 }, look: { x: 300, y: 200, z: -127.5 } },
  ranch: { name: "Lon Lon Ranch", at: { x: 148.5, y: 65, z: -61.5 }, look: { x: 148, y: 66, z: 13 } },
  palace: { name: "Buckingham Palace", at: { x: 90.5, y: 71, z: 113.5 }, look: { x: 90.5, y: 82, z: 146 } },
  frontenac: { name: "Château Frontenac", at: { x: 370.5, y: 118, z: -61.5 }, look: { x: 451, y: 151, z: -68 } },
  pyramid: { name: "Great Pyramid of Giza", at: { x: -3170.5, y: 71, z: 2767.5 }, look: { x: -3182, y: 120, z: 2914 } },
  colosseum: { name: "Colosseum", at: { x: -195.5, y: 67, z: -96.5 }, look: { x: -233, y: 90, z: -97 } },
};
