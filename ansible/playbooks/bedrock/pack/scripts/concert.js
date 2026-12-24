// VOXELLE live: where the stage, its screens and lamps are, the five members, the songs and what happens when. The group, its
// name and its songs are made up for this world. Pure: no Minecraft imports, so worldgen/ and guards/ can build and test it.
// u counts from the middle of the stage to the east (+x). The audience looks south at the stage, the group looks north.
export const CX = -18, G = 68, STAGE = { top: G + 2, z1: 24, z2: 35, half: 20 }, CENTRE = { z: 4, r: 4.6 }, HOME = 29; // top: the block people walk on; HOME: the row the group stands in
export const START = { x: CX, y: G + 2, z: -4 }, MERCH = { x: CX + 15, y: G + 2, z: -9 }; // the two buttons
export const inArena = (l, more = 0) => l.x > CX - 30 - more && l.x < CX + 31 + more && l.z > -22 - more && l.z < 46 + more && l.y > G - 8 && l.y < G + 40;
export const isStage = (u, z) => (z >= STAGE.z1 && z <= STAGE.z2 && Math.abs(u) <= STAGE.half) || (Math.abs(u) <= 2 && z > CENTRE.z && z < STAGE.z1) || Math.hypot(u, z - CENTRE.z) <= CENTRE.r;
export const onStage = (l) => isStage(Math.floor(l.x) - CX, Math.floor(l.z)) && l.y >= G + 2.9 && l.y < G + 5;

/* ---- The group. who: the number in guards/make-idols.mjs ---- */
export const GROUP = "VOXELLE", MEMBERS = [
  { id: "azure", name: "§bAzure", u: -8, line: "Hi! I'm Azure. I write our songs, one block at a time." },
  { id: "amber", name: "§eAmber", u: -4, line: "I'm Amber! Watch my spin in the second song. I practised it a thousand times!" },
  { id: "coral", name: "§dCoral", u: 0, line: "Welcome! I'm Coral, the leader. Press the big button and we'll start the show!" },
  { id: "jade", name: "§aJade", u: 4, line: "Jade here! Come up on stage while we sing, and you dance with us." },
  { id: "violet", name: "§5Violet", u: 8, line: "I'm Violet. Get a light stick at the shop by the gate. It sparkles to the beat!" },
];
export const MOVES = ["idle", "step", "point", "wave", "jump", "heart", "spin", "sway", "march", "clap", "bow"];
export const IDLE = 0, moveOf = (song, name) => song * MOVES.length + MOVES.indexOf(name); // the number the entity gets: each song has the moves in its own speed
// Formations: [u, steps forward] for each member. All are the same from the left and from the right
export const FORMS = {
  line: [[-8, 0], [-4, 0], [0, 0], [4, 0], [8, 0]], vee: [[-7, -2], [-3.5, 0], [0, 2.5], [3.5, 0], [7, -2]], arrow: [[-7, 2.5], [-3.5, 0.5], [0, -2], [3.5, 0.5], [7, 2.5]],
  wide: [[-13, 1], [-6, -2], [0, 2], [6, -2], [13, 1]], star: [[-4, 2.5], [-2.8, -2], [0, 0.6], [2.8, -2], [4, 2.5]], walk: [[-1.1, 12], [-1.1, 9], [0, 14.5], [1.1, 9], [1.1, 12]],
  centre: [[-2.8, 25.6], [-2.1, 22.9], [0, 27.6], [2.1, 22.9], [2.8, 25.6]],
};

/* ---- The crowd: two blocks of fans beside the runway, with room to walk between them and along the sides ---- */
export const FAN_LOOKS = 24, FAN_MOVES = ["idle", "sway", "clap", "jump", "wave"];
export const FANS = [-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, r) => [6.6, 9.2, 11.8].map((u, k) => ({ x: CX + 0.5 + side * (u + (r % 2 ? 0.5 : -0.1)), y: G + 1, z: 1.5 + r * 3 + (k % 2) * 0.8 })))).flat();
// What fan n does while the group makes a move. Not all of them do the same
const JOIN = { idle: "sway", step: "clap", point: "jump", wave: "wave", jump: "jump", heart: "wave", spin: "jump", sway: "sway", march: "clap", clap: "clap", bow: "wave" };
export const fanMove = (n, move, song) => song * FAN_MOVES.length + FAN_MOVES.indexOf(n % 5 === 3 && move !== "idle" ? "wave" : n % 7 === 5 ? "jump" : JOIN[move]);

