// Turns a design to face the player and gives every block its place in the world.
import { turnBlock } from "../worldgen/canvas.mjs";

export const MAX = 64, GAP = 3, BOTTOM = -64, TOP = 319;
const FALLS = /^(sand|red_sand|suspicious_sand|gravel|suspicious_gravel|[a-z_]*concrete_powder|[a-z_]*anvil|dragon_egg)\b/;
// One turn takes north to west, as in worldgen/canvas.mjs.
const spin = (x, z, turns) => { for (let i = 0; i < turns; i++) [x, z] = [z, -x]; return [x + 0, z + 0]; };

export function place(grid, player) {
  if (!grid.cells.size) throw new Error("the design is empty");
  const { dx, dz } = player;
  const turns = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 3 : 1) : dz > 0 ? 2 : 0;
  const { min, max } = grid.bounds();
  const [x, z] = spin(-Math.round((min.x + max.x) / 2), min.z - GAP - 1, turns);
  return placeAt(grid, { x: Math.floor(player.x) + x, y: Math.floor(player.y), z: Math.floor(player.z) + z, turns });
}

export function placeAt(grid, anchor) {
  if (!grid.cells.size) throw new Error("the design is empty");
  const { min, max } = grid.bounds();
  const size = ["x", "y", "z"].map((k) => max[k] - min[k] + 1);
  if (Math.max(...size) > MAX) throw new Error(`the design is ${size.join("x")}; the limit is ${MAX} each way`);
  if (anchor.y + min.y < BOTTOM || anchor.y + max.y > TOP) throw new Error("the build would go outside the world");
  const cells = [], blocks = new Map();
  for (const c of grid.cells.values()) {
    if (FALLS.test(c.block) && c.y > min.y && (grid.get(c.x, c.y - 1, c.z) ?? "air") === "air") throw new Error(`${c.block} at ${c.x},${c.y},${c.z} would fall`);
    if (!blocks.has(c.block)) { let b = c.block; for (let i = 0; i < anchor.turns; i++) b = turnBlock(b); blocks.set(c.block, b); }
    const [x, z] = spin(c.x, -c.z, anchor.turns);
    cells.push({ x: anchor.x + x, y: anchor.y + c.y, z: anchor.z + z, block: blocks.get(c.block) });
  }
  const edge = (f) => Object.fromEntries(["x", "y", "z"].map((k) => [k, cells.reduce((a, c) => f(a, c[k]), cells[0][k])]));
  return { cells, from: edge(Math.min), to: edge(Math.max), anchor };
}
