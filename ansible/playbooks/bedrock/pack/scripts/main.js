import { world, system } from "@minecraft/server";
import { startBuild, resumeBuild, isDone } from "./builder.js";
import { startFuji, resumeFuji } from "./fujibuild.js";
import { startCrab, resumeCrab } from "./crabbuild.js";
import { startFeatures } from "./features.js";
import { startStationSigns } from "./stationsignlife.js";
import { startSigns } from "./signs.js";
import { startElevator } from "./elevator.js";
import { startRanch } from "./ranchlife.js";
import { startArena } from "./arena.js";
import { startGuards } from "./guardlife.js";
import { startMummies } from "./mummylife.js";
import { startHatches } from "./hatchlife.js";
import { startShinkansen } from "./shinkansenlife.js";
import { startNorthpole } from "./northpolelife.js";
import { startConcert } from "./concertlife.js";
import { startBigBen } from "./bigbenlife.js";
import { startNiagara } from "./niagaralife.js";
import { startKruger } from "./krugerlife.js";
import { startAdventures } from "./adventures.js";
import { startPads } from "./padlife.js";
import { startSecrets } from "./secretlife.js";
import { startFetch } from "./fetchlife.js";
import { startGuides } from "./guidelife.js";
import { startProtection } from "./protectlife.js";

// Console only: scriptevent pimp:build [force], scriptevent pimp:fuji [force], scriptevent pimp:crab [force]
system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id === "pimp:build" && e.sourceType === "Server") startBuild(e.message.trim() === "force");
  if (e.id === "pimp:fuji" && e.sourceType === "Server") startFuji(e.message.trim() === "force");
  if (e.id === "pimp:arena" && e.sourceEntity?.typeId === "minecraft:player") startArena(e.sourceEntity); // same as the menu; used by lab/acts
  if (e.id === "pimp:crab" && e.sourceType === "Server") startCrab(e.message.trim() === "force");
});
world.afterEvents.worldLoad.subscribe(() => {
  startFeatures(isDone);
  startSigns();
  startStationSigns();
  startElevator();
  startRanch();
  startGuards();
  startMummies();
  startHatches();
  startShinkansen();
  startNorthpole();
  startConcert();
  startBigBen();
  startNiagara();
  startKruger();
  startAdventures();
  startPads();
  startSecrets();
  startFetch();
  startGuides();
  startProtection();
  system.runTimeout(resumeBuild, 60);
  system.runTimeout(resumeFuji, 80);
  system.runTimeout(resumeCrab, 100);
});
