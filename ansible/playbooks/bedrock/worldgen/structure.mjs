// Minimal little-endian NBT writer: a row of dispensers loaded with coloured firework rockets.
const T = { byte: 1, short: 2, int: 3, string: 8, list: 9, compound: 10, bytes: 7 };
const b = (v) => ["byte", v], sh = (v) => ["short", v], i = (v) => ["int", v], s = (v) => ["string", v];
const l = (type, v) => ["list", v, type], o = (v) => ["compound", v], ba = (v) => ["bytes", v];
const num = (n, m, v) => { const q = Buffer.alloc(n); q[m](v); return q; };
const str = (v) => { const q = Buffer.from(v); return Buffer.concat([num(2, "writeUInt16LE", q.length), q]); };
function body([t, v, sub]) {
  if (t === "byte") return num(1, "writeInt8", v);
  if (t === "short") return num(2, "writeInt16LE", v);
  if (t === "int") return num(4, "writeInt32LE", v);
  if (t === "string") return str(v);
  if (t === "bytes") return Buffer.concat([num(4, "writeInt32LE", v.length), Buffer.from(v)]);
  if (t === "list") return Buffer.concat([Buffer.from([v.length ? T[sub] : 0]), num(4, "writeInt32LE", v.length), ...v.map(body)]);
  return Buffer.concat([...Object.entries(v).map(([k, e]) => Buffer.concat([Buffer.from([T[e[0]]]), str(k), body(e)])), Buffer.from([0])]);
}
const rocket = (slot, n) => o({
  Slot: b(slot), Name: s("minecraft:firework_rocket"), Count: b(64), Damage: sh(0), WasPickedUp: b(0),
  tag: o({ Fireworks: o({ Flight: b(1 + (slot % 3)), Explosions: l("compound", [0, 1].map((k) => o({
    FireworkColor: ba([[1, 11, 14, 10, 12, 13, 9, 5, 15][(slot + n + k * 4) % 9]]), FireworkFade: ba([15]),
    FireworkFlicker: b(k), FireworkTrail: b(1), FireworkType: b([1, 2, 4, 0, 1][(slot + n) % 5]) }))) }) }),
});
export function launcherStructure(count) {
  const data = {};
  for (let x = 0; x < count; x++) data[x] = o({ block_entity_data: o({ id: s("Dispenser"), isMovable: b(1), x: i(0), y: i(0), z: i(x), Items: l("compound", Array.from({ length: 9 }, (_, k) => rocket(k, x))) }) });
  const root = o({
    format_version: i(1), size: l("int", [i(1), i(1), i(count)]),
    structure: o({
      block_indices: l("list", [l("int", Array(count).fill(i(0))), l("int", Array(count).fill(i(-1)))]), entities: l("compound", []),
      palette: o({ default: o({ block_palette: l("compound", [o({ name: s("minecraft:dispenser"), states: o({ facing_direction: i(1), triggered_bit: b(0) }), version: i(18168865) })]), block_position_data: o(data) }) }),
    }),
    structure_world_origin: l("int", [i(0), i(0), i(0)]),
  });
  return Buffer.concat([Buffer.from([10]), str(""), body(root)]);
}
