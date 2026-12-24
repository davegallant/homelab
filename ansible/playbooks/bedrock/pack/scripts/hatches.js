// The hidden ways down to the Shinkansen's stations: every position. Pure: no Minecraft imports, so worldgen/ can build and test it.
// Floor blocks are at FLOOR, feet one above.
export const FLOOR = 12;
// Hidden ways out. Two blocks that match the floor open: the lift is a water column up, the drop a fall into deep water.
// The shaft's foot opens on side (1 south, -1 north) into ways: [x1, z1, x2, z2] of passage to the platform.
const hatch = (x, y, z, floor, side, button, ways) => ({ lift: { x, y, z }, drop: { x: x + 2, y, z }, floor, side, button: { x: x + 3, y: y + 1, z }, look: `${button}|facing_direction=1`, ways });
export const HATCHES = {
  bunker: hatch(-71, 67, -107, "polished_blackstone", 1, "polished_blackstone_button", [[-71, -105, -69, -105]]),
  claw: hatch(-103, 64, -651, "white_concrete", 1, "stone_button", [[-103, -649, -101, -643]]),
  fuji: hatch(-93, 67, -256, "stone_bricks", -1, "stone_button", [[-93, -264, -91, -258]]),
  colosseum: hatch(-305, 59, -110, "stone_bricks", 1, "stone_button", [[-305, -108, -303, -104], [-302, -106, -297, -104]]),
  cntower: hatch(62, 64, -120, "smooth_stone", 1, "stone_button", [[62, -118, 64, -112]]),
  ranch: hatch(172, 64, -46, "spruce_planks", -1, "spruce_button", [[172, -52, 174, -48], [175, -52, 180, -50]]),
  chateau: hatch(510, 117, -62, "polished_andesite", -1, "stone_button", [[510, -70, 512, -64]]),
  palace: hatch(39, 70, 190, "polished_diorite", 1, "stone_button", [[39, 192, 41, 196], [42, 194, 47, 196]]),
  pyramid: hatch(-3184, 40, 2918, "sandstone", -1, "stone_button", [[-3184, 2902, -3182, 2916]]),
  machupicchu: hatch(555, 131, -688, "packed_mud", -1, "stone_button", [[555, -704, 557, -690]]),
  pisa: hatch(-1032, 69, -53, "polished_diorite", 1, "stone_button", [[-1032, -51, -1030, -46], [-1037, -48, -1033, -46]]),
  tajmahal: hatch(-927, 64, -74, "smooth_red_sandstone", -1, "stone_button", [[-927, -88, -925, -76]]),
  greatwall: hatch(-557, 129, -49, "polished_andesite", 1, "stone_button", [[-557, -47, -555, -42], [-562, -44, -558, -42]]),
  himeji: hatch(-647, 88, 322, "dark_oak_planks", -1, "stone_button", [[-647, 315, -645, 320], [-652, 315, -648, 317]]),
  bigben: hatch(-288, 107, 731, "polished_andesite", 1, "stone_button", [[-288, 733, -286, 739]]),
  eiffel: hatch(288, 88, 800, "polished_andesite", -1, "stone_button", [[288, 792, 290, 798]]),
  petra: hatch(-2682, 70, 3147, "cut_red_sandstone", 1, "stone_button", [[-2682, 3149, -2680, 3155]]),
  niagara: hatch(-704, 111, 728, "polished_andesite", -1, "stone_button", [[-704, 721, -702, 726]]),
  kruger: hatch(608, 63, 990, "polished_granite", -1, "stone_button", [[608, 983, 610, 988]]),
  lodge: hatch(-609, 109, 516, "polished_granite", -1, "stone_button", [[-609, 509, -607, 514]]),
};
