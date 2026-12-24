import { world, system, TextPrimitive } from "@minecraft/server";

// Floating labels for the landmarks built from worldgen/landmarks.mjs: what it is, where, when, and one fact
export const SIGNS = {
  torii: { at: [-122, 68.5, -647], text: "§l§cFloating Torii of Itsukushima\n§rMiyajima, Hiroshima, 1875\nThe shrine has had a gate in the sea since 1168\nLook out over the water" },
  pumpkin: { at: [-98, 67.5, -678], text: "§l§eYellow Pumpkin by Yayoi Kusama\n§rNaoshima, Kagawa, 1994\nA typhoon swept it into the sea in 2021. It came back in 2022" },
  inari: { at: [-74, 67.5, -649], text: "§l§6Thousand Gates of Fushimi Inari\n§rKyoto, shrine founded in 711\nFoxes are the messengers of Inari, god of rice\nClimb to Mount Fuji's trail" },
  cntower: { at: [91, 68, -124], text: "§l§cCN Tower\n§rToronto, Canada, 1976\n553 m: the world's tallest tower until 2009\nStep into the glass elevator to go up" },
  edgewalk: { at: [84, 235.5, -124], text: "§l§cEdgeWalk\n§rOpened in 2011, 356 m up\nNo railing. Mind the edge" },
  ranch: { at: [142, 68.5, -62], text: "§l§6Lon Lon Ranch\n§rHyrule, home of Talon, Malon and Ingo\nPress the button in the paddock to call Epona\nRide east over the start line to race Ingo" },
  palace: { at: [101, 74.5, 108], text: "§l§6Buckingham Palace\n§rLondon, home of the monarch since 1837\n775 rooms: try the Throne Room up the Grand Staircase\nThe flag flies over the balcony" },
  frontenac: { at: [378, 121.5, -58], text: "§l§2Château Frontenac\n§rQuébec City, 1893, with its tower from 1924\n18 floors: the lounge is at the top of the tower\nTry the ice slide on the terrace" },
  pyramid: { at: [-3166, 74.5, 2773], text: "§l§6Great Pyramid of Giza\n§rEgypt, about 2560 BC, the tomb of King Khufu\nThe tallest building in the world for 3,800 years\nGo in and find three chambers, or climb to the top" },
  colosseum: { at: [-205, 70.5, -101], text: "§l§6Colosseum\n§rRome, opened in 80 AD, with room for 50,000\nSailors worked the awning that shaded the seats\nFight the beasts from the World Menu" },
  fuji: { at: [-152.5, 75, -174], text: "§rMount Fuji, 3,776 m, Japan's highest mountain\nLast erupted in 1707" },
};
export function startSigns() {
  system.runTimeout(() => {
    for (const { at: [x, y, z], text } of Object.values(SIGNS)) {
      try { const t = new TextPrimitive({ x: x + 0.5, y, z: z + 0.5 }, text); t.scale = 1.5; world.primitiveShapesManager.addText(t, world.getDimension("overworld")); } catch (e) { console.warn(`[pimp] sign: ${e}`); }
    }
    console.warn(`[pimp] ${Object.keys(SIGNS).length} landmark signs up`);
  }, 60);
}