/* ---- Songs ---- */
// beat: ticks. parts: [name, bars, screens, [move, formation] for every two bars]
export const SONGS = [
  { id: "blockstar", name: "Blockstar", beat: 10, parts: [
    ["intro", 4, "logo", [["march", "line"], ["point", "vee"]]], ["verse", 8, "tiles", [["step", "vee"], ["sway", "vee"], ["step", "arrow"], ["clap", "arrow"]]],
    ["pre", 4, "stripes", [["march", "line"], ["wave", "line"]]], ["chorus", 8, "stars", [["point", "vee"], ["jump", "vee"], ["point", "wide"], ["spin", "wide"]]],
    ["break", 4, "cubes", [["march", "star"], ["clap", "star"]]], ["chorus", 8, "stars", [["point", "vee"], ["jump", "wide"], ["wave", "arrow"], ["heart", "line"]]], ["end", 1, "logo", [["bow", "line"]]] ] },
  { id: "pixelheart", name: "Pixel Heart", beat: 9, parts: [
    ["intro", 4, "logo", [["sway", "line"], ["clap", "line"]]], ["verse", 8, "stripes", [["step", "star"], ["sway", "star"], ["step", "vee"], ["wave", "vee"]]],
    ["pre", 4, "tiles", [["march", "walk"], ["march", "centre"]]], ["chorus", 8, "hearts", [["heart", "centre"], ["jump", "centre"], ["heart", "centre"], ["spin", "centre"]]],
    ["break", 4, "cubes", [["clap", "centre"], ["point", "centre"]]], ["chorus", 8, "hearts", [["heart", "centre"], ["jump", "centre"], ["wave", "centre"], ["spin", "centre"]]], ["end", 1, "logo", [["bow", "centre"]]] ] },
];
export const bars = (s) => s.parts.reduce((n, [, b]) => n + b, 0), ticks = (s) => bars(s) * 4 * s.beat;
// What they say between the songs, each in a voice of guards/make-kpop.mjs
export const SAID = [
  { id: "coral", voice: "af_bella", text: "Hello, everybody! We are VOXELLE!" }, { id: "amber", voice: "af_nova", text: "Hold up your light sticks! Let me see them!" },
  { id: "violet", voice: "am_puck", text: "You are amazing! One more?" }, { id: "jade", voice: "am_michael", text: "This one is for all of you!" },
  { id: "azure", voice: "af_sky", text: "Thank you! Get home safely!" }, { id: "coral", voice: "af_bella", text: "We love you! See you at the next show!" },
];
export const OPENING = 130, PAUSE = 110, FINALE = 220, REST = 400; // REST: ticks until the next show can start
// The whole show as a list of what happens at which tick
export function plan() {
  const cues = [], add = (t, what, more = {}) => cues.push({ t, what, ...more }); let t = 0;
  const say = (first, at, gap) => [first, first + 1].forEach((n, i) => add(at + i * gap, "say", { n }));
  add(0, "cheer"); add(0, "screen", { scene: "logo" }); add(0, "dance", { move: "idle", form: "line", song: 0 }); say(0, 15, 52); t = OPENING;
  SONGS.forEach((s, song) => {
    if (song) { add(t, "cheer"); add(t, "dance", { move: "wave", form: "line", song }); add(t, "screen", { scene: "logo" }); say(2, t + 10, 48); t += PAUSE; }
    add(t, "song", { song }); let bar = 0; const at = (b) => t + b * 4 * s.beat;
    for (const [name, n, scene, steps] of s.parts) {
      steps.forEach(([move, form], i) => add(at(bar + i * 2), "dance", { move, form, song, long: Math.min(2, n) * 4 * s.beat, bars: bar + i * 2 }));
      add(at(bar), "screen", { scene }); if (name === "chorus") for (const b of [0, 4]) add(at(bar + b), "confetti"); if (name === "break") add(at(bar), "cheer");
      for (let b = 0; b < n * 4; b += 2) add(at(bar) + b * s.beat, "lamps", { n: bar * 2 + b / 2, long: 2 * s.beat, lively: name === "chorus" || name === "break" }); // every second beat: about once a second, never a strobe
      for (let b = 0; b < n * 4; b++) add(at(bar) + b * s.beat, "beat", { n: bar * 4 + b }); bar += n;
    }
    t += ticks(s);
  });
  add(t, "cheer"); add(t, "dance", { move: "wave", form: "centre", song: 1 }); say(4, t + 20, 60); for (let k = 0; k < 22; k++) add(t + 6 + k * 8, "firework", { n: k }); add(t + 60, "confetti"); add(t + 120, "dance", { move: "bow", form: "centre", song: 1, long: 60 }); add(t + FINALE, "end");
  return cues.sort((a, b) => a.t - b.t);
}

