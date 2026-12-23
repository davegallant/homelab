// The canvas a design draws on. x is the player's right, y is up from the ground, z is away from them.
// Directions in block states: north is away from the player, east is their right.
const BLOCK = /^[a-z0-9_]+(\|[a-z0-9_:]+=[a-z0-9_]+(,[a-z0-9_:]+=[a-z0-9_]+)*)?$/;
const NO_TURN = /[|,](direction|ground_sign_direction|vine_direction_bits|multi_face_direction_bits|coral_direction)=/;

export class Grid {
  cells = new Map();
  set(x, y, z, block) {
    if (!BLOCK.test(block)) throw new Error(`not a block: ${block}`);
    if (/^(soul_)?fire\b/.test(block)) throw new Error(`${block} spreads and burns things; use campfire, magma, shroomlight or orange glass`);
    if (NO_TURN.test(block)) throw new Error(`the kit cannot turn ${block}; use another block`);
    [x, y, z] = [x, y, z].map((v) => Math.round(v) + 0);
    this.cells.set(`${x},${y},${z}`, { x, y, z, block });
  }
  get(x, y, z) {
    return this.cells.get(`${Math.round(x)},${Math.round(y)},${Math.round(z)}`)?.block;
  }
  box(x1, y1, z1, x2, y2, z2, block) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++)
      for (let z = Math.min(z1, z2); z <= Math.max(z1, z2); z++)
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) this.set(x, y, z, block);
  }
  ball(cx, cy, cz, r, block) {
    const R = Math.ceil(r);
    for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++)
      if (Math.hypot(x, y, z) <= r + 0.3) this.set(cx + x, cy + y, cz + z, block);
  }
  bounds() {
    const min = { x: Infinity, y: Infinity, z: Infinity }, max = { x: -Infinity, y: -Infinity, z: -Infinity };
    for (const c of this.cells.values()) for (const k of ["x", "y", "z"]) { min[k] = Math.min(min[k], c[k]); max[k] = Math.max(max[k], c[k]); }
    return { min, max };
  }
}
