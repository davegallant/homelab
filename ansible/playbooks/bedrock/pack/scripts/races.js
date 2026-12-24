// Races on foot, with best times. Pure: no Minecraft imports. Points are where feet stand: [x, y, z]; via has to be passed in order,
// so nobody can take a short cut. r and up are how far from a point counts. The numbers come from the trails in worldgen/ and
// worldgen/adventures.test.mjs checks them against those.
export const RACES = [
  { id: "pisa", name: "Up the Leaning Tower", goal: "Run up the stairs to the bells", start: [-992, 70, -31], via: [[-982, 87, -30], [-982, 103, -30], [-982, 119, -30]], end: [-982, 135, -30], r: 12, up: 2 },
  { id: "huayna", name: "Up Huayna Picchu", goal: "Follow the trail to the top of the peak", start: [578, 126, -838], via: [[600, 132, -890], [606, 145, -921], [586, 157, -944], [556, 169, -937], [552, 182, -907], [580, 194, -901], [575, 207, -926]], end: [572, 215, -916], r: 5, up: 4 },
  { id: "pyramid", name: "Up the Great Pyramid", goal: "Climb the steps outside to the top", start: [-3182, 71, 2796], via: [[-3212, 101, 2822], [-3245, 134, 2848], [-3219, 171, 2887]], end: [-3182, 209, 2914], r: 6, up: 4 },
  { id: "wall", name: "The Great Wall run", goal: "Run along the wall to the last tower in the east", start: [-797, 71, -98], via: [[-770, 79, -98], [-698, 113, -46], [-626, 120, -98], [-554, 130, -46], [-482, 124, -98]], end: [-410, 101, -46], r: 8, up: 9 },
  { id: "fuji", name: "The Mount Fuji run", goal: "Follow the lanterns to the summit", start: [-143, 68, -187], via: [[-37, 74, -251], [109, 94, -279], [186, 118, -450], [36, 142, -550], [-26, 165, -394], [115, 189, -442], [3, 213, -422]], end: [48, 258, -440], r: 8, up: 5 },
];
export const CIRCLE = 2.5, COUNT = 60, LONGEST = 20 * 60 * 20, JUMP = 9; // ticks to "Go", ticks until a race is given up, blocks nobody runs between two looks
const near = ([x, y, z], l, r, up) => Math.hypot(l.x - x - 0.5, l.z - z - 0.5) <= r && Math.abs(l.y - y) <= up;
export const inCircle = (race, l) => near(race.start, l, CIRCLE, 1.5);
export const secs = (ticks) => { const t = ticks / 20, m = Math.floor(t / 60); return m ? `${m}:${(t % 60).toFixed(1).padStart(4, "0")}` : `${t.toFixed(1)} s`; };
// One runner's race. update says what happened: "count", "go", "point", { ticks } at the end, or { off: why }
export class Run {
  constructor(race, now) { this.race = race; this.from = now; this.next = 0; this.going = false; }
  update(l, now, { flying = false, riding = false } = {}) {
    const { race, last } = this; this.last = { x: l.x, y: l.y, z: l.z };
    if (flying) return { off: "No flying in a race" }; if (riding) return { off: "Races are on foot" };
    if (!this.going) { if (!inCircle(race, l)) return { off: "Wait in the circle until it says go" }; if (now - this.from < COUNT) return "count"; this.going = true; this.from = now; return "go"; }
    if (last && Math.hypot(l.x - last.x, l.y - last.y, l.z - last.z) > JUMP) return { off: "You left the race" };
    if (now - this.from > LONGEST) return { off: "Time is up" };
    if (this.next < race.via.length) { if (!near(race.via[this.next], l, race.r, race.up)) return; this.next++; return "point"; }
    if (near(race.end, l, race.r, race.up)) return { ticks: now - this.from };
  }
  elapsed(now) { return now - this.from; }
}
// The board keeps everybody's best, fastest first: [{ id, name, ticks }]
export const enter = (board, who) => { const old = board.find((q) => q.id === who.id), record = !old || who.ticks < old.ticks; return { record, first: record && board.every((q) => q.id === who.id || who.ticks < q.ticks), board: [...board.filter((q) => q.id !== who.id), record ? who : { ...old, name: who.name }].sort((a, b) => a.ticks - b.ticks).slice(0, 50) }; };
export const top = (board, n = 3) => (board.length ? board.slice(0, n).map((q, i) => `${["§6", "§7", "§c"][i] ?? "§f"}${i + 1}. ${q.name}  ${secs(q.ticks)}§r`).join("\n") : "Nobody has run it yet");
