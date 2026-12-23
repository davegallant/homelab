// The five coloured teleport arches in the village are gone from the design: the World Menu goes to the same places.
// This clears the ones that were already built, once, and only blocks that are still theirs. Design coordinates.
export const ARCHES = [[67, "purple"], [73, "blue"], [79, "red"], [85, "orange"], [91, "lime"]].flatMap(([z, color]) => [
  { from: [11, 0, z], to: [11, 5, z + 4], was: ["quartz_bricks", "gold_block"], now: "air" },
  { from: [10, 0, z + 1], to: [10, 3, z + 3], was: [`${color}_stained_glass`], now: "air" },
  { from: [9, 0, z + 1], to: [9, 3, z + 3], was: ["sea_lantern"], now: "air" },
  { from: [11, -1, z + 1], to: [13, -1, z + 3], was: [`${color}_concrete`], now: "grass_block" },
]);
