// The landmark passport: one special place in each landmark, and what the stamps earn. Pure: no Minecraft imports.
// at: where feet stand, or several such places; r blocks around it, up blocks above or below. A new landmark needs one line here.
// worldgen/adventures.test.mjs checks that each place can be stood on and that no teleport of the World Menu ends inside one.
export const GOALS = [
  { id: "castle", name: "Schloss Himmelblau", hint: "A secret vault lies below the castle. Can you get in?", at: [-70, 68, -106], r: 4, up: 2 },
  { id: "claw", name: "Crab Claw", hint: "There is a room inside the claw. The door is in the back.", at: [-102, 65, -651], r: 3, up: 2 },
  { id: "torii", name: "Floating Torii", hint: "Swim out and pass under the red gate.", at: [-166, 62, -651], r: 8, up: 6 },
  { id: "pumpkin", name: "Yellow Pumpkin", hint: "Walk down the pier and touch the pumpkin.", at: [-102, 64, -686], r: 5, up: 2 },
  { id: "inari", name: "Thousand Gates", hint: "Walk up through the red gates, more than half of the way.", at: [-21, 103, -596], r: 6, up: 4 },
  { id: "fuji", name: "Mount Fuji", hint: "Climb to the very top.", at: [48, 258, -440], r: 10, up: 5 },
  { id: "cntower", name: "CN Tower", hint: "Take the glass elevator to the SkyPod.", at: [72, 269, -128], r: 13, up: 2 },
  { id: "ranch", name: "Lon Lon Ranch", hint: "Find the button in the paddock that calls Epona.", at: [148, 65, 13], r: 4, up: 3 },
  { id: "palace", name: "Buckingham Palace", hint: "Go up the Grand Staircase to the Throne Room.", at: [108, 78, 220], r: 7, up: 2 },
  { id: "frontenac", name: "Château Frontenac", hint: "Find the lounge high in the big tower.", at: [451, 172, -68], r: 12, up: 2 },
  { id: "pyramid", name: "Great Pyramid", hint: "Go inside and find the king's chamber.", at: [-3179, 114, 2928], r: 6, up: 2 },
  { id: "liberty", name: "Statue of Liberty", hint: "Climb all the way up into her crown.", at: [300, 183, -1280], r: 6, up: 2 },
  { id: "machupicchu", name: "Machu Picchu", hint: "Climb the tall peak behind the city.", at: [572, 215, -916], r: 5, up: 3 },
  { id: "pisa", name: "Leaning Tower of Pisa", hint: "Climb the stairs to the bells at the top.", at: [-982, 135, -30], r: 11, up: 2 },
  { id: "tajmahal", name: "Taj Mahal", hint: "Climb one of the four white towers.", at: [[-884, 110, -153], [-976, 110, -153], [-884, 110, -243], [-976, 110, -243]], r: 5, up: 2 },
  { id: "greatwall", name: "Great Wall of China", hint: "Walk west along the wall to the last watchtower.", at: [-770, 79, -98], r: 6, up: 8 },
  { id: "himeji", name: "Himeji Castle", hint: "Climb to the top floor of the white castle.", at: [-608, 125, 300], r: 7, up: 2 },
  { id: "bigben", name: "Big Ben", hint: "Climb the stairs behind the clock, up to the bells.", at: [-262, 187, 624], r: 7, up: 2 },
  { id: "eiffel", name: "Eiffel Tower", hint: "Go up to the third floor, the highest of all.", at: [262, 241, 824], r: 8, up: 2 },
  { id: "petra", name: "Petra", hint: "Find the back room of the Treasury in the rock.", at: [-2640, 71, 3200], r: 3, up: 2 },
  { id: "northpole", name: "Snow village", hint: "Visit the elf in the post office.", at: [42, 69, 330], r: 3, up: 2 },
  { id: "niagara", name: "Niagara Falls", hint: "Find the tunnel behind the falling water.", at: [-568, 67, 667], r: 4, up: 2 },
  { id: "kruger", name: "Kruger National Park", hint: "Climb the great rock to the lookout, past the lions.", at: [676, 86, 1051], r: 4, up: 2 },
  { id: "lodge", name: "Great Wolf Lodge", hint: "Climb to the top floor of the treehouse, in the middle of the lazy river.", at: [-640, 118, 530], r: 3, up: 2 },
  { id: "concert", name: "Concert", hint: "Walk down the runway to the golden block on the small stage.", at: [-18, 71, 4], r: 3, up: 2 },
  { id: "colosseum", name: "Colosseum", hint: "Sit in the emperor's box, in the first row.", at: [-264, 71, -95], r: 3, up: 2 },
];
const spots = ({ at }) => (Array.isArray(at[0]) ? at : [at]);
export const reached = (goal, { x, y, z }) => spots(goal).some(([a, b, c]) => Math.hypot(x - a - 0.5, z - c - 0.5) <= goal.r && Math.abs(y - b) <= goal.up);
// The stamps somebody at l gets who already has these
export const fresh = (l, have) => GOALS.filter((g) => !have.includes(g.id) && reached(g, l)).map((g) => g.id);
// Particle trails for 6 stamps, for 12, and for all
export const TRAILS = [
  { id: "stars", rank: "Explorer", name: "Star trail", need: 6, particle: "minecraft:endrod" },
  { id: "hearts", rank: "Globetrotter", name: "Heart trail", need: 12, particle: "minecraft:heart_particle" },
  { id: "gold", rank: "World Traveller", name: "Golden trail", need: GOALS.length, particle: "minecraft:totem_particle" },
];
// Trails stay earned, also when later landmarks raise the number for "all"
export const earned = (stamps, trails) => TRAILS.filter((t) => !trails.includes(t.id) && GOALS.filter((g) => stamps.includes(g.id)).length >= t.need).map((t) => t.id);
