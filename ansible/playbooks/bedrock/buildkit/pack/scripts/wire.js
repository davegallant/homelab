// No Minecraft imports, so the desktop tests can run it. ../../wire.mjs writes this format:
// block;block#x1,y1,z1,x2,y2,z2,block-number;... with positions relative to the build's lowest corner.
export function decode(text) {
  const [palette, boxes] = text.split("#");
  return { palette: palette.split(";"), boxes: boxes.split(";").map((b) => b.split(",").map(Number)) };
}
export function checksum(text) {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) >>> 0;
  return sum;
}
