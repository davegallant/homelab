import { Canvas } from "./canvas.mjs";
import { castle } from "./castle.mjs";
import { village } from "./village.mjs";
import { coaster, lampChase, launcher } from "./rides.mjs";
export function build() {
  const c = new Canvas();
  village(c); castle(c); coaster(c); lampChase(c); launcher(c);
  return c;
}
