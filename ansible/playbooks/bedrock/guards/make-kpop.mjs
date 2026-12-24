// VOXELLE's two songs and the crowd, for the concert. Everything is made here: tunes, chords and drums were written for this world.
// The songs follow the parts in pack/scripts/concert.js, so the dance fits the music.
//   nix shell nixpkgs#ffmpeg -c node make-kpop.mjs [voices]     voices: also speaks the members' lines, with kokoro-tts as in make-sounds.mjs
import { mkdirSync } from "node:fs";
import { R, TAU, define, hz, level, ogg, silence } from "./synth.mjs";
import { SONGS, SAID, bars, ticks } from "../pack/scripts/concert.js";
const OUT = new URL("pack/sounds/concert/", import.meta.url), START = process.argv[1] === new URL(import.meta.url).pathname;
let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed / 0x3fffffff) - 1; };
const saw = (p) => 2 * (p - Math.floor(p + 0.5)), sq = (p, w = 0.5) => (p - Math.floor(p) < w ? 1 : -1), tri = (p) => 2 * Math.abs(saw(p)) - 1;
// Adds f(t) from t0 on, for len seconds
const add = (o, t0, len, f) => { const a = Math.round(t0 * R), n = Math.min(o.length - a, Math.round(len * R)); for (let i = 0; i < n; i++) o[a + i] += f(i / R); };
const env = (t, len, a = 0.005, r = 0.05) => Math.min(1, t / a, Math.max(0, (len - t) / r));
// A filter that lets the low (or the high) part through, with a peak at the edge
function filter(o, cut, q = 0.8, high = false) { let l = 0, b = 0; for (let i = 0; i < o.length; i++) { const f = 2 * Math.sin((Math.PI * Math.min(typeof cut === "function" ? cut(i / R) : cut, R / 6.5)) / R); l += f * b; const h = o[i] - l - q * b; b += f * h; o[i] = high ? h : l; } return o; }
function echo(o, time, back, mix) { const d = Math.round(time * R), w = Float32Array.from(o); for (let i = d; i < o.length; i++) w[i] += w[i - d] * back; for (let i = d; i < o.length; i++) o[i] += w[i - d] * mix; return o; }
function room(o, mix) { const w = new Float32Array(o.length); for (const [ms, g] of [[29.7, 0.74], [37.1, 0.72], [41.1, 0.7], [43.7, 0.68]]) { const d = Math.round((ms / 1000) * R), c = new Float32Array(o.length); for (let i = 0; i < o.length; i++) { c[i] = o[i] + (i >= d ? c[i - d] * g : 0); w[i] += c[i] / 4; } } for (let i = 0; i < o.length; i++) o[i] += w[i] * mix; return o; }

