import { Canvas } from "./canvas.mjs";
import { castle } from "./castle.mjs";
import { village } from "./village.mjs";
import { coaster, arena, lampChase, launcher } from "./rides.mjs";
export function build() {
  const c = new Canvas();
  village(c); castle(c); arena(c); coaster(c); lampChase(c); launcher(c);
  return c;
}
