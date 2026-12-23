// lab.mjs act acts/survey.mjs -186 80 -96.5   Prints the ground around the roads; its "[" lines, as one JSON array, are worldgen/roads.json
// rows: [x1, z, "ground;..."] ground = [~]y[!block] ; "!" marks a block people or designs put there
const AREAS = [[-200, -112, -145, -78], [-20, -140, 60, -30], [44, -135, 170, -62], [-180, -710, -40, -605]];
export default async ({ dim, wait, log }) => {
  const P = /leaves|_log$|vine|short_grass|tall_grass|fern|flower|mushroom|poppy|dandelion|snow_layer|bush|leaf_litter|air$|tulip|bluet|daisy|cornflower|allium|lilac|peony|petals|reeds|cactus|bee_nest|lily|pumpkin$|cocoa/;
  const N = /^(stone|dirt|grass_block|podzol|coarse_dirt|gravel|sand|sandstone|clay|andesite|diorite|granite|calcite|tuff|.*_ore|ice|packed_ice|snow|dirt_with_roots|water|kelp|seagrass|red_sand|moss_block|magma|mud|bubble_column)$/;
  for (const [i, [x1, z1, x2, z2]] of AREAS.entries()) { const n = `s${i}`, add = () => dim.runCommand(`tickingarea add ${x1} 0 ${z1} ${x2} 0 ${z2} ${n} true`), drop = () => dim.runCommand(`tickingarea remove ${n}`); add();
    for (let k = 1; k < 120; k++) { await wait(10); let ok = true; for (let a = x1; a <= x2 + 15 && ok; a += 16) for (let b = z1; b <= z2 + 15; b += 16) if (!dim.isChunkLoaded({ x: Math.min(a, x2), y: 64, z: Math.min(b, z2) })) { ok = false; break; } if (ok) break; if (k % 12 === 0) { drop(); await wait(20); add(); } } await wait(20);
    for (let z = z1; z <= z2; z++) { const r = []; for (let x = x1; x <= x2; x++) { let q = dim.getTopmostBlock({ x, z }); while (q && P.test(q.typeId)) q = q.below(); const up = q?.above()?.typeId ?? "", id = q?.typeId.slice(10); r.push(q ? (/water|kelp|seagrass|bubble/.test(up) || /ice$|water/.test(id) ? "~" : "") + q.y + (N.test(id) ? "" : "!" + id) : "?"); } log(JSON.stringify([x1, z, r.join(";")])); if (z % 4 === 0) await wait(1); }
    drop(); }
};
