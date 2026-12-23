// Turns on an experiment in a level.dat: an 8-byte header, then little-endian NBT with byte tags in "experiments".
const tag = (type, name, value = Buffer.alloc(0)) => { const n = Buffer.from(name), head = Buffer.alloc(3); head[0] = type; head.writeUInt16LE(n.length, 1); return Buffer.concat([head, n, value]); };
export function withExperiment(file, name) {
  const body = file.subarray(8), key = tag(10, "experiments"), found = body.indexOf(key), on = Buffer.concat([name, "experiments_ever_used", "saved_with_toggled_experiments"].map((n) => tag(1, n, Buffer.from([1])))), kept = [];
  let from, to;
  if (found >= 0) {
    for (from = to = found + key.length; body[to] !== 0; ) { if (body[to] !== 1) throw new Error("unexpected tag in experiments"); const end = to + 3 + body.readUInt16LE(to + 1) + 1, entry = body.subarray(to, end); if (!on.includes(entry.subarray(0, -1))) kept.push(entry); to = end; }
  } else { if (body[0] !== 10) throw new Error("not a level.dat"); from = to = 3 + body.readUInt16LE(1); }
  const middle = found >= 0 ? [...kept, on] : [key, on, Buffer.from([0])], out = Buffer.concat([file.subarray(0, 8), body.subarray(0, from), ...middle, body.subarray(to)]);
  out.writeUInt32LE(out.length - 8, 4); return out;
}
