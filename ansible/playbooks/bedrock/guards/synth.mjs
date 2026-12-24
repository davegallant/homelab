// Bells, joining, loudness and OGG files, for make-sounds.mjs and make-carols.mjs. Needs ffmpeg
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
export const R = 24000, TAU = 2 * Math.PI;
export const hz = (n) => 440 * 2 ** ((n - 69) / 12), silence = (s) => new Float32Array(Math.round(s * R)), join = (...p) => { const o = new Float32Array(p.reduce((n, q) => n + q.length, 0)); let i = 0; for (const q of p) { o.set(q, i); i += q.length; } return o; };
// Notes [start, midi note, length] like a small bell: a few overtones that fade at their own speed
export function bells(notes, total, fade = 1.1) {
  const o = silence(total); for (const [t0, n, len = 1] of notes) { const f = hz(n), a = Math.round(t0 * R); for (let i = a; i < o.length; i++) { const t = (i - a) / R; if (t > len * 4) break; const rise = Math.min(1, t / 0.006); for (const [k, v, d] of [[1, 1, 1], [2, 0.35, 1.8], [3, 0.12, 2.6], [4.2, 0.06, 5]]) o[i] += rise * v * Math.exp((-t * d * fade) / len) * Math.sin(TAU * f * k * t); } }
  return level(o, 0.5);
}
export function level(o, top) { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); return o.map((v) => (v * top) / (m || 1)); }
export function ogg(dir, name, o, q = 3) { const raw = Buffer.alloc(o.length * 2); o.forEach((v, i) => raw.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2)); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(R), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", String(q), new URL(`${name}.ogg`, dir).pathname], { input: raw }); console.log(`${name}: ${(o.length / R).toFixed(1)} s`); }
// Adds these to the pack's sounds and keeps all others, so that each script can run without the other
export function define(sounds) { const f = new URL("pack/sounds/sound_definitions.json", import.meta.url), all = JSON.parse(readFileSync(f, "utf8")); Object.assign(all.sound_definitions, sounds); writeFileSync(f, JSON.stringify(all, null, 2) + "\n"); }
