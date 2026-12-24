// Three secret doors in the castle: where they are, what opens them and when they close. Pure: no Minecraft imports.
// Design coordinates, as in features.js. The rooms lie in walls that were solid: worldgen/tricks.mjs digs them, and changes nothing else
import { ORIGIN as O, SIZE } from "./data.js";
export const world = ([x, y, z]) => ({ x: O.x + z, y: O.y + y, z: O.z + SIZE - 1 - x });
// door: the two cells that open. lock: the odd block beside them. lamp: in the room's ceiling, also the mark that the room is placed. room: its open space, first and last cell
export const DOORS = Object.fromEntries(Object.entries({
  guardroom: { wall: "brick_block", door: [[74, 6, 76], [74, 7, 76]], lock: [73, 7, 76], stone: "chiseled_nether_bricks", sign: [76, 7, 77], room: [[73, 6, 71], [76, 8, 75]], lamp: [74, 9, 73], note: [76, 7, 75],
    key: "sword", riddle: "The odd brick\nonly yields to\na knight's sharp\nold friend", hint: "§7One brick looks odd. A knight would know what to touch it with.", open: "§6The guards' secret room!" },
  den: { wall: "brick_block", door: [[74, 6, 84], [74, 7, 84]], lock: [75, 7, 84], stone: "chiseled_nether_bricks", sign: [72, 7, 83], room: [[73, 6, 85], [76, 8, 89]], lamp: [74, 9, 87], note: [73, 7, 85],
    key: "book", riddle: "The odd brick\nloves a story.\nHas it leaves,\nbut no tree?", hint: "§7One brick looks odd. It would love something to read.", open: "§dThe wizard's den!" },
  burrow: { wall: "stone_bricks", door: [[66, 0, 71], [66, 1, 71]], lock: [66, 1, 72], stone: "mossy_stone_bricks", sign: [65, 1, 70], room: [[67, 0, 69], [72, 2, 73]], lamp: [69, 3, 71], note: [67, 1, 70],
    key: "carrot", riddle: "The mossy stone\nis hungry. It has\nlong ears and an\norange lunch", hint: "§7One stone is mossy. Something behind it is sniffing for a snack.", open: "§aThe rabbits' burrow!" },
}).map(([id, d]) => { const [a, b] = d.room.map(world); return [id, { ...d, id, door: d.door.map(world), lock: world(d.lock), sign: world(d.sign), lamp: world(d.lamp), note: world(d.note), room: { min: { x: Math.min(a.x, b.x), y: a.y, z: Math.min(a.z, b.z) }, max: { x: Math.max(a.x, b.x), y: b.y, z: Math.max(a.z, b.z) } } }]; }));
export const NOTE = "Nobody is ever\nlocked in here.\nWalk to the door\nand it opens";
const KEYS = { sword: /_sword$/, book: /^minecraft:(book|writable_book|written_book|enchanted_book)$/, carrot: /^minecraft:(carrot|golden_carrot|carrot_on_a_stick)$/ };
export const fits = (d, item) => !!item && KEYS[d.key].test(item);
export const OPEN = 100;
const mid = (q) => ({ x: q.x + 0.5, z: q.z + 0.5 });
export const inRoom = ({ room: { min, max } }, l) => l.x >= min.x && l.x < max.x + 1 && l.z >= min.z && l.z < max.z + 1 && l.y > min.y - 0.6 && l.y < max.y + 1;
// Touches the doorway, with r as half the body's width
export const inDoor = ({ door: [q] }, l, r = 0.3) => { const m = mid(q); return Math.max(Math.abs(l.x - m.x), Math.abs(l.z - m.z)) < 0.52 + r && l.y > q.y - 2 && l.y < q.y + 2; };
// Somebody inside who walks up to the door, or whose head is in it (they left the game there), opens it. From outside it takes the key
export const wantsOut = (d, l) => { const m = mid(d.door[0]); return (inRoom(d, l) && Math.max(Math.abs(l.x - m.x), Math.abs(l.z - m.z)) < 1.7) || inDoor(d, l, -0.05); };
