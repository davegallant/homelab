// The snow village: where things are, and when Santa gives something. Pure: no Minecraft imports, so worldgen/ can build and test it.
export const CENTRE = { x: 16, z: 328 }, GROUND = 68, NEAR = 46; // GROUND: the snow people walk on; NEAR: blocks from the middle that belong to it
// Six cottages. x, z is the middle of the house, door the side its door is on
export const HOUSES = [
  { x: -8, z: 310, door: "e", kind: "santa" }, { x: -11, z: 328, door: "e", kind: "workshop" }, { x: -8, z: 346, door: "e", kind: "toys" },
  { x: 40, z: 310, door: "w", kind: "bakery" }, { x: 43, z: 328, door: "w", kind: "post" }, { x: 40, z: 346, door: "w", kind: "stable" },
];
export const SANTA = { x: 22.5, y: GROUND + 1, z: 309.5, yaw: 145 }; // by his sleigh, with an eye on the gate
export const inVillage = (l, more = 0) => Math.hypot(l.x - CENTRE.x, l.z - CENTRE.z) < NEAR + more && l.y > GROUND - 14 && l.y < GROUND + 70;
export const CAROLS = ["jingle", "deck", "silent"], PAUSE = 1600; // PAUSE: ticks from the start of one carol to the next
export const ELVES = [{ x: -10.5, y: GROUND + 1, z: 330.5, yaw: -90 }, { x: 19.5, y: GROUND + 1, z: 305.5, yaw: 90 }, { x: 42.5, y: GROUND + 1, z: 330.5, yaw: 90 }]; // workshop, sleigh, post office
export const PEOPLE = [{ id: "santa", who: 0, at: SANTA, wave: true }, ...ELVES.map((at, i) => ({ id: `elf${i}`, who: 1, at, wave: i === 1 }))]; // who: the number in guards/make-people.mjs
// The day where the family lives, five hours behind the server's clock in winter: a present for each
export const dayOf = (ms) => new Date(ms - 5 * 3600e3).toISOString().slice(0, 10);
export const PRESENTS = [
  ["cake", 1, "Mrs. Claus's cake"], ["cookie", 24, "Cookies for the road"], ["elytra", 1, "Reindeer wings"], ["golden_apple", 5, "Snow globe apple"], ["music_disc_pigstep", 1, "The elves' favourite record"], ["spyglass", 1, "Santa's lookout"], ["trident", 1, "Icicle of the North Pole"],
  ["saddle", 1, "Rudolph's spare saddle"], ["goat_horn", 1, "Sleigh horn"], ["firework_rocket", 32, "Sleigh fuel"], ["diamond_helmet", 1, "Ice skating helmet"], ["name_tag", 3, "Gift tags"], ["totem_of_undying", 1, "Little gold elf"], ["beacon", 1, "Light from the top of the tree"],
].map(([id, amount, name]) => ({ id, amount, name }));
// A show starts once a night, from dusk on, when somebody is there
export const showTime = (time, day, last) => time >= 13200 && time < 21500 && day !== last;
