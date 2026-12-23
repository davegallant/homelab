# Snow

Makes rain fall as snow in the shared world. Each file in `pack/biomes/` is the game's own biome definition (1.26.71)
with `temperature` set to 0. An override replaces the whole definition, so refresh them if a game update changes biomes.

- Snow settles during storms and stays afterwards, even if the pack is removed. `snow_accumulation: [0, 0]` does not stop it.
- Rivers and oceans are left out so that they do not freeze.
- Start a storm: `docker exec bedrock send-command "weather rain 18000"`. Stop it: `weather clear`.
