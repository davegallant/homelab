// What people who are not operators may still do inside a landmark. Pure: no Minecraft imports. Names without "minecraft:"
// Blocks that a tap uses, as anywhere. Someone who sneaks with a block in hand places it instead
const USED = /door|fence_gate|button|lever|^bed$|chest|barrel|shulker_box|crafting_table|furnace|smoker|anvil|grindstone|loom|stonecutter|cartography_table|smithing_table|enchanting_table|brewing_stand|beacon|hopper|dispenser|dropper|noteblock|jukebox|bell|cake|lectern|repeater|comparator|daylight_detector|crafter/;
// Things in hand that change blocks but are not blocks by name themselves
const CHANGES = /bucket|flint_and_steel|fire_charge|_hoe$|_shovel$|_axe$|shears|brush|bone_meal|honeycomb|_dye$|glow_ink_sac|ink_sac|seeds|_pod$|berries|wart|cocoa_beans|^string$|^redstone$|sugar_cane|kelp|bamboo|carrot$|potato$|painting|item_frame|frame$|armor_stand|end_crystal|_sign$|banner|_bed$|skull|_head$|door$|cauldron|campfire|flower_pot|repeater|comparator|brewing_stand|hopper|cake$|lantern|chain$/;
// Rides run on rails and people may bring their own carts and boats; food, rockets, eggs and maps never harm a building
export const RIPE = /^(wheat|carrots|potatoes|beetroot)$/; // the bunker's farm is there to be picked, and planted again
export const uses = (block, sneaking, empty) => USED.test(block) && (!sneaking || empty);
export const changes = (item, isBlock) => isBlock(item) || CHANGES.test(item);
// ground: the block tapped; at and next: whether that block and the one in front of its face are protected
export function mayUse({ block, item, sneaking, isBlock, at, next }) {
  if (!at && !next) return true; if (!item || uses(block, sneaking, !item)) return true; if (!changes(item, isBlock)) return true;
  if (block === "farmland" && /seeds|carrot$|potato$/.test(item)) return true;
  return isBlock(item) || /bucket|frame|painting|_sign$|door$/.test(item) ? !next && !(at && /grass$|fern|water|snow_layer|vine|bush/.test(block)) : !at; // a block goes in front of what is tapped; a tool works on it
}
const FACES = { Up: [0, 1, 0], Down: [0, -1, 0], North: [0, 0, -1], South: [0, 0, 1], West: [-1, 0, 0], East: [1, 0, 0] };
export const beside = ({ x, y, z }, face) => { const [i, j, l] = FACES[face] ?? [0, 0, 0]; return { x: x + i, y: y + j, z: z + l }; };
