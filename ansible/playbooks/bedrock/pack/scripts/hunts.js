// Treasure hunts: five riddles, each about a place with a chest. Pure: no Minecraft imports. Every player has their own step in every
// hunt, so any number can hunt at once. at: the chest's block, a free corner of a room (worldgen/adventures.test.mjs checks that).
export const HUNTS = [
  { id: "kings", name: "Gold of the Old Kings", prize: { item: "golden_helmet", name: "§6Crown of the Old Kings", lore: ["Found in five hidden chests", "by a true treasure hunter"] }, steps: [
    { at: [-113, 74, -116], riddle: "The king sits here and wears his crown,\nin a big blue castle above the town.", hint: "Look in a corner of the Throne Room of Schloss Himmelblau." },
    { at: [49, 71, 223], riddle: "Red coats stand guard in front of my door.\nInside are more books than you saw before.", hint: "Look in the library of Buckingham Palace, at the back on the left." },
    { at: [195, 65, 62], riddle: "Horses live here, and cows, and hens.\nI hide behind the tall round tower, my friends.", hint: "Look behind the silo at Lon Lon Ranch." },
    { at: [-310, 60, -73], riddle: "Lions once waited under the sand,\nin the biggest ring in all the land.", hint: "Look in the dark halls below the Colosseum's arena." },
    { at: [63, 269, -132], riddle: "I am so tall that I tickle the sky.\nTake the glass elevator, up very high!", hint: "Look in the SkyPod of the CN Tower." }] },
  { id: "pearl", name: "The Dragon's Pearl", prize: { item: "heart_of_the_sea", name: "§bThe Dragon's Pearl", lore: ["It glows when a brave", "treasure hunter holds it"] }, steps: [
    { at: [-104, 65, -653], riddle: "I pinch, but I am not alive.\nGo in at my back before you dive.", hint: "Look in the room inside the Crab Claw. The door is in the back." },
    { at: [161, 102, -320], riddle: "Tired climbers rest their feet\nin my first little house, with a fire for heat.", hint: "Look in the first hut on Mount Fuji's trail." },
    { at: [-612, 125, 297], riddle: "They call me the White Heron, yet I cannot fly.\nLook on the top floor, up near the sky.", hint: "Look on the top floor of Himeji Castle." },
    { at: [-921, 71, -202], riddle: "A king built this for the wife he had lost.\nTwenty thousand helped, whatever it cost.", hint: "Look by the screen in the middle of the Taj Mahal." },
    { at: [-415, 101, -41], riddle: "I am a dragon of stone on the hills.\nWalk east to my last tower, if you have the skills.", hint: "Look in the last watchtower in the east of the Great Wall." }] },
  { id: "compass", name: "The World Traveller's Compass", prize: { item: "recovery_compass", name: "§dThe World Traveller's Compass", lore: ["It has been to every corner", "of the world, and so have you"] }, steps: [
    { at: [-1068, 70, -36], riddle: "My tower leans, but it does not fall.\nI hide in the great white church by its wall.", hint: "Look in the cathedral beside the Leaning Tower of Pisa." },
    { at: [534, 131, -747], riddle: "High in the clouds is a city of stone.\nThe king had a house here with a yard of his own.", hint: "Look in the royal palace of Machu Picchu, near the city gate." },
    { at: [442, 118, -88], riddle: "Green roofs, a river, a tower so grand:\nthe most famous hotel in a snowy land.", hint: "Look in the lobby of the Château Frontenac." },
    { at: [-3179, 92, 2916], riddle: "Two million stones, all in a heap.\nInside is a room where a queen could sleep.", hint: "Look in the queen's chamber of the Great Pyramid." },
    { at: [320, 65, -1260], riddle: "She holds up a light and wears a green gown.\nLook in the museum before you go down.", hint: "Look in the museum under the Statue of Liberty." }] },
];
export const CHESTS = new Map(HUNTS.flatMap((h) => h.steps.map((s, i) => [s.at.join(), { hunt: h, step: i }])));
// What opening a chest does for somebody. mine: hunt id -> chests found so far, or undefined before they began
export function open(key, mine) {
  const c = CHESTS.get(key); if (!c) return; const { hunt, step } = c, at = mine[hunt.id];
  if (at === undefined) return { say: "new", hunt }; if (step < at) return { say: "again", hunt, step }; if (step > at) return { say: "early", hunt, step };
  return { say: step + 1 === hunt.steps.length ? "won" : "next", hunt, step, mine: { ...mine, [hunt.id]: at + 1 } };
}
// The chests this player is looking for now
export const wanted = (mine) => HUNTS.filter((h) => mine[h.id] !== undefined && mine[h.id] < h.steps.length).map((h) => h.steps[mine[h.id]]);
export const warmth = (d) => (d < 12 ? "§cVery hot! It is right here" : d < 40 ? "§6Hot! It is close" : d < 150 ? "§eWarm" : "§bCold: it is far away");
