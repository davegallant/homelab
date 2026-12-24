// The land that is protected round each landmark: [x1, y1, z1, x2, y2, z2]. Printed by worldgen/zones.mjs, whose test keeps it in step.
import { along, aside, IN, LENGTH } from "./shinkansen.js";
import { FLOOR } from "./hatches.js";
export const ZONES = [
  { id: "castle", name: "Schloss Himmelblau", boxes: [[-150, 54, -168, -43, 183, -81]] },
  { id: "crab", name: "Crab claw", boxes: [[-125, 50, -674, -66, 127, -628]] },
  { id: "torii", name: "Floating torii", boxes: [[-176, 48, -672, -156, 94, -630]] },
  { id: "pumpkin", name: "Yellow pumpkin", boxes: [[-116, 48, -715, -88, 83, -675]] },
  { id: "inari", name: "Thousand gates", boxes: [[-77, 54, -647, 12, 153, -537]] },
  { id: "cntower", name: "CN Tower", boxes: [[50, 50, -150, 94, 318, -106]] },
  { id: "ranch", name: "Lon Lon Ranch", boxes: [[93, 50, -71, 203, 98, 65]] },
  { id: "colosseum", name: "Colosseum", boxes: [[-382, 57, -202, -195, 124, 8]] },
  { id: "palace", name: "Buckingham Palace", boxes: [[20, 62, 58, 161, 120, 266]] },
  { id: "frontenac", name: "Château Frontenac", boxes: [[368, 67, -146, 560, 209, 0]] },
  { id: "pyramid", name: "Great Pyramid of Giza", boxes: [[-3333, 34, 2750, -3031, 220, 3065]] },
  { id: "liberty", name: "Statue of Liberty", boxes: [[224, 33, -1356, 375, 210, -1188]] },
  { id: "machupicchu", name: "Machu Picchu", boxes: [[482, 67, -968, 661, 218, -664]] },
  { id: "pisa", name: "Leaning Tower of Pisa", boxes: [[-1104, 62, -72, -954, 158, 20]] },
  { id: "tajmahal", name: "Taj Mahal", boxes: [[-1000, 44, -251, -860, 136, -61]] },
  { id: "greatwall", name: "Great Wall of China", boxes: [[-799, 64, -106, -402, 151, -38]] },
  { id: "himeji", name: "Himeji Castle", boxes: [[-661, 56, 203, -556, 139, 337]] },
  { id: "northpole", name: "Snow village", boxes: [[-25, 56, 286, 57, 125, 369]] },
  { id: "concert", name: "Concert", boxes: [[-52, 61, -39, 9, 94, 43]] },
  { id: "bigben", name: "Big Ben", boxes: [[-330, 93, 598, -214, 235, 748]] },
  { id: "eiffel", name: "Eiffel Tower", boxes: [[214, 74, 776, 356, 275, 872]] },
  { id: "petra", name: "Petra", boxes: [[-2706, 60, 3081, -2602, 114, 3204]] },
  { id: "niagara", name: "Niagara Falls", boxes: [[-723, 54, 598, -510, 166, 745]] },
  { id: "kruger", name: "Kruger National Park", boxes: [[566, 44, 892, 783, 91, 1079]] },
  { id: "lodge", name: "Great Wolf Lodge", boxes: [[-680, 100, 484, -588, 150, 573]] },
  { id: "stations", name: "Bunker and stations", boxes: [[-96, 11, -117, -41, 19, -74], [-72, 9, -108, -68, 68, -105], [-104, 9, -652, -100, 65, -643], [-95, 9, -264, -88, 73, -253], [-306, 9, -111, -297, 60, -103], [61, 9, -121, 65, 65, -112], [171, 9, -53, 180, 65, -45], [509, 9, -70, 513, 118, -61], [38, 9, 189, 47, 71, 197], [-3185, 9, 2902, -3181, 41, 2919], [554, 9, -704, 558, 132, -687], [-1037, 9, -54, -1029, 70, -45], [-928, 9, -88, -924, 65, -73], [-562, 9, -50, -554, 130, -41], [-652, 9, 314, -644, 89, 323], [-289, 9, 730, -285, 108, 739], [287, 9, 792, 291, 89, 801], [-2683, 9, 3146, -2679, 71, 3155], [-705, 9, 721, -701, 112, 729], [607, 9, 983, 611, 64, 991], [-610, 9, 509, -606, 110, 517], [-126, 12, -82, -58, 20, -29], [-3207, 12, 2867, -3149, 20, 2921], [539, 12, -718, 955, 20, -702], [-1050, 12, -78, -1034, 20, 338], [-952, 12, -102, -536, 20, -86], [-575, 12, -74, -559, 20, 342], [-665, 12, -70, -649, 20, 346], [-127, 12, -645, 289, 20, -629], [-117, 12, -278, 299, 20, -262], [-299, 12, -496, -283, 20, -80], [38, 12, -114, 454, 20, -98], [178, 12, -76, 194, 20, 340], [486, 12, -84, 902, 20, -68], [45, 12, 170, 61, 20, 586], [-678, 12, 737, -262, 20, 753], [264, 12, 778, 680, 20, 794], [-2706, 12, 3153, -2290, 20, 3169], [-728, 12, 706, -312, 20, 722], [584, 12, 968, 1000, 20, 984], [-633, 12, 494, -217, 20, 510]] },
];
const inside = ([x1, y1, z1, x2, y2, z2], { x, y, z }) => x >= x1 && x <= x2 && y >= y1 && y <= y2 && z >= z1 && z <= z2;
// The tunnel to the pyramid runs across the grid, so a box round it would lock 4 km of good digging ground
const tunnel = (q) => { if (q.y < FLOOR || q.y > FLOOR + 6) return false; const m = { x: q.x + 0.5, z: q.z + 0.5 }, a = along(m); return a > 0 && a < LENGTH && Math.abs(aside(m)) < IN + 2; };
// The landmark a block belongs to, leaving out those whose protection is off. q: whole numbers
export const zoneAt = (q, off = []) => ZONES.find((z) => !off.includes(z.id) && (z.boxes.some((b) => inside(b, q)) || (z.id === "stations" && tunnel(q))));
