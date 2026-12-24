// The menu's buildings. Positions are the design's own; main.js moves them to where the building goes.
//   box: all the space it replaces. feet: the block under the player who builds it. VIEW and LOOK: where a visit starts.
//   keep: the names its place, stage and saved land go by. leave: runs before the land is put back.
import { world } from "@minecraft/server";
import * as palace from "./palace-blocks.js";
import * as ranch from "./ranch-blocks.js";
import { startGuards, moveGuards } from "./guardlife.js";
import { moveRanch } from "./ranch.js";
import { startRanch } from "./ranchlife.js";
const names = (id) => ({ place: `builds:${id}:place`, stage: `builds:${id}:stage`, land: `builds:${id}_before_`, flag: `builds:${id}_at_` });
let ranchAt = { x: 0, y: 0, z: 0 };
export const BUILDINGS = {
  // This pack replaces the first one, which held only the ranch: same pack id, same names, so a ranch built with it lives on
  ranch: { name: "Lon Lon Ranch", ...ranch, feet: { x: 148, y: 64, z: 13 }, where: "You will be standing in the middle of the corral.", keep: { ...names("ranch"), place: "lonlon:place", stage: "lonlon:stage", land: "lonlon:before_" },
    start: startRanch, move: (to) => { moveRanch(to.x - ranchAt.x, to.y - ranchAt.y, to.z - ranchAt.z); ranchAt = to; },
    leave: (within) => { for (const e of world.getDimension("overworld").getEntities({ tags: ["ranch"] })) if (within(e.location)) e.remove(); } },
  palace: { name: "Buckingham Palace", ...palace, feet: { x: 90, y: 70, z: 188 }, where: "You will be standing in its courtyard. The front faces north.", keep: names("palace"), start: startGuards, move: moveGuards },
};
