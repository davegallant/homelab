// Makes the Shinkansen's sounds in pack/sounds/: a station melody, a chime with announcements in Japanese and English, and the
// sound of the ride. The tunes are our own; the real ones belong to the railways. Speech is Kokoro (Apache 2.0), run locally:
//   docker run -d --rm --name kokoro-tts -p 127.0.0.1:8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:v0.2.4
//   nix shell nixpkgs#ffmpeg -c node make-sounds.mjs
// After a change raise the version of the resource pack, as for the looks.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { LEG, DARK, speed, TOP } from "../pack/scripts/shinkansen.js";
const R = 24000, OUT = new URL("pack/sounds/shinkansen/", import.meta.url), TAU = 2 * Math.PI; mkdirSync(OUT, { recursive: true });
const hz = (n) => 440 * 2 ** ((n - 69) / 12), silence = (s) => new Float32Array(Math.round(s * R)), join = (...p) => { const o = new Float32Array(p.reduce((n, q) => n + q.length, 0)); let i = 0; for (const q of p) { o.set(q, i); i += q.length; } return o; };
// Notes [start, midi note, length] like a small bell: a few overtones that fade at their own speed
function bells(notes, total, fade = 1.1) {
  const o = silence(total); for (const [t0, n, len = 1] of notes) { const f = hz(n), a = Math.round(t0 * R); for (let i = a; i < o.length; i++) { const t = (i - a) / R; if (t > len * 4) break; const rise = Math.min(1, t / 0.006); for (const [k, v, d] of [[1, 1, 1], [2, 0.35, 1.8], [3, 0.12, 2.6], [4.2, 0.06, 5]]) o[i] += rise * v * Math.exp((-t * d * fade) / len) * Math.sin(TAU * f * k * t); } }
  return level(o, 0.5);
}
function level(o, top) { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); return o.map((v) => (v * top) / (m || 1)); }
function ogg(name, o, q = 3) { const raw = Buffer.alloc(o.length * 2); o.forEach((v, i) => raw.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2)); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(R), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", String(q), new URL(`${name}.ogg`, OUT).pathname], { input: raw }); console.log(`${name}: ${(o.length / R).toFixed(1)} s`); }
async function speak(voice, input, rate) {
  const r = await fetch("http://127.0.0.1:8880/v1/audio/speech", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "kokoro", voice, input, speed: rate, response_format: "pcm" }) }); if (!r.ok) throw new Error(await r.text());
  const b = Buffer.from(await r.arrayBuffer()), o = new Float32Array(b.length >> 1); for (let i = 0; i < o.length; i++) o[i] = b.readInt16LE(i * 2) / 32768;
  let a = 0, z = o.length; while (a < z && Math.abs(o[a]) < 0.01) a++; while (z > a && Math.abs(o[z - 1]) < 0.01) z--; return level(o.slice(Math.max(0, a - 500), z + 1500), 0.85); // without the silence at both ends
}
// Platform: a bright tune while the train waits to leave, five seconds. On board: a calm rising figure before each announcement
ogg("melody", bells([[0, 74], [0.3, 78], [0.6, 81], [0.9, 86, 1.3], [1.5, 83], [1.8, 81], [2.1, 78, 1.3], [2.7, 79], [3, 83], [3.3, 81], [3.6, 78], [3.9, 74, 1.6], [3.9, 66, 1.6], [0, 62, 1.6], [1.5, 67, 1.4], [2.7, 57, 1.4]], 5.6));
const CHIME = bells([[0, 67, 1], [0.3, 72, 1], [0.6, 76, 1], [0.9, 79, 1.6], [0.9, 64, 1.6], [0, 55, 1.4]], 2.2);
// Both announcements have to fit into one ride of 19 seconds
const NAMES = { bunker: ["バンカー・セントラル", "Bunker Central"], pyramid: ["ギザの、だいピラミッド", "the Great Pyramid"], machupicchu: ["マチュピチュ", "Machu Picchu"], pisa: ["ピサの、しゃとう", "the Leaning Tower of Pisa"],
  tajmahal: ["タージ・マハル", "the Taj Mahal"], greatwall: ["ばんりの、ちょうじょう", "the Great Wall of China"], himeji: ["ひめじじょう", "Himeji Castle"],
  claw: ["クラブ・クロー", "the Crab Claw"], fuji: ["ふじさん", "Mount Fuji"], colosseum: ["コロッセオ", "the Colosseum"], cntower: ["シーエヌ・タワー", "the CN Tower"],
  ranch: ["ロンロン、ぼくじょう", "Lon Lon Ranch"], chateau: ["シャトー・フロントナック", "the Château Frontenac"], palace: ["バッキンガム、きゅうでん", "Buckingham Palace"] };
for (const [id, [ja, en]] of Object.entries(NAMES)) { const say = async (j, e) => join(CHIME, await speak("jf_alpha", j, 0.95), silence(0.4), await speak("af_heart", e, 1));
  ogg(`welcome_${id}`, await say(`この電車は、${ja}ゆきです。`, `Welcome aboard. This train is bound for ${en}.`));
  ogg(`soon_${id}`, await say(`まもなく、終点、${ja}です。`, `We will soon arrive at ${en}.`)); }
// The ride: wind and a motor that follow the train's true speed, tick by tick
{ const v = [0]; for (let d = 0; d < LEG; d += v.at(-1)) v.push(speed(v.at(-1), Infinity)); for (let i = 0; i < DARK; i++) v.push(TOP); for (let left = LEG; left > 0.01; left -= v.at(-1)) v.push(speed(v.at(-1), left));
  const o = silence(v.length / 20), seed = { s: 7 }, noise = () => { seed.s = (Math.imul(seed.s, 1664525) + 1013904223) | 0; return seed.s / 2 ** 31; }; let low = 0, low2 = 0, ph = 0, ph2 = 0;
  for (let i = 0; i < o.length; i++) { const k = (i / R) * 20, j = Math.floor(k), s = (v[j] + ((v[j + 1] ?? 0) - v[j]) * (k - j)) / TOP, c = 0.01 + 0.07 * s; low += c * (noise() - low); low2 += c * (low - low2); ph += (TAU * (60 + 340 * s)) / R; ph2 += (TAU * (95 + 610 * s)) / R; const motor = (1 - 0.75 * s) * Math.min(1, s * 12); o[i] = low2 * 2.4 * s * (1 + 0.15 * Math.sin((TAU * i) / R / 3.1)) + 0.05 * motor * (Math.sin(ph) + 0.6 * Math.sin(ph2)); }
  ogg("ride", level(o, 0.35), 0); }
// Not placed anywhere in the world: a rider would be out of earshot within a second
const flat = (f, volume, stream = true) => ({ category: "ui", min_distance: 100000, max_distance: 100000, sounds: [{ name: `sounds/shinkansen/${f}`, volume, is3D: false, stream }] });
writeFileSync(new URL("../sound_definitions.json", OUT), JSON.stringify({ format_version: "1.14.0", sound_definitions: Object.fromEntries([["melody", 0.7], ...Object.keys(NAMES).flatMap((id) => [[`welcome_${id}`, 1], [`soon_${id}`, 1]]), ["ride", 0.6]].map(([f, v]) => [`pimp.shinkansen.${f}`, flat(f, v)])) }, null, 2) + "\n");
