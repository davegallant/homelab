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
  liberty: { name: "Statue of Liberty", at: { x: 300.5, y: 65, z: -1201.5 }, look: { x: 300, y: 154, z: -1280 } },
  machupicchu: { name: "Machu Picchu", at: { x: 530.5, y: 144, z: -713.5 }, look: { x: 560, y: 150, z: -880 } },
  pisa: { name: "Leaning Tower of Pisa", at: { x: -1005.5, y: 70, z: 9.5 }, look: { x: -982, y: 109, z: -30 } },
  tajmahal: { name: "Taj Mahal", at: { x: -924.5, y: 65, z: -79.5 }, look: { x: -930, y: 98, z: -198 } },
  greatwall: { name: "Great Wall of China", at: { x: -563.5, y: 130, z: -48.5 }, look: { x: -626, y: 125, z: -98 } },
  himeji: { name: "Himeji Castle", at: { x: -599.5, y: 65, z: 208.5 }, look: { x: -608, y: 112, z: 300 } },
  northpole: { name: "Snow village", at: { x: 16.5, y: 69, z: 298.5 }, look: { x: 16, y: 96, z: 328 } },
  bigben: { name: "Big Ben", at: { x: -225.5, y: 108, z: 645.5 }, look: { x: -262, y: 173, z: 624 } },
  eiffel: { name: "Eiffel Tower", at: { x: 343.5, y: 89, z: 824.5 }, look: { x: 262, y: 170, z: 824 } },
  petra: { name: "Petra", at: { x: -2639.5, y: 71, z: 3160.5 }, look: { x: -2640, y: 92, z: 3177 } },
  colosseum: { name: "Colosseum", at: { x: -195.5, y: 67, z: -96.5 }, look: { x: -233, y: 90, z: -97 } },
};
