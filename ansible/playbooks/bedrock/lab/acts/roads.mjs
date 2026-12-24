// Walks one road from end to end without jumping: the one that starts where the player joins, because a simulated player
// does not load land it teleports to, nor land more than about 45 blocks from where it joined. Run it once for each start:
//   lab.mjs act acts/roads.mjs 17.5 67 -48.5 | 28.5 63 8.5 | 90.5 71 109.5 | 90.5 71 195.5 | -197.5 67 -96.5 | -19.5 68 -40.5 | 88.5 65 -114.5 |
//   152.5 64 -69.5 | 240.5 71 -61.5 | 278.5 66 -61.5 | 314.5 72 -61.5
const ROUTES = {
  "Colosseum, over the bridge, to the village street": [[-197.5, 67, -96.5], [-172, -96.5], [-171.5, -85.5], [-154.5, -85.5]],
  "castle's east gate to the CN Tower": [[-19.5, 68, -40.5], [-10, -41], [4.5, -42.5], [14, -49], [24.5, -59.5], [33, -72], [40.5, -83.5], [50, -98], [58, -109.5]],
  "CN Tower, over the bridge, to the ranch gate": [[88.5, 65, -114.5], [98.5, -109.5], [110, -102.5], [122.5, -94.5], [133, -89], [143.5, -82.5], [148.5, -69]],
  "ranch gate, along the lake, over the hill": [[152.5, 64, -69.5], [168, -70.5], [184.5, -70.5], [199, -70.5], [213.5, -69.5], [226, -63.5], [240, -61.5]],
  "second lake bridge": [[240.5, 71, -61.5], [280, -61.5]],
  "lake to the grand staircase": [[278.5, 66, -61.5], [300, -61.5], [318, -61.5]],
  "up the grand staircase to Terrasse Dufferin": [[314.5, 72, -61.5], [340, -61.5], [366, -61.5], [372, -61.5]],
  "castle road, down The Mall": [[17.5, 67, -48.5], [22.5, -34], [26, -12], [28, 8]],
  "The Mall, to the Victoria Memorial": [[28.5, 63, 8.5], [38, 28], [58, 48], [73, 62], [80, 74]],
  "memorial, through the palace gates": [[90.5, 71, 109.5], [90.5, 190]],
  "quadrangle, up the Grand Staircase, to the Picture Gallery": [[90.5, 71, 195.5], [90.5, 217], [90.5, 228]],
};
export default async ({ player, wait, check }) => {
  player.setGameMode("Survival"); player.addEffect("resistance", 9999, { amplifier: 4 }); player.isFlying && player.stopFlying?.();
  for (const [what, [start, ...points]] of Object.entries(ROUTES)) {
    if (Math.hypot(player.location.x - start[0], player.location.z - start[2]) > 3) continue;
    await wait(50); let stuck;
    for (const [x, z] of points) { let left = 200; for (; left > 0; left--) { const l = player.location, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < 1) break; player.move(dx / d, dz / d, 1); await wait(2); } if (!left) { const l = player.location; stuck = `stuck at ${l.x.toFixed(1)} ${l.y.toFixed(1)} ${l.z.toFixed(1)} on the way to ${x} ${z}`; break; } }
    player.stopMoving(); check(what, !stuck, stuck); return;
  }
  check("a road starts here", false);
};
