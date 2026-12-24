// Who lives at the far landmarks: people to talk to, soldiers on their beat, and animals. Pure: guidelife.js brings them to life.
// near: how close somebody has to come. A soldier walks from at to to and back.
const wall = [[-770, 78, -98], [-698, 112, -46], [-626, 119, -98], [-554, 129, -46], [-482, 123, -98], [-410, 100, -46]]; // the towers of worldgen/greatwall.mjs
export const PEOPLE = [
  { id: "taj", look: "guide", name: "Arjun, garden guide", at: [-927.5, 65, -82.5], yaw: 0, site: "tajmahal" },
  { id: "pisa", look: "tourist", name: "Tourist holding up the tower", at: [-997.5, 70, -3.5], yaw: 180, site: "pisa" },
  { id: "himeji", look: "samurai", name: "Takeshi, samurai of the White Heron", at: [-601.5, 65, 208.5], yaw: -90, site: "himeji" },
  { id: "machu", look: "farmer", name: "Killa, farmer of the terraces", at: [527.5, 144, -712.5], yaw: -90, site: "machupicchu" },
  { id: "liberty", look: "ranger", name: "Ranger Rosa", at: [298.5, 65, -1204.5], yaw: 0, site: "liberty" },
  { id: "kruger", look: "ranger", talk: "bush", name: "Ranger Thandi", at: [610.5, 64, 996.5], yaw: 0, site: "kruger" },
  { id: "maya", look: "lifeguardess", talk: "pool", name: "Maya, lifeguard at the wave pool", at: [-649.5, 110, 541.5], to: [-642.5, 110, 541.5], yaw: 0, site: "lodge" },
  { id: "leo", look: "lifeguard", talk: "pool", name: "Leo, lifeguard at the slides", at: [-655.5, 110, 520.5], to: [-655.5, 110, 530.5], yaw: 90, site: "lodge" },
  { id: "zoe", look: "lifeguardess", talk: "pool", name: "Zoe, lifeguard at the rapids", at: [-634.5, 110, 511.5], yaw: -90, site: "lodge" },
  { id: "sam", look: "lifeguard", talk: "pool", name: "Sam, lifeguard at the hot tubs", at: [-639.5, 110, 563.5], yaw: 0, site: "lodge" },
  ...wall.map(([x, y, z], i) => ({ id: `wall${i}`, look: "soldier", name: "Soldier of the Great Wall", at: [x - 3.5, y + 7, z + 3.5], to: [x + 4.5, y + 7, z + 3.5], yaw: 0, site: "greatwall" })),
];
export const LOOKS = ["guide", "soldier", "tourist", "samurai", "farmer", "ranger", "lifeguard", "lifeguardess"]; // in the order of guards/make-guides.mjs
// kind, where, how many
export const HERDS = [
  { id: "llamas", kind: "llama", at: [533.5, 144, -703.5], n: 5, site: "machupicchu" }, { id: "terrace", kind: "llama", at: [575.5, 126, -780.5], n: 4, site: "machupicchu" },
  { id: "parrots", kind: "parrot", at: [-934.5, 65, -84.5], n: 4, site: "tajmahal" }, { id: "cats", kind: "cat", at: [-600.5, 65, 208.5], n: 3, site: "himeji" },
  { id: "towercats", kind: "cat", at: [-990.5, 70, -4.5], n: 3, site: "pisa" }, { id: "dolphins", kind: "dolphin", at: [332.5, 57, -1200.5], n: 3, site: "liberty" },
];
export const TALK = {
  guide: { hello: "Namaste! Welcome to the Taj Mahal.", facts: ["Emperor Shah Jahan built it for his wife Mumtaz, whom he missed very much. It took about 20 years.", "Elephants carried the marble here. More than 1,000 of them helped!", "The marble changes colour: pink in the morning, white at noon, golden by moonlight.", "It is the same on the left and on the right, like a butterfly. Go and check!", "The four towers lean outward a little, so that in an earthquake they would fall away from the tomb."] },
  soldier: { hello: "Halt! Oh, a friend. Welcome to the Great Wall.", facts: ["When we see danger we light a fire on the tower. The next tower sees it and lights theirs. A message runs faster than any horse!", "All the walls together are about 21,000 kilometres long. That is half way round the Earth.", "You cannot see the Wall from the Moon. That is only a story!", "The builders used sticky rice in the mortar. Rice! It still holds.", "Some of the towers were our bedrooms, and our kitchen too."] },
  tourist: { hello: "Quick, take a photo! I am holding up the tower.", facts: ["It began to lean before it was finished, because the ground on one side is soft.", "It took almost 200 years to build. They kept stopping because of wars.", "There are seven bells at the top, one for each note.", "Engineers made it a little straighter in 2001 by digging out soil under the high side.", "Climb the stairs inside: you can feel which way it leans!"] },
  samurai: { hello: "Welcome, traveller. This is the castle of the White Heron.", facts: ["It is called the White Heron because it looks like a bird about to fly.", "The path to the keep is a maze. Enemies got lost, and we watched them from above.", "Look for small holes in the walls: round, square and three-cornered ones for bows and guns.", "In over 400 years nobody ever took this castle in battle.", "There are said to be fish on the roof. They are there to protect the wood from fire."] },
  bush: { hello: "Sawubona! That means: I see you. Welcome to Kruger.", facts: ["The Big Five are the lion, the leopard, the elephant, the rhino and the buffalo. Look at one from near by, and it is on your list.", "Step on the yellow stones outside the gate, and I take you on a game drive.", "This park is almost as big as Wales, and older than most cars: it began in 1898.", "Animals drink in the morning and the evening. The hide at the waterhole is the best seat.", "We never feed them, and we never get out of the car near lions. Well, you can. These ones are full."] },
  pool: { hello: "Hi! I am a lifeguard here. Have fun, and walk, do not run!", facts: ["Four slides! The yellow and red pads are for the brave, light blue spins you down, and orange in the treehouse is for little ones.", "Stand on the lime green pad by the slide tower. It lifts you to the top.", "When you hear the horn, the waves are coming. Stand in the shallow end and let them push you to the beach.", "Tired? The Lazy River takes you round the treehouse. Step on the green pad.", "The big bucket holds a lot of water. When the bell rings, you have five seconds to run. Or to stay!", "The hot tubs are out on the terrace. They make you feel better, really."] },
  farmer: { hello: "Allillanchu! That means hello in Quechua.", facts: ["My steps on the mountain are fields. We grow potatoes and corn on them.", "We have hundreds of kinds of potatoes: purple, red, yellow, even blue!", "The stones fit so tightly that not even a sheet of paper goes between them.", "Nobody here had wheels for carts. People and llamas carried everything.", "Be nice to the llamas. An angry llama spits!"] },
  ranger: { hello: "Welcome to Liberty Island! I am Ranger Rosa.", facts: ["She was a birthday present from France, and came by ship in 350 pieces.", "She used to be shiny brown like a new penny. Rain and air turned the copper green.", "Her shoes would be size 879!", "The seven spikes on her crown stand for the seven seas and continents.", "On windy days she sways a little, and the torch sways twice as much."] },
};
// Where a soldier is at tick t: he stands watch, walks to the other end, stands again and walks back. i keeps them out of step
const SPEED = 0.06, STAND = 160;
export function beat({ at: a, to: b, yaw }, t, i = 0) {
  if (!b) return { x: a[0], y: a[1], z: a[2], yaw, walk: false };
  const far = Math.hypot(b[0] - a[0], b[2] - a[2]), leg = Math.round(far / SPEED), q = (t + i * 97) % (2 * (STAND + leg)), back = q >= STAND + leg, k = q % (STAND + leg), f = Math.max(0, k - STAND) / leg, on = back ? 1 - f : f, dir = back ? -1 : 1;
  return { x: a[0] + (b[0] - a[0]) * on, y: a[1], z: a[2] + (b[2] - a[2]) * on, yaw: k < STAND ? yaw : (Math.atan2(-(b[0] - a[0]) * dir, (b[2] - a[2]) * dir) * 180) / Math.PI, walk: k >= STAND };
}
