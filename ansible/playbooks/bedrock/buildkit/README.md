# Build kit

Builds in a kid's world while they play: they describe it, Dave types it into Claude Code, and it rises in front of them.
The `pack/` add-on runs in each kid's world. Everything else runs on the desktop. The shared world does not have it.

```sh
cd ansible/playbooks/bedrock/buildkit
node kit.mjs start kid1                                    # once per session: back up the world
node kit.mjs where kid1                                    # who is where, by position; never by name
node preview.mjs designs/cake-dragon.mjs /tmp/dragon.png   # look before building
node kit.mjs build kid1 designs/cake-dragon.mjs            # in front of the player
node kit.mjs build kid1 designs/fire-breath.mjs --on-last  # change the last build
node kit.mjs undo kid1                                     # newest first, up to 10
```

- `--player N` chooses between several players (numbers from `where`).
- `--air` builds at a flying player's height instead of on the ground below them.
- `--force` builds over things that are not natural terrain. Ask Dave first: it may be something a kid made. Undo brings
  the blocks back, but not what was inside a chest.
- Undo leaves blocks that someone added or changed by hand, and chests with something in them, even if the server stopped
  mid-build.
- Refused without `--force`: logs that are not a tree, named or tamed animals, paintings, armor stands. Plain stone, dirt
  and sandstone count as terrain, so look before building next to a stone house.
- "No answer" after an undo does not mean it failed. Check `where` for the last build before undoing again.

## Designs

One file per design in `designs/`, named with a-z, 0-9 and dashes:

```js
export default function (g) {
  g.box(-3, 0, 0, 3, 5, 6, "white_concrete"); // x right, y up from the ground, z away from the player
  g.ball(0, 9, 3, 3, "red_wool");
  g.box(0, 0, 0, 0, 1, 0, "air");             // carves
  g.set(0, 6, 0, "oak_stairs|weirdo_direction=3,upside_down_bit=false");
}
```

- The front, z = 0, faces the player. In block states, north is away from them and east is their right.
- At most 64 blocks each way. A follow-up uses the coordinates of the build it adds to; check that they line up in one preview.
- Refused: fire (it spreads), sand and similar with nothing below, block names the game does not know, and states the kit
  cannot turn. Keep water and lava enclosed: what flows out of the build is not undone directly.

## Tests

`node --test *.test.mjs`. For a try-out against another server, set `KIT_SSH="sh -c"`, `KIT_CONTAINER=<name>` and
`KIT_PLAYER=x,y,z,dx,dz` (a stand-in when nobody is online).

The server log contains gamertags. The kit prints only its own answers; do not read the raw log into a session.
