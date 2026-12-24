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
  liberty: { at: [306, 68.5, -1206], text: "§l§3Statue of Liberty\n§rNew York Harbor, 1886, a gift from France\nCopper skin as thin as two coins, green since about 1906\nRide the bubble lift, then climb to the crown and the torch" },
  machupicchu: { at: [537, 147.5, -716], text: "§l§6Machu Picchu\n§rPeru, about 1450, a royal estate of the Inca Pachacuti\nThe stones fit so well that they need no mortar\nClimb Huayna Picchu, the peak behind the city" },
  pisa: { at: [-1000, 73.5, 4], text: "§l§6Leaning Tower of Pisa\n§rItaly, 1173 to 1372, the cathedral's bell tower\nIt began to lean before its third floor was done\nClimb the stairs inside the wall to the bells" },
  tajmahal: { at: [-920, 68.5, -84], text: "§l§6Taj Mahal\n§rAgra, India, 1632 to 1653\nShah Jahan built it as the tomb of his wife Mumtaz\n20,000 people worked on it. Climb a minaret for the view" },
  greatwall: { at: [-567, 133.5, -50], text: "§l§6Great Wall of China\n§rChina, this brick wall from about 1570\nAll its walls together are 21,000 km long\nSmoke from the towers warned of an attack" },
  himeji: { at: [-603, 69, 212], text: "§l§dHimeji Castle, the White Heron\n§rJapan, its great keep from 1609\nNever taken in battle: 83 buildings and a maze of gates\nClimb all six floors to the top" },
  northpole: { at: [21, 73, 299], text: "§l§cSnow Village\n§rMerry Christmas! Santa has a present for you every day\nSkate on the rink, look into the six houses\nFireworks every night" },
  bigben: { at: [-226, 111.5, 640], text: "§l§6Big Ben and the Palace of Westminster\n§rLondon, 1859. Big Ben is the bell, not the tower\nIts hands show the time here, and it strikes the hour\nTake the stairs up behind the dials to the bells" },
  eiffel: { at: [338, 92.5, 824], text: "§l§6Eiffel Tower\n§rParis, 1889, built by Gustave Eiffel for a world fair\nIt was to stand for 20 years. 18,000 iron parts, 2.5 million rivets\nClimb from the south-east foot. The lift to the top is on the second floor" },
  petra: { at: [-2644, 74.5, 3164], text: "§l§cPetra: the Treasury\n§rJordan, first century, carved by the Nabataeans\nNo treasure: it was a king's tomb\nTombs and a theatre lie down the street to the west" },
  niagara: { at: [-684, 115.5, 702], text: "§l§bNiagara Falls\n§rBetween Canada and the United States\nThe Horseshoe Falls on the right are 57 m high\nThe Maid of the Mist leaves from the dock below" },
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
