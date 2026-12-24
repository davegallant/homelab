// Ticking areas of 100 chunks at most that cover the bounds together: [x1, z1, x2, z2]
export function areas({ min, max }) {
  const [x1, z1, x2, z2] = [min[0], min[2], max[0], max[2]].map((v) => Math.floor(v / 16)), out = [];
  for (let x = x1; x <= x2; x += 10) for (let z = z1; z <= z2; z += 10) out.push([Math.max(min[0], x * 16), Math.max(min[2], z * 16), Math.min(max[0], x * 16 + 159), Math.min(max[2], z * 16 + 159)]);
  return out;
}
