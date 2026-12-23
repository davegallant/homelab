// Blocks the world generates. Anything else in the way may be something a kid made.
const NATURAL = new RegExp(`^minecraft:(${[
  "air|cave_air|void_air|water|flowing_water|lava|flowing_lava|bubble_column|ice|packed_ice|frosted_ice|snow_layer|powder_snow",
  "grass_block|dirt|coarse_dirt|dirt_with_roots|rooted_dirt|podzol|mycelium|mud|clay|farmland|grass_path|moss_block|moss_carpet|pale_moss_block|pale_moss_carpet",
  "stone|granite|diorite|andesite|deepslate|tuff|calcite|dripstone_block|pointed_dripstone|bedrock|magma|cobblestone_mossy",
  "sand|red_sand|sandstone|red_sandstone|gravel|suspicious_sand|suspicious_gravel|(?!\\w*glazed)(\\w+_)?terracotta|hardened_clay",
  "(deepslate_)?\\w+_ore|amethyst_block|budding_amethyst|\\w+_amethyst_bud|amethyst_cluster",
  "(oak|spruce|birch|jungle|acacia|dark_oak|mangrove|cherry|pale_oak)_(leaves|sapling)|(azalea|mangrove|cherry|pale_oak)_leaves(_flowered)?|azalea(_leaves_flowered)?|flowering_azalea|mangrove_(roots|propagule)|muddy_mangrove_roots",
  "short_grass|tall_grass|short_dry_grass|tall_dry_grass|fern|large_fern|deadbush|bush|firefly_bush|vine|cave_vines\\w*|glow_lichen|hanging_roots|pale_hanging_moss|leaf_litter|pink_petals|wildflowers",
  "dandelion|poppy|blue_orchid|allium|azure_bluet|\\w+_tulip|oxeye_daisy|cornflower|lily_of_the_valley|sunflower|lilac|rose_bush|peony|torchflower|open_eyeblossom|closed_eyeblossom|cactus_flower",
  "(brown|red)_mushroom(_block)?|mushroom_stem|cactus|reeds|bamboo|bamboo_sapling|sweet_berry_bush|pumpkin|melon_block|cocoa|bee_nest|waterlily|creaking_heart|resin_clump",
  "seagrass|kelp|sea_pickle|\\w+_coral(_block|_fan|_wall_fan)?|sponge|sculk\\w*|spore_blossom|big_dripleaf|small_dripleaf_block|web",
].join("|")})$`);
export const isNatural = (id) => NATURAL.test(id);

// Kids build with logs too. A log is a tree if growing leaves (not placed ones) touch the top of its column.
// read(x, y, z) gives { id, grown } or undefined.
const LOG = /^minecraft:(?!stripped)\w+_log$/;
export function isTrunk(read, { x, y, z }) {
  if (!LOG.test(read(x, y, z)?.id)) return false;
  let top = y;
  while (top < y + 32 && LOG.test(read(x, top + 1, z)?.id)) top++;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (read(x + dx, top + dy, z + dz)?.grown) return true;
  return false;
}
