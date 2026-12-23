// The menu's choices. main.js decides who opens it and when.
import { world, system, TimeOfDay, WeatherType } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { travelMenu, isBuilder } from "./travel.js";
import { placeName } from "./rules.js";

const PLACES = "menu:places", MOST_PLACES = 20;
const PET = "menu_animal", MOST_PETS = 60, HERD = 3;
const ANIMALS = { Cats: "cat", Dogs: "wolf", Horses: "horse", Bunnies: "rabbit", Foxes: "fox", Pandas: "panda", Parrots: "parrot", Sheep: "sheep", Cows: "cow", Pigs: "pig", Chickens: "chicken", Llamas: "llama", Camels: "camel", Armadillos: "armadillo", Frogs: "frog", Dolphins: "dolphin" };
const dim = () => world.getDimension("overworld");
const places = () => JSON.parse(world.getDynamicProperty(PLACES) ?? "[]");
const savePlaces = (list) => world.setDynamicProperty(PLACES, JSON.stringify(list));
const inOverworld = (p) => p.dimension.id === "minecraft:overworld" || (p.sendMessage("Go back to the overworld first."), false);

async function choose(p, title, entries) {
  const f = new ActionFormData().title(title);
  for (const [text] of entries) f.button(text);
  const { selection } = await f.show(p);
  if (selection !== undefined && p.isValid) await entries[selection][1]();
}
export const menu = (p) => choose(p, "World Menu", isBuilder(p) ? [
  ["§9Visit another world", () => travelMenu(p)],
  ["Fly to a place", () => flyMenu(p)], ["Save this spot", () => savePlace(p)],
  ["Time of day", () => choose(p, "Time of day", Object.entries({ Morning: TimeOfDay.Day, Noon: TimeOfDay.Noon, Sunset: TimeOfDay.Sunset, Night: TimeOfDay.Night }).map(([n, t]) => [n, () => world.setTimeOfDay(t)]))],
  ["Weather", () => choose(p, "Weather", Object.entries({ Sunny: WeatherType.Clear, Rain: WeatherType.Rain, Thunderstorm: WeatherType.Thunder }).map(([n, w]) => [n, () => dim().setWeather(w)]))],
  ["Animals", () => choose(p, "Animals", [...Object.entries(ANIMALS).map(([n, type]) => [n, () => herd(p, type)]), ["§4Send the nearby ones home", () => sendHome(p)]])],
  ["§5Fireworks!", () => fireworks(p)],
] : [["§9Visit another world", () => travelMenu(p)], ["§5Fireworks!", () => fireworks(p)]]);

/* Places */
async function savePlace(p) {
  if (!inOverworld(p)) return;
  const { formValues } = await new ModalFormData().title("Save this spot").textField("What is this place called?", "My castle").show(p);
  if (!formValues || !p.isValid) return;
  const name = placeName(formValues[0]), { x, y, z } = p.location, list = places().filter((q) => q.name !== name);
  if (!name) return p.sendMessage("Give the place a name.");
  if (list.length >= MOST_PLACES) return p.sendMessage(`There are already ${MOST_PLACES} places. Forget one first.`);
  savePlaces([...list, { name, x, y, z, turn: p.getRotation().y }]);
  p.sendMessage(`Saved: ${name}`);
}
async function flyMenu(p) {
  const list = places();
  if (!list.length) return p.sendMessage("No places yet. Choose \"Save this spot\" where you want to come back to.");
  await choose(p, "Fly to a place", [
    ...list.map((q) => [q.name, () => { p.teleport(q, { dimension: dim(), rotation: { x: 0, y: q.turn } }); p.playSound("mob.endermen.portal"); }]),
    ["§4Forget a place", () => choose(p, "Forget which place?", list.map((q) => [q.name, () => savePlaces(places().filter((r) => r.name !== q.name))]))],
  ]);
}

/* Animals */
export function herd(p, type) {
  if (!inOverworld(p)) return;
  if (dim().getEntities({ tags: [PET] }).length + HERD > MOST_PETS) return p.sendMessage("That is a lot of animals! Send some home first.");
  const look = p.getViewDirection(), flat = Math.hypot(look.x, look.z) || 1, { x, y, z } = p.location;
  for (let i = 0; i < HERD; i++) dim().spawnEntity(`minecraft:${type}`, { x: x + (look.x / flat) * 4 + i - 1, y: y + 0.5, z: z + (look.z / flat) * 4 + (i % 2) }).addTag(PET);
}
export function sendHome(p) {
  // Named, tamed, saddled and leashed animals are somebody's pets.
  const gone = dim().getEntities({ tags: [PET], location: p.location, maxDistance: 48 }).filter((e) => !e.nameTag && !e.hasComponent("minecraft:is_tamed") && !e.hasComponent("minecraft:is_saddled") && !e.getComponent("minecraft:leashable")?.isLeashed);
  gone.forEach((e) => { dim().spawnParticle("minecraft:endrod", e.location); e.remove(); });
  p.sendMessage(`${gone.length} animals went home.`);
}

/* Fireworks: a row of loaded dispensers appears in mid-air, fires, and the blocks go back as they were */
// Its corner is remembered until it is gone, in case the server stops or the chunk unloads first.
const LAUNCHER = "menu:launcher";
let firing = false;
function clearLauncher() {
  const from = JSON.parse(world.getDynamicProperty(LAUNCHER) ?? "null");
  if (!from || !dim().isChunkLoaded(from) || !dim().isChunkLoaded({ ...from, x: from.x + 1, z: from.z + 4 })) return;
  for (let x = from.x; x <= from.x + 1; x++) for (let z = from.z; z <= from.z + 4; z++) {
    const b = dim().getBlock({ x, y: from.y, z });
    if (!/dispenser$|redstone_block$/.test(b.typeId)) continue;
    b.getComponent("minecraft:inventory")?.container?.clearAll(); // or the unused rockets rain down
    b.setType("minecraft:air");
  }
  world.setDynamicProperty(LAUNCHER);
}
export function startCleaner() { system.runInterval(() => { if (!firing) try { clearLauncher(); } catch (e) { console.warn(`[menu] ${e}`); } }, 100); }
export function fireworks(p) {
  if (firing || world.getDynamicProperty(LAUNCHER) || !inOverworld(p)) return;
  const look = p.getViewDirection(), flat = Math.hypot(look.x, look.z) || 1;
  const from = { x: Math.floor(p.location.x + (look.x / flat) * 12), y: Math.floor(p.location.y) + 6, z: Math.floor(p.location.z + (look.z / flat) * 12) - 2 }, to = { x: from.x + 1, y: from.y, z: from.z + 4 };
  const blocks = []; for (let x = from.x; x <= to.x; x++) for (let z = from.z; z <= to.z; z++) for (let y = from.y; y < from.y + 12; y++) blocks.push(dim().getBlock({ x, y, z }));
  if (blocks.some((b) => !b?.isAir)) return p.sendMessage("Fireworks need open sky in front of you.");
  firing = true;
  world.setDynamicProperty(LAUNCHER, JSON.stringify(from));
  let left = 24;
  const stop = () => { system.clearRun(id); firing = false; clearLauncher(); };
  const id = system.runInterval(() => {
    try {
      if (left-- <= 0) return stop();
      for (let z = from.z; z <= to.z; z++) dim().getBlock({ x: to.x, y: from.y, z }).setType(left % 2 ? "minecraft:redstone_block" : "minecraft:air");
    } catch { system.clearRun(id); firing = false; }
  }, 6);
  world.structureManager.place("worldmenu:launcher", dim(), from);
}
