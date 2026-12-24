import { world, system, TextPrimitive } from "@minecraft/server";
import { line } from "./stationsigns.js";
import { SIGNS } from "./signpoints.js";

// Floating labels for the landmarks built from worldgen/landmarks.mjs: what it is, where, when, and one fact
export function startSigns() {
  system.runTimeout(() => {
    for (const { at: [x, y, z], text } of Object.values(SIGNS)) {
      try { const t = new TextPrimitive({ x: x + 0.5, y, z: z + 0.5 }, text + line({ x, z })); t.scale = 1.5; world.primitiveShapesManager.addText(t, world.getDimension("overworld")); } catch (e) { console.warn(`[pimp] sign: ${e}`); }
    }
    console.warn(`[pimp] ${Object.keys(SIGNS).length} landmark signs up`);
  }, 60);
}