/* ---- Tunes. Eighth notes as midi numbers, 0 rests, "-" holds the note before; one line is a bar ---- */
const _ = "-", T = {
  blockstar: { chords: { verse: ["Am", "Am", "F", "G"], pre: ["Dm", "Em", "F", "G"], chorus: ["F", "G", "Em", "Am", "F", "G", "Am", "C"], intro: ["Am", "F"], break: ["Am", "Am", "F", "G"], end: ["Am"] },
    verse: [[69, 0, 69, 0, 72, 69, 0, 67], [0, 0, 64, 67, 69, _, 0, 0], [65, 0, 65, 0, 69, 65, 0, 67], [0, 0, 67, 69, 71, _, 74, 0], [69, 0, 69, 0, 72, 74, 0, 72], [0, 0, 69, 72, 74, _, 0, 0], [77, 0, 76, 0, 74, 72, 0, 74], [_, 0, 71, 72, 74, _, _, 0]],
    pre: [[65, _, 69, _, 74, _, 72, 74], [67, _, 71, _, 76, _, 74, 76], [69, _, 72, _, 77, _, 76, 77], [79, _, _, _, 79, 80, 0, 0]],
    chorus: [[81, 0, 79, 77, 76, 0, 77, 0], [79, 0, 74, 71, 0, 71, 74, 76], [71, 0, 71, 74, 76, 0, 79, 77], [76, _, _, 72, 0, 74, 72, 0], [81, 0, 79, 77, 76, 0, 77, 81], [83, 0, 79, 74, 0, 79, 81, 83], [84, _, 83, 81, 0, 79, 81, _], [79, _, _, 0, 76, 79, 81, 83]],
    intro: [[81, 0, 0, 81, 0, 79, 76, 0], [77, 0, 0, 77, 0, 76, 72, 74]], break: [[69, 69, 0, 69, 0, 72, 0, 69], [69, 69, 0, 69, 0, 74, 72, 0], [65, 65, 0, 65, 0, 69, 0, 65], [67, 67, 0, 71, 0, 74, 79, 0]], end: [[81, _, _, _, _, _, 0, 0]] },
  pixelheart: { chords: { verse: ["Bm", "G", "D", "A"], pre: ["G", "A", "Bm", "A"], chorus: ["D", "A", "Bm", "G", "D", "A", "G", "A"], intro: ["D", "G"], break: ["Bm", "Bm", "G", "A"], end: ["D"] },
    verse: [[66, 0, 66, 69, 0, 71, 0, 69], [67, _, 0, 62, 64, 66, 0, 0], [69, 0, 69, 74, 0, 73, 0, 69], [71, _, 69, 0, 64, 66, 69, 0], [66, 0, 66, 69, 0, 74, 0, 73], [71, _, 0, 67, 69, 71, 0, 0], [74, 0, 73, 69, 0, 66, 69, 0], [76, _, _, 0, 73, 74, 76, 0]],
    pre: [[71, _, _, 74, _, _, 79, _], [73, _, _, 76, _, _, 81, _], [74, _, _, 78, _, _, 83, _], [81, _, _, _, 0, 81, 82, 83]],
    chorus: [[78, 0, 81, 0, 78, 76, 74, 0], [76, 0, 0, 73, 0, 73, 76, 0], [74, 0, 78, 0, 74, 73, 71, 0], [71, 0, 74, 0, 76, _, 78, 0], [78, 0, 81, 83, 81, 0, 78, 0], [76, 0, 78, 0, 76, 73, 69, 0], [74, 0, 74, 76, 78, 0, 81, 0], [79, _, 78, 0, 76, 0, 73, 0]],
    intro: [[78, 0, 0, 81, 0, 0, 78, 0], [79, 0, 0, 83, 0, 81, 79, 0]], break: [[71, 0, 71, 74, 0, 71, 0, 0], [71, 0, 71, 78, 0, 76, 74, 0], [67, 0, 67, 74, 0, 71, 0, 0], [69, 0, 73, 0, 76, 0, 81, 0]], end: [[86, _, _, _, _, _, 0, 0]] },
};
const ROOT = { C: 48, D: 50, E: 52, F: 53, G: 55, A: 57, B: 59 }, chord = (n) => { const r = ROOT[n[0]], m = n.endsWith("m"); return [r, r + (m ? 3 : 4), r + 7].map((k) => (k > 58 ? k - 12 : k)); };
const notes = (rows, beat) => { const out = [], all = rows.flat(); all.forEach((n, i) => { if (n === _ || !n) return; let l = 1; while (all[i + l] === _) l++; out.push([(i * beat) / 2, n, (l * beat) / 2]); }); return out; };
export const TUNES = T;

