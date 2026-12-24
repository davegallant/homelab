// CN Tower: positions shared by the elevator script and worldgen/landmarks.mjs. Pure: no Minecraft imports.
// y values are floor blocks; people stand one above. The elevator shaft runs up the east side, facing the water.
export const TOWER = { x: 72, z: -128, ground: 64, top: 318 };
export const SHAFT = { x1: TOWER.x + 6, x2: TOWER.x + 8, z1: TOWER.z - 1, z2: TOWER.z + 1, door: TOWER.x + 9 };
// The SkyPod ends right behind the front door, so there the cab opens to both sides instead
export const STOPS = [
  { name: "Ground", y: TOWER.ground }, { name: "Glass floor", y: 220 }, { name: "Observation deck", y: 226 },
  { name: "EdgeWalk (outside!)", y: 232 }, { name: "SkyPod", y: 268, sides: true },
];
export const CAB = 4, SHAFT_TOP = 268 + CAB + 1;
