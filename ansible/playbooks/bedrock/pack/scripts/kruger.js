// Kruger National Park: which animals live where, what the ranger tells about them, and the way of the game drive.
// Pure: no Minecraft imports, so worldgen/ can build and test it. Heights and free places come from krugerdata.js, printed by worldgen/kruger-data.mjs.
import { DRIVE, SPOTS, PERCH, BOUGH } from "./krugerdata.js";
export const MIDDLE = { x: 672, z: 985 }, FAR = 170, inPark = (l) => l.x > 566 && l.x < 784 && l.z > 892 && l.z < 1080 && l.y > 55;
// The Big Five are the animals that hunters once found hardest to hunt on foot
export const KINDS = {
  lion: { name: "Lion", many: "Lions", five: true, rest: true, fact: "A lion sleeps up to 20 hours a day. You can hear one roar 8 kilometres away!" },
  leopard: { name: "Leopard", many: "A leopard", five: true, fact: "A leopard can carry food heavier than itself up into a tree, where nobody steals it." },
  elephant: { name: "African elephant", many: "Elephants", five: true, fact: "An elephant's trunk has about 40,000 muscles. You have around 650 in your whole body!" },
  rhino: { name: "White rhino", many: "White rhinos", five: true, fact: "A rhino's horn is made of keratin, just like your fingernails. Rangers guard them day and night." },
  buffalo: { name: "Cape buffalo", many: "Buffalo", five: true, fact: "Buffalo stand shoulder to shoulder with the calves in the middle, so that even lions think twice." },
  giraffe: { name: "Giraffe", many: "Giraffes", fact: "A giraffe's tongue is half a metre long and dark, so that it does not get sunburnt." },
  zebra: { name: "Plains zebra", many: "Zebras", fact: "No two zebras have the same stripes. Foals learn their mother's pattern in the first hours." },
  wildebeest: { name: "Blue wildebeest", many: "Wildebeest", fact: "A wildebeest calf can run minutes after it is born. Its other name, gnu, is the sound it makes." },
  impala: { name: "Impala", many: "Impalas", fact: "An impala jumps 3 metres high and 10 metres far. Rangers call them the bush's fast food: look at the M on their back!" },
  kudu: { name: "Greater kudu", many: "Kudus", fact: "A bull's horns make two and a half turns. The kudu is the sign of South Africa's national parks." },
  warthog: { name: "Warthog", many: "Warthogs", fact: "Warthogs run with their tail straight up like an aerial, so that the piglets can follow in tall grass." },
  hippo: { name: "Hippopotamus", many: "Hippos", wet: true, fact: "Hippos cannot really swim: they walk along the river's bed. Their skin makes its own pink sunscreen." },
  crocodile: { name: "Nile crocodile", many: "Crocodiles", fact: "Crocodiles were here before the last dinosaurs. They keep their mouth open to cool down." },
  hyena: { name: "Spotted hyena", many: "Hyenas", rest: true, fact: "Hyenas laugh when they are excited, and the females are the bosses." },
  cheetah: { name: "Cheetah", many: "Cheetahs", rest: true, fact: "A cheetah goes from 0 to 100 km/h in three seconds. It cannot roar: it purrs and chirps like a bird." },
  ostrich: { name: "Ostrich", many: "Ostriches", fact: "The ostrich is the biggest bird on Earth. It cannot fly, but it runs at 70 km/h, and its eye is bigger than its brain." },
  monkey: { name: "Vervet monkey", many: "Vervet monkeys", fact: "Vervets have different calls for eagle, leopard and snake. Hide your sandwich!" },
  eagle: { name: "African fish eagle", many: "A fish eagle", fact: "Its cry is called the voice of Africa. It snatches fish from the river with its feet." },
  vulture: { name: "White-backed vulture", many: "Vultures", fact: "Vultures keep the bush clean. When they circle, something has been eaten down there." },
};
export const FIVE = Object.keys(KINDS).filter((k) => KINDS[k].five);
// at: the middle of their ground, r: how far they roam; forms: 0 male or adult, then female and young, as in guards/make-wildlife.mjs
export const HERDS = [
  { id: "elephants", kind: "elephant", at: [716, 987], r: 11, forms: [1, 1, 2, 2] }, { id: "tusker", kind: "elephant", at: [742, 957], r: 9, forms: [0] },
  { id: "pride", kind: "lion", at: [668, 1035], r: 8, forms: [0, 1, 1, 2, 2] }, { id: "leopard", kind: "leopard", at: [700, 1020], r: 2, forms: [0], place: "bough" },
  { id: "rhinos", kind: "rhino", at: [649, 1007], r: 9, forms: [0, 0, 1] }, { id: "buffalo", kind: "buffalo", at: [668, 916], r: 9, forms: [0, 1, 1, 1, 2] },
  { id: "giraffes", kind: "giraffe", at: [694, 1003], r: 9, forms: [0, 1, 2] }, { id: "zebras", kind: "zebra", at: [674, 992], r: 11, forms: [0, 0, 0, 0, 1] },
  { id: "wildebeest", kind: "wildebeest", at: [690, 968], r: 10, forms: [0, 0, 0, 1] }, { id: "impalas", kind: "impala", at: [668, 1012], r: 10, forms: [0, 1, 1, 1, 1, 2, 2] },
  { id: "kudus", kind: "kudu", at: [640, 1033], r: 9, forms: [0, 1, 1] }, { id: "warthogs", kind: "warthog", at: [604, 1040], r: 8, forms: [0, 0, 1, 1] },
  { id: "hippos", kind: "hippo", at: [674, 939], r: 11, forms: [0, 0, 0, 1], place: "water" }, { id: "crocodiles", kind: "crocodile", at: [708, 938], r: 11, forms: [0, 0, 0], place: "shore" },
  { id: "hyenas", kind: "hyena", at: [628, 1054], r: 9, forms: [0, 0, 0, 1] }, { id: "cheetahs", kind: "cheetah", at: [716, 1012], r: 9, forms: [0, 0] },
  { id: "ostriches", kind: "ostrich", at: [724, 1004], r: 9, forms: [0, 1, 1] }, { id: "monkeys", kind: "monkey", at: [604, 979], r: 12, forms: [0, 0, 0, 1], place: "camp" },
  { id: "eagle", kind: "eagle", at: [645, 924], r: 1, forms: [0], place: "perch" }, { id: "vultures", kind: "vulture", at: [700, 1036], r: 1, forms: [0, 0, 0], place: "sky" },
];
export const spotsOf = (h) => (h.place === "bough" ? [BOUGH] : h.place === "perch" ? [PERCH] : h.place === "sky" ? h.forms.map((_, i) => [h.at[0] + i * 9, 104 + i * 4, h.at[1] - i * 7]) : SPOTS[h.id] ?? []);

