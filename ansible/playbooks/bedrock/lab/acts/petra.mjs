// Walks from the forecourt through the Siq into the Treasury, then to the tomb that hides the way down and up the theatre.
//   lab.mjs act acts/petra.mjs -2639.5 71 3087.5
const WAY = [["the end of the Siq", [-2640, 3094], [-2641, 3099], [-2648, 3107], [-2645, 3115], [-2634, 3121], [-2630, 3128], [-2636, 3136], [-2644, 3141], [-2641, 3148], [-2640, 3155]],
  ["the Treasury's back room", [-2640, 3170], [-2640, 3190], [-2640, 3200]], ["the tomb with the way down", [-2640, 3180], [-2640, 3166], [-2666, 3161], [-2680, 3160], [-2680, 3150]], ["the theatre's top row", [-2680, 3162], [-2678, 3168], [-2678, 3183]]];
const TOP = { "the Treasury's back room": 72, "the theatre's top row": 80 };
export default async ({ player, world, dim, wait, check }) => {
  const at = () => player.location; world.gameRules.doDayLightCycle = false; world.setTimeOfDay(6000); player.setGameMode("Survival");
  dim.runCommand("tickingarea add -2706 0 3079 -2602 0 3204 petra true"); await wait(100); // a simulated player loads only four chunks round its start
  for (const [name, ...points] of WAY) { let ok = true; for (const [px, pz] of points) { let n = 0; for (; n < 90; n++) { const dx = px + 0.5 - at().x, dz = pz + 0.5 - at().z, d = Math.hypot(dx, dz); if (d < 0.8) break; player.move(dx / d, dz / d, 1); await wait(2); } if (n === 90) ok = false; }
    player.stopMoving(); await wait(5); check(name, ok && Math.abs(at().y - (TOP[name] ?? 71)) < 0.7, Object.values(at()).map((v) => v.toFixed(1)).join(" ")); }
};
