// The World Menu in the kids' worlds. The shared world has its own menu in the castle pack.
import { world, system, ItemStack } from "@minecraft/server";
import { startTravel } from "./travel.js";
import { menu, startCleaner } from "./fun.js";

const STAR = "minecraft:nether_star", STAR_NAME = "§bWorld Menu";

function giveStar(p) {
  const bag = p.getComponent("minecraft:inventory")?.container;
  if (!bag) return;
  for (let i = 0; i < bag.size; i++) if (bag.getItem(i)?.nameTag === STAR_NAME) return;
  const star = new ItemStack(STAR, 1); star.nameTag = STAR_NAME; star.keepOnDeath = true; bag.addItem(star);
}
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => { if (itemStack.typeId === STAR) menu(source).catch((e) => console.warn(`[menu] ${e}`)); });
world.afterEvents.playerSpawn.subscribe(({ player }) => system.runTimeout(() => { if (player.isValid) giveStar(player); }, 20));
world.afterEvents.worldLoad.subscribe(() => { startTravel(); startCleaner(); });
