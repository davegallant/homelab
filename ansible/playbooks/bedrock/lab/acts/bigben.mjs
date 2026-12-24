// Big Ben's clock: the four dials against the game's time, over an hour's turn. lab.mjs act acts/bigben.mjs -240.5 108 600.5
import { world } from "@minecraft/server";
import { cellAt, CELLS, clock, hands, HAND, HUB } from "./bigben.js";
export default async ({ dim, wait, check, log }) => {
  const wrong = () => { const t = clock(world.getTimeOfDay()), on = hands(t); let n = 0; for (let s = 0; s < 4; s++) for (const [u, v] of CELLS) { const id = dim.getBlock(cellAt(s, u, v))?.typeId.slice(10), dark = on.has(`${u},${v}`) && (u || v); if (!u && !v ? id !== HUB : (id === HAND) !== !!dark) n++; } return n; };
  const seen = async (time) => { world.setTimeOfDay(time); await wait(45); const t = clock(world.getTimeOfDay()); check(`all four dials show ${t.hour}:${String(t.minute).padStart(2, "0")}`, wrong() === 0, wrong()); };
  const cycle = world.gameRules.doDayLightCycle; world.gameRules.doDayLightCycle = true; await wait(100); for (const t of [3010, 9510, 12010, 18260]) await seen(t);
  world.setTimeOfDay(8975); await wait(60); const t = clock(world.getTimeOfDay()); check("the hour turns", t.hour === 15 && wrong() === 0, JSON.stringify(t)); await wait(320); log("three o'clock has been struck");
  const b = dim.getBlock(cellAt(0, 2, 2)); b.setType("minecraft:stone"); await seen(6010); check("a block somebody put there stays", b.typeId === "minecraft:stone"); b.setType("minecraft:white_stained_glass"); await seen(2010); world.gameRules.doDayLightCycle = cycle;
};
