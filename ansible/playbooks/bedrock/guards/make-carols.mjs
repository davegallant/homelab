// The snow village's carols, played by our own bells. The tunes are in the public domain: Jingle Bells (1857), Deck the Halls
// (Welsh, 16th century) and Silent Night (1818).
//   nix shell nixpkgs#ffmpeg -c node make-carols.mjs
import { mkdirSync } from "node:fs";
import { bells, define, ogg } from "./synth.mjs";
import { CAROLS } from "../pack/scripts/northpole.js";
const OUT = new URL("pack/sounds/carols/", import.meta.url), KEY = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }; mkdirSync(OUT, { recursive: true });
// Notes as "e e:2 f#' -:1": a letter, # for sharp, ' an octave up and , down, how many beats after the colon; - is a rest
const notes = (text, beat, base) => { let t = 0; const out = []; for (const w of text.trim().split(/\s+/)) { const [, n, sharp, oct, len = "1"] = w.match(/^([a-g-])(#?)([',]?)(?::([\d.]+))?$/), l = +len * beat; if (n !== "-") out.push([t, base + KEY[n] + (sharp ? 1 : 0) + (oct === "'" ? 12 : oct === "," ? -12 : 0), Math.max(0.7, l * 1.6)]); t += l; } return [out, t]; };
const TUNES = {
  jingle: [0.27, `e e e:2 e e e:2 e g c:1.5 d:.5 e:4 f f f:1.5 f:.5 f e e e:.5 e:.5 e d d e d:2 g:2 e e e:2 e e e:2 e g c:1.5 d:.5 e:4 f f f:1.5 f:.5 f e e e:.5 e:.5 g g f d c:4`,
    `c:2 g,:2 c:2 g,:2 c:2 g,:2 c:2 c:2 f,:2 c:2 c:2 g,:2 d:2 a,:2 g,:2 g,:2 c:2 g,:2 c:2 g,:2 c:2 g,:2 c:2 c:2 f,:2 c:2 c:2 g,:2 g,:2 g,:2 c:4`],
  deck: [0.34, `${"g:1.5 f:.5 e d c d e c d:.5 e:.5 f:.5 d:.5 e:1.5 d:.5 c b, c:2 ".repeat(2)} d:1.5 e:.5 f d e:1.5 f:.5 g d e:.5 f#:.5 g a:.5 b:.5 c' b a g:2 g:1.5 f:.5 e d c d e c a:.5 a:.5 a:.5 a:.5 g:1.5 f:.5 e d c:2`,
    `${"c:2 c:2 c:2 c:2 g,:2 c:2 g,:2 c:2 ".repeat(2)} g,:2 g,:2 c:2 g,:2 c:2 a,:2 d:2 g,:2 c:2 c:2 c:2 c:2 f,:2 c:2 g,:2 c:2`],
  silent: [0.42, `${"g:1.5 a:.5 g e:3 ".repeat(2)} d':2 d' b:3 c':2 c' g:3 ${"a:2 a c':1.5 b:.5 a g:1.5 a:.5 g e:3 ".repeat(2)} d':2 d' f':1.5 d':.5 b c':3 e':3 c':1.5 g:.5 e g:1.5 f:.5 d c:5`,
    `c:3 c:3 c:3 c:3 g,:3 g,:3 c:3 c:3 f,:3 f,:3 c:3 c:3 f,:3 f,:3 c:3 c:3 g,:3 g,:3 c:3 c:3 c:3 g,:3 c:5`],
};
for (const id of CAROLS) { const [beat, tune, bass] = TUNES[id], [a, t1] = notes(tune, beat, 72), [b, t2] = notes(bass, beat, 48); if (Math.abs(t1 - t2) > 0.01) throw new Error(`${id}: the tune lasts ${(t1 / beat).toFixed(1)} beats, the bass ${(t2 / beat).toFixed(1)}`); ogg(OUT, id, bells([...a, ...b], t1 + 2.5, 1.3)); }
define(Object.fromEntries(CAROLS.map((id) => [`pimp.carol.${id}`, { category: "ui", min_distance: 100000, max_distance: 100000, sounds: [{ name: `sounds/carols/${id}`, volume: 0.45, is3D: false, stream: true }] }])));