/* ---- The game drive: a closed way along the road, by blocks from the camp's gate ---- */
const TABLE = []; { let s = 0; DRIVE.concat([DRIVE[0]]).forEach((q, i, all) => { if (i) s += Math.hypot(q[0] - all[i - 1][0], q[2] - all[i - 1][2]); TABLE.push([s, ...q]); }); }
export const LENGTH = TABLE.at(-1)[0];
export const where = (s) => { s = ((s % LENGTH) + LENGTH) % LENGTH; let a = 0, b = TABLE.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (TABLE[m][0] <= s) a = m; else b = m; } const p = TABLE[a], q = TABLE[b], f = (s - p[0]) / (q[0] - p[0] || 1), g = (k) => p[k] + (q[k] - p[k]) * f; return { x: g(1) + 0.5, y: g(2), z: g(3) + 0.5 }; };
export const heading = (s) => { const a = where(s - 2), b = where(s + 2); return (Math.atan2(a.x - b.x, b.z - a.z) * 180) / Math.PI; };
const near = (s) => { const q = where(s); return Math.min(...HERDS.filter((h) => !["sky", "camp"].includes(h.place)).map((h) => Math.max(0, Math.hypot(h.at[0] - q.x, h.at[1] - q.z) - h.r))); }, SLOW = Array.from({ length: Math.ceil(LENGTH) + 1 }, (_, s) => near(s) < 7);
export const pace = (s) => Math.min(SLOW[Math.floor(Math.max(0, Math.min(LENGTH, s)))] ? 0.17 : 0.27, 0.03 + Math.min(s, Math.max(0, LENGTH - s)) * 0.02); // blocks a tick: slower where animals are
export const RIDE = (() => { let s = 0, n = 0; while (s < LENGTH - 0.05 && n < 9000) { s += pace(s); n++; } return n; })(); // ticks
// Which side something is on for whoever looks along the way at s
export const side = (s, q) => { const a = where(s - 1), b = where(s + 1), dx = b.x - a.x, dz = b.z - a.z, u = q.x - b.x, v = q.z - b.z, c = dx * v - dz * u, d = dx * u + dz * v; return d > 0 && Math.abs(c) < d * 0.35 ? "ahead of us" : c > 0 ? "on your right" : "on your left"; };
// The yellow stones by the road where people get on, and where they get off again
const START = where(0), turn = (heading(0) * Math.PI) / 180;
export const PAD = { x: Math.floor(START.x + Math.cos(turn) * 3.6), z: Math.floor(START.z + Math.sin(turn) * 3.6), y: Math.round(START.y) - 1 };

/* ---- Who has seen what ---- */
export const looksAt = (eye, view, q, far = 30) => { const d = [q.x - eye.x, q.y - eye.y, q.z - eye.z], n = Math.hypot(...d); return n < far && (n < 4 || (d[0] * view.x + d[1] * view.y + d[2] * view.z) / n > 0.94); };
export const tally = (seen) => ({ five: FIVE.filter((k) => seen.includes(k)).length, all: seen.filter((k) => KINDS[k]).length, of: Object.keys(KINDS).length });
export const checklist = (seen) => { const line = (k) => `${seen.includes(k) ? "§a[x]" : "§7[ ]"} ${KINDS[k].name}§r`, t = tally(seen); return [`§6§lKruger checklist§r  Big Five ${t.five}/5, all animals ${t.all}/${t.of}`, FIVE.map(line).join("  "), ...Object.keys(KINDS).filter((k) => !KINDS[k].five).reduce((rows, k, i) => { if (i % 4 === 0) rows.push([]); rows.at(-1).push(line(k)); return rows; }, []).map((r) => r.join("  "))]; };

// post: which way the sign looks, in sixteenths of a turn from the south
export const SIGNS = [
  { at: [570, 64, 1039], post: 4, text: "§lKRUGER§r\nNATIONAL PARK\nSouth Africa\nsince 1898" }, { at: [622, 65, 1002], post: 0, text: "§lSkukuza§r\nRest Camp\nTrain station in\nthe reception" },
  { at: [627, 69, 1006], post: 4, text: "§lGame drives§r\nStep on the\nyellow stones" }, { at: [702, 67, 984], post: 4, text: "§lWaterhole hide§r\nQuiet, please:\nelephants" },
  { at: [661, 75, 1032], post: 8, text: "§lLookout§r\nUp the rock.\nMind the lions" }, { at: [646, 71, 981], post: 4, text: "§lSelati bridge§r\nThe train is a\nhotel now" },
  { at: [595, 65, 1029], post: 0, text: "§lLake Panic§r\nBird hide" }, { at: [693, 66, 951], post: 0, text: "§lSabie River§r\nCrocodiles!\nStay on the\nbridge" },
];
