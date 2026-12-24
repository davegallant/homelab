// The menu's buildings. Positions are the design's own; main.js moves them to where the building goes.
//   box: all the space it replaces. feet: the block under the player who builds it. view and look: where a visit starts.
import * as palace from "./palace-blocks.js";
import { startGuards, moveGuards } from "./guardlife.js";
export const BUILDINGS = {
  palace: { name: "Buckingham Palace", ...palace, feet: { x: 90, y: 70, z: 188 }, where: "You will be standing in its courtyard. The front faces north.", start: startGuards, move: moveGuards },
};