/* ---- Screens. Rows from the top, columns from the left as the audience sees it, which is from the east ---- */
export const WALL = { z: 36, top: G + 17, wide: 35, high: 14 }, SIDES = [21, -27].map((u) => ({ z: 35, top: G + 14, u, wide: 7, high: 8 }));
export const COLOURS = { k: "black_concrete", w: "sea_lantern", p: "pearlescent_froglight", y: "ochre_froglight", g: "verdant_froglight", m: "magenta_concrete", b: "light_blue_concrete", v: "purple_concrete", r: "pink_concrete", c: "cyan_concrete", o: "orange_concrete" }, OWN = ["b", "y", "m", "g", "v"]; // OWN: the members' colours
const FONT = { V: "1001100110010110", O: "0110100110011001", X: "1001011001101001", E: "1111100011101000", L: "1000100010001000" }, LAST = { V: "0110", O: "0110", X: "1001", E: "1111", L: "1111" };
export const letter = (c, r) => { const i = Math.floor(c / 5), q = c - i * 5, l = GROUP[i]; return l && q < 4 && r >= 0 && r < 5 && (r === 4 ? LAST[l] : FONT[l].slice(r * 4, r * 4 + 4))[q] === "1"; };
const HEART = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"], STAR = ["0001000", "0011100", "1111111", "0111110", "0110110", "1100011"], CUBE = ["0111110", "1100011", "1010101", "1001001", "1001001", "0111110"], hit = (pic, c, r) => pic[r]?.[c] === "1";
const five = (pic, c, r, bg) => { const i = Math.floor(c / 7), up = i % 2 ? 2 : 6; return hit(pic, c % 7, r - up) ? OWN[i] : bg; };
export const SCENES = {
  logo: (c, r) => (letter(c, r - 2) ? "wp"[Math.floor(c / 5) % 2] : r >= 9 && r <= 11 && c % 7 > 1 && c % 7 < 5 ? OWN[Math.floor(c / 7)] : "k"),
  tiles: (c, r) => ((Math.floor(c / 5) + Math.floor(r / 5)) % 2 ? "v" : c % 5 === 2 && r % 5 === 2 ? "p" : "k"), stripes: (c, r) => ["k", "m", "k", "b"][Math.floor((c + r) / 4) % 4],
  stars: (c, r) => five(STAR, c, r, "k"), hearts: (c, r) => five(HEART, c, r, r > 11 ? "r" : "k"), cubes: (c, r) => five(CUBE, c, r, (c + r) % 7 === 0 ? "c" : "k"),
};
// The small screens show a graph that goes up and down; n counts the beats in pairs
export const graph = (side, c, r, n) => { const h = 2 + Math.round(2.5 * (1 + Math.sin(n * 1.7 + c * 1.3 + side * 2))), up = SIDES[0].high - 1 - r; return up < h ? (up > 5 ? "m" : up > 2 ? "r" : "b") : "k"; };
export const wallCells = [], sideCells = [];
for (let r = 0; r < WALL.high; r++) for (let c = 0; c < WALL.wide; c++) wallCells.push({ x: CX + 17 - c, y: WALL.top - r, z: WALL.z, c, r });
SIDES.forEach((s, side) => { for (let r = 0; r < s.high; r++) for (let c = 0; c < s.wide; c++) sideCells.push({ x: CX + s.u + 6 - c, y: s.top - r, z: s.z, c, r, side }); });
// The lamps in the stage's edge
export const edge = []; for (let z = -2; z < STAGE.z2; z++) for (let u = -STAGE.half; u <= STAGE.half; u++) if (isStage(u, z) && [[1, 0], [-1, 0], [0, -1], [0, 1]].some(([a, b]) => !isStage(u + a, z + b))) edge.push({ x: CX + u, y: STAGE.top, z });
export const EDGE = "p", edgeColour = (i, n, lively) => (lively ? ["p", "w", "y", "g"][(Math.floor(i / 4) + n) % 4] : ["p", "w"][(Math.floor(i / 6) + n) % 2]);
// The spotlights in the truss, and where each points
export const SPOTS5 = [-16, -8, 0, 8, 16].map((u) => ({ x: CX + u + 0.5, y: G + 20.4, z: 26.5 })), TINTS = { azure: [0.35, 0.75, 1], amber: [1, 0.85, 0.3], coral: [1, 0.4, 0.75], jade: [0.4, 1, 0.55], violet: [0.7, 0.4, 1] };
export const STICK = { item: "minecraft:breeze_rod", name: `§d${GROUP} light stick`, lore: "§7Hold it up at the show" };