function song(s) {
  const beat = s.beat / 20, bar = beat * 4, len = (ticks(s) / 20) + 1.5, t = T[s.id], new_ = () => silence(len), drums = new_(), bass = new_(), pad = new_(), lead = new_(), hook = new_(), vox = new_(), kicks = [];
  const kick = (at, v = 1) => { kicks.push(at); add(drums, at, 0.3, (x) => v * 0.95 * Math.exp(-x * 11) * Math.sin(TAU * (48 * x + 9 * (1 - Math.exp(-x * 28))))); }, hat = (at, v, l = 0.05) => { let p = 0; add(drums, at, l, (x) => { const n = rnd(), h = n - p; p = n; return v * h * Math.exp((-x * 4) / l) * 0.5; }); };
  const snare = (at, v = 1) => { let p = 0; add(drums, at, 0.22, (x) => { const n = rnd(), h = 0.6 * n - 0.4 * p; p = n; return v * (0.5 * h * Math.exp(-x * 18) + 0.35 * Math.exp(-x * 26) * Math.sin(TAU * 190 * x)); }); for (const d of [0.012, 0.024]) add(drums, at + d, 0.12, (x) => v * 0.22 * rnd() * Math.exp(-x * 30)); };
  const clap = (at, v = 0.6) => { for (const d of [0, 0.011, 0.023]) add(drums, at + d, 0.14, (x) => v * 0.4 * rnd() * Math.exp(-x * 34)); };
  let at0 = 0; for (const [i, [name, n]] of s.parts.entries()) {
    const T0 = at0 * bar, ch = t.chords[name], big = name === "chorus", seen = s.parts.slice(0, i).filter(([q]) => q === name).length;
    for (let b = 0; b < n; b++) { const t0 = T0 + b * bar, c = chord(ch[b % ch.length]), last = b === n - 1;
      if (name === "end") { kick(t0); snare(t0); for (const k of c) add(pad, t0, bar, (x) => 0.12 * Math.exp(-x * 1.5) * saw(x * hz(k + 12))); add(bass, t0, bar, (x) => 0.4 * Math.exp(-x * 1.6) * tri(x * hz(c[0] - 12))); continue; }
      // Drums: four to the floor in the chorus, a broken beat in the verse, a roll that grows before the chorus
      if (big) for (let q = 0; q < 4; q++) { kick(t0 + q * beat); hat(t0 + (q + 0.5) * beat, 0.8, 0.12); } else if (name === "verse") { kick(t0); kick(t0 + 1.5 * beat, 0.8); kick(t0 + 2.5 * beat, 0.9); } else if (name === "break") { kick(t0); kick(t0 + 0.75 * beat, 0.8); kick(t0 + 2 * beat); kick(t0 + 2.75 * beat, 0.8); } else if (name === "intro" && b > 1) { kick(t0); kick(t0 + 2 * beat); }
      if (name === "pre") { const k = [2, 2, 4, 8][b]; for (let q = 0; q < k; q++) if (!(last && q >= 6)) snare(t0 + (q * bar) / k, 0.35 + 0.1 * b + 0.03 * q); } else if (name !== "intro" || b > 1) { for (const q of [1, 3]) (name === "break" ? clap : snare)(t0 + q * beat, name === "break" ? 1 : 0.85); if (big) for (const q of [1, 3]) clap(t0 + q * beat); }
      if (name !== "pre") for (let q = 0; q < 16; q++) if (q % 2 === 0 || (big && q % 4 === 3) || (name === "verse" && q % 8 === 7)) hat(t0 + (q * beat) / 4, q % 4 ? 0.3 : 0.45);
      if (last && (name === "verse" || name === "break")) for (const q of [3, 3.25, 3.5, 3.75]) snare(t0 + q * beat, 0.5);
      // Bass, pads and a glittering line of single notes
      const r = c[0] - 12 < 34 ? c[0] : c[0] - 12; if (name === "pre") add(bass, t0, bar, (x) => 0.2 * env(x, bar) * tri(x * hz(r))); else for (const [q, l] of big ? [[0.5, 0.42], [1.5, 0.42], [2.5, 0.42], [3, 0.3], [3.5, 0.42]] : name === "intro" ? (b > 1 ? [[0, 1.5], [2, 1.5]] : []) : [[0, 1.2], [1.5, 0.4], [2.5, 0.9], [3.5, 0.4]]) { const f = hz(r + (q === 3 ? 12 : 0)), d = l * beat; add(bass, t0 + q * beat, d, (x) => env(x, d, 0.004, 0.03) * (0.34 * tri(x * f) + 0.16 * sq(x * f, 0.35))); }
      if (big) add(bass, t0, beat * 0.45, (x) => 0.4 * env(x, beat * 0.45) * tri(x * hz(r)));
      for (const k of c) for (const d of [-0.12, 0.09]) { const f = hz(k + 12 + d), g = big ? 0.085 : name === "pre" ? 0.05 + 0.012 * b : 0.045; add(pad, t0, bar, (x) => g * env(x, bar, 0.03, 0.05) * saw(x * f)); }
      if (big || name === "intro" || (name === "verse" && b > 3)) for (let q = 0; q < 16; q++) { const f = hz(c[[0, 1, 2, 1][q % 4]] + (q % 8 < 4 ? 24 : 36)); add(hook, t0 + (q * beat) / 4, 0.16, (x) => (big ? 0.07 : 0.055) * Math.exp(-x * 22) * sq(x * f, 0.25)); }
      if (name === "pre") { let p = 0; add(hook, t0, bar, (x) => { const v = rnd(), h = v - p; p = v; return h * 0.035 * ((b + x / bar) / 4) ** 2 * 3; }); } // wind that rises
    }
    // The tune: a bright lead, doubled an octave up in the chorus. In the second chorus also a third voice below
    const rows = Array.from({ length: n }, (_1, b) => t[name][b % t[name].length]);
    for (const [q, n1, l] of notes(rows, beat)) { const t0 = T0 + q, d = Math.max(0.12, l * 0.92), f = hz(n1), soft = name === "verse" || name === "pre", vib = (x) => (x > 0.18 ? 0.004 * Math.sin(TAU * 5.6 * x) : 0);
      add(lead, t0, d + 0.05, (x) => { const e = env(x, d + 0.05, 0.008, 0.05), w = x * (1 + vib(x) / 6); return (soft ? 0.17 : 0.2) * e * (soft ? 0.65 * tri(w * f) + 0.3 * sq(w * f, 0.3) : 0.42 * saw(w * f) + 0.42 * saw(w * f * 1.007) + 0.25 * sq(w * f, 0.5)) * (0.55 + 0.45 * Math.exp(-x * 6)); });
      if (big) add(hook, t0, d, (x) => 0.05 * env(x, d) * Math.exp(-x * 5) * sq(x * f * 2, 0.5)); if (big && seen) add(lead, t0, d, (x) => 0.075 * env(x, d) * saw(x * hz(n1 - 12)));
      // An "ah" like a choir's: the same note through the resonances of a mouth
      if (big || name === "pre") for (const de of [-0.07, 0.06]) { const g = hz(n1 - 12 + de); add(vox, t0, d + 0.06, (x) => 0.12 * env(x, d + 0.06, 0.03, 0.06) * saw(x * g * (1 + vib(x)))); } }
    if (name === "break") for (let b = 0; b < n; b++) for (const q of [1, 3]) hey(vox, T0 + b * bar + q * beat, 0.7); if (big) for (let b = 1; b < n; b += 2) hey(vox, T0 + b * bar + 3.5 * beat, 0.45);
    if (big) { let p = 0; add(drums, T0, 1.8, (x) => { const v = rnd(), h = v - p; p = v; return 0.3 * h * Math.exp(-x * 2.6); }); } // a cymbal
    at0 += n;
  }
  // The mouth: two bands of the choir's sound
  const a = filter(Float32Array.from(vox), 850, 0.35), b = filter(filter(Float32Array.from(vox), 1500, 0.4), 700, 0.9, true), o = new_(), duck = new Float32Array(o.length).fill(1);
  for (const k of kicks) { const i0 = Math.round(k * R); for (let i = 0; i < 0.22 * R && i0 + i < duck.length; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.35 + (0.65 * i) / (0.22 * R)); } // everything makes room for the bass drum
  filter(pad, 2600, 0.9); filter(bass, 900, 0.8); echo(hook, beat * 0.75, 0.35, 0.3); room(echo(lead, beat * 0.75, 0.25, 0.18), 0.12); room(a, 0.25);
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(1.15 * (drums[i] * 0.85 + duck[i] * (bass[i] * 1.0 + pad[i] + hook[i]) + (0.35 + 0.65 * duck[i]) * lead[i] * 0.95 + a[i] * 0.55 + b[i] * 0.5));
  const fade = Math.round(0.4 * R); for (let i = 0; i < fade; i++) o[o.length - 1 - i] *= i / fade; return level(o, 0.86);
}
// Many people call "hey": noise and a falling voice through the mouth of an "ey"
function hey(o, at, v) { const l = 0.24, w = silence(l + 0.02); for (let k = 0; k < 6; k++) { const f = 190 + 45 * k + rnd() * 10, d = 0.01 + 0.01 * rnd(); add(w, Math.max(0, d), l, (x) => 0.16 * env(x, l, 0.015, 0.12) * saw(x * f * (1.08 - 0.35 * x))); } add(w, 0, 0.05, (x) => 0.2 * rnd() * (1 - x / 0.05)); add(o, at, l, (x) => v * w[Math.round(x * R)]); }
// The crowd: a roar of many voices that swells and goes, with whistles
function crowd(len) {
  const o = silence(len), swell = (t) => Math.min(1, t / 0.5) * Math.min(1, (len - t) / 1.8), n = silence(len); for (let i = 0; i < n.length; i++) n[i] = rnd(); const lo = filter(Float32Array.from(n), (t) => 900 + 250 * Math.sin(t * 2.1), 0.35), hi = filter(filter(n, 2600, 0.6), 1300, 0.8, true);
  for (let i = 0; i < o.length; i++) { const t = i / R; o[i] = swell(t) * (0.5 * lo[i] + 0.35 * hi[i]) * (0.85 + 0.15 * Math.sin(t * 9)); }
  for (let k = 0; k < 26; k++) { const t0 = 0.1 + Math.abs(rnd()) * (len - 1.6), f = 330 + Math.abs(rnd()) * 420, l = 0.5 + Math.abs(rnd()) * 0.6, g = 0.045; add(o, t0, l, (x) => g * swell(t0 + x) * env(x, l, 0.08, 0.3) * (Math.sin(TAU * f * x * (1.15 - 0.12 * x)) + 0.5 * Math.sin(TAU * 2 * f * x * (1.15 - 0.12 * x)))); }
  for (const t0 of [0.7, 1.9]) add(o, t0, 0.5, (x) => 0.05 * env(x, 0.5, 0.03, 0.1) * Math.sin(TAU * (1900 * x + 700 * Math.sin(x * 6) * 0.1))); return level(o, 0.6);
}
if (START) {
  mkdirSync(OUT, { recursive: true }); for (const s of SONGS) { const o = song(s); let e = 0; for (const v of o) e += v * v; console.log(`${s.name}: ${bars(s)} bars, loudness ${(10 * Math.log10(e / o.length)).toFixed(1)} dB`); ogg(OUT, s.id, o, 3); } ogg(OUT, "cheer", crowd(5.5), 2);
  // Between the songs they talk
  if (process.argv[2] === "voices") for (const [i, { voice, text }] of SAID.entries()) {
    const r = await fetch("http://127.0.0.1:8880/v1/audio/speech", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "kokoro", voice, input: text.replace("VOXELLE", "Voxelle"), speed: 1.05, response_format: "pcm" }) }); if (!r.ok) throw new Error(await r.text());
    const raw = Buffer.from(await r.arrayBuffer()), o = new Float32Array(raw.length >> 1); for (let k = 0; k < o.length; k++) o[k] = raw.readInt16LE(k * 2) / 32768; ogg(OUT, `say${i}`, level(room(echo(o, 0.16, 0.2, 0.2), 0.2), 0.8), 2);
  }
  define(Object.fromEntries([...SONGS.map((s) => s.id), "cheer", ...SAID.map((_1, i) => `say${i}`)].map((id) => [`pimp.concert.${id}`, { category: "ui", min_distance: 100000, max_distance: 100000, sounds: [{ name: `sounds/concert/${id}`, volume: id === "cheer" ? 0.4 : /^say/.test(id) ? 0.9 : 0.7, is3D: false, stream: true }] }])));
}
