import { world, system } from "@minecraft/server";
import { startBuild, resumeBuild, isDone } from "./builder.js";
import { startFeatures } from "./features.js";

// Console only: scriptevent pimp:build [force]
system.afterEvents.scriptEventReceive.subscribe((e) => {
  if (e.id === "pimp:build" && e.sourceType === "Server") startBuild(e.message.trim() === "force");
});
world.afterEvents.worldLoad.subscribe(() => {
  startFeatures(isDone);
  system.runTimeout(resumeBuild, 60);
});
