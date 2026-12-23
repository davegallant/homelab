// Local coordinates: x, z are 0..159 inside the site; y=0 is the first block above ground.
export const SIZE = 160;
export const MIN_Y = -46;
export const MAX_Y = 150;
// The design faces west; rotate() turns it to face south, towards the existing builds.
export const ORIGIN = { x: -176, y: 68, z: -176 };
export const STAGES = ["foundations", "walls", "roofs", "village", "rides", "details", "redstone"];

export class Canvas {
  constructor() {
    this.cells = new Map();
    this.stage = 0;
    this.order = 0;
  }
  at(name) {
    this.stage = STAGES.indexOf(name);
    if (this.stage < 0) throw new Error(`unknown stage ${name}`);
    return this;
  }
  key(x, y, z) {
    return ((y - MIN_Y) * SIZE + z) * SIZE + x;
  }
  set(x, y, z, block) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE || y < MIN_Y || y > MAX_Y)
      throw new Error(`outside site: ${x},${y},${z} ${block}`);
    this.cells.set(this.key(x, y, z), { x, y, z, block, stage: this.stage, order: this.order++ });
  }
  get(x, y, z) {
    return this.cells.get(this.key(x, y, z))?.block;
  }
  solid(x, y, z) {
    const b = this.get(x, y, z);
    return b === undefined ? y < 0 : b !== "air";
  }
  box(x1, y1, z1, x2, y2, z2, block) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
      for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++)
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++)
          this.set(x, y, z, typeof block === "function" ? block(x, y, z) : block);
  }
  // Rectangular walls without floor or ceiling.
  walls(x1, y1, z1, x2, y2, z2, block) {
    this.box(x1, y1, z1, x2, y2, z1, block); this.box(x1, y1, z2, x2, y2, z2, block);
    this.box(x1, y1, z1, x1, y2, z2, block); this.box(x2, y1, z1, x2, y2, z2, block);
  }
  disc(cx, y, cz, r, block, inner = -1) {
    const R = Math.ceil(r);
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dz);
        if (d <= r + 0.3 && d > inner + 0.3) this.set(cx + dx, y, cz + dz, block);
      }
  }
  tube(cx, y1, y2, cz, r, block) {
    for (let y = y1; y <= y2; y++) this.disc(cx, y, cz, r, block, r - 1);
  }
}

const TURN = { west: "south", south: "east", east: "north", north: "west" };
const NUM = {
  weirdo_direction: { 0: 3, 1: 2, 2: 0, 3: 1 }, facing_direction: { 0: 0, 1: 1, 2: 4, 3: 5, 4: 3, 5: 2 },
  rail_direction: { 0: 1, 1: 0, 2: 4, 3: 5, 4: 3, 5: 2, 6: 9, 7: 6, 8: 7, 9: 8 },
};
export function turnBlock(b) {
  const [id, st] = b.split("|");
  if (!st) return b;
  return id + "|" + st.split(",").map((kv) => {
    const [k, v] = kv.split("=");
    if (NUM[k]) return `${k}=${NUM[k][v]}`;
    if (k === "pillar_axis") return `${k}=${{ x: "z", z: "x", y: "y" }[v]}`;
    if (k === "lever_direction") return `${k}=${v === "down_north_south" ? "down_east_west" : "down_north_south"}`;
    return `${k}=${TURN[v] ?? v}`;
  }).join(",");
}
export const turn = (x, z) => [z, SIZE - 1 - x];
export function rotate(c) {
  const out = new Canvas();
  for (const q of c.cells.values()) {
    const [x, z] = turn(q.x, q.z);
    out.cells.set(out.key(x, q.y, z), { ...q, x, z, block: turnBlock(q.block) });
  }
  return out;
}

// Greedy merge of equal neighbours into boxes, inside one stage. Redstone keeps placement order.
export function toOps(canvas) {
  const palette = [], ids = new Map();
  const id = (b) => { if (!ids.has(b)) { ids.set(b, palette.length); palette.push(b); } return ids.get(b); };
  const stages = STAGES.map(() => []);
  STAGES.forEach((name, s) => {
    const cells = [...canvas.cells.values()].filter((c) => c.stage === s && (c.block !== "air" || c.y < 0));
    if (name === "redstone") {
      cells.sort((a, b) => a.order - b.order);
      for (const c of cells) stages[s].push([c.x, c.y, c.z, c.x, c.y, c.z, id(c.block)]);
      return;
    }
    cells.sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x);
    const open = new Map(cells.map((c) => [canvas.key(c.x, c.y, c.z), c]));
    const same = (x, y, z, b) => x < SIZE && z < SIZE && open.get(canvas.key(x, y, z))?.block === b;
    const tall = name === "foundations";
    for (const c of cells) {
      if (!open.has(canvas.key(c.x, c.y, c.z))) continue;
      let x2 = c.x, z2 = c.z, y2 = c.y;
      while (same(x2 + 1, c.y, c.z, c.block)) x2++;
      const row = (y, z) => { for (let x = c.x; x <= x2; x++) if (!same(x, y, z, c.block)) return false; return true; };
      while (z2 + 1 < SIZE && row(c.y, z2 + 1)) z2++;
      const slab = (y) => { for (let z = c.z; z <= z2; z++) if (!row(y, z)) return false; return true; };
      while (y2 < MAX_Y && y2 - c.y < (tall ? 60 : 2) && slab(y2 + 1)) y2++;
      for (let y = c.y; y <= y2; y++) for (let z = c.z; z <= z2; z++) for (let x = c.x; x <= x2; x++) open.delete(canvas.key(x, y, z));
      stages[s].push([c.x, c.y, c.z, x2, y2, z2, id(c.block)]);
    }
  });
  return { palette, stages };
}
