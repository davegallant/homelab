// Builds in a kid's world while they play. See README.md.
//   node kit.mjs start|where|undo <world>
//   node kit.mjs build <world> <design.mjs> [--player N] [--on-last] [--air] [--force]
// The server log names players, so only this kit's own answers are ever printed.
import { spawn } from "node:child_process";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Grid } from "./grid.mjs";
import { place, placeAt } from "./place.mjs";
import { encode, chunks } from "./wire.mjs";
import { checksum } from "./pack/scripts/wire.js";

const SSH = (process.env.KIT_SSH ?? "ssh root@bedrock").split(" "), TIMEOUT = +(process.env.KIT_TIMEOUT ?? 60);

function remote(command, input = "", stdio = ["pipe", "ignore", "inherit"]) {
  const child = spawn(SSH[0], [...SSH.slice(1), command], { stdio });
  child.stdin?.on("error", () => {});
  child.stdin?.end(input);
  return { child, finished: new Promise((ok, fail) => { child.on("error", fail); child.on("close", (code) => (code ? fail(new Error(`could not reach the server (exit ${code})`)) : ok())); }) };
}

// Sends console commands and waits for the add-on's answer to req.
async function ask(container, req, commands) {
  const { child, finished } = remote(`timeout 900 docker logs -f --since 5s ${container}`, "", ["ignore", "pipe", "ignore"]);
  finished.catch(() => {}); // It ends when we stop it.
  let timer;
  try {
    const reply = new Promise((ok, fail) => {
      // Long jobs report progress, which starts the wait again.
      const expect = () => { clearTimeout(timer); timer = setTimeout(() => fail(new Error("no answer from the world; is it running with the build kit? Look with `where` before you build or undo again: it may have worked")), TIMEOUT * 1000); };
      createInterface({ input: child.stdout }).on("line", (line) => {
        const at = line.indexOf("[kit] {");
        if (at < 0) return;
        try { const body = JSON.parse(line.slice(at + 6)); if (body.req !== req) return; if (body.progress) expect(); else ok(body); } catch { /* not ours */ }
      });
      expect();
    });
    reply.catch(() => {});
    await remote(`docker exec -i ${container} sh -c 'while IFS= read -r line; do send-command "$line"; done'`, commands.map((c) => `${c}\n`).join("")).finished;
    const body = await reply;
    if (body.error) throw new Error(`${body.error}${body.blocks ? `: ${Object.entries(body.blocks).map(([b, n]) => `${n} ${b}`).join(", ")} (--force builds anyway)` : ""}`);
    return body;
  } finally { clearTimeout(timer); child.kill(); }
}

const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, "0");
const show = (p) => `player ${p.n}: at ${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)}, facing ${Math.abs(p.dx) > Math.abs(p.dz) ? (p.dx > 0 ? "east" : "west") : p.dz > 0 ? "south" : "north"}`;
async function where(container) {
  const req = newId();
  return ask(container, req, [`scriptevent kit:where ${req}`]);
}

async function build(container, file, { player, "on-last": onLast, air, force }) {
  const grid = new Grid(), name = basename(file, ".mjs");
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("name the design file with a-z, 0-9 and dashes");
  (await import(pathToFileURL(resolve(file)))).default(grid);
  let built;
  // KIT_PLAYER=x,y,z,dx,dz is for testing without a player.
  const fake = process.env.KIT_PLAYER?.split(",").map(Number);
  const { players, last } = await where(container);
  if (onLast) {
    if (!last) throw new Error("there is no earlier build to add to");
    built = placeAt(grid, { x: last[0], y: last[1], z: last[2], turns: last[3] });
  } else {
    if (fake) players.splice(0, players.length, { n: 1, x: fake[0], y: fake[1], g: fake[1], z: fake[2], dx: fake[3], dz: fake[4] });
    if (!players.length) throw new Error("nobody is in the world");
    if (players.length > 1 && !player) throw new Error(`choose someone with --player N:\n${players.map(show).join("\n")}`);
    const p = players.find((q) => q.n === +(player ?? 1));
    if (!p) throw new Error(`there is no player ${player}`);
    built = place(grid, { ...p, y: air ? p.y : p.g });
  }
  const { from, to, anchor } = built, text = encode(built), parts = chunks(text), req = newId();
  const list = (...points) => points.flatMap((p) => [p.x, p.y, p.z]).join();
  await ask(container, req, [
    `scriptevent kit:begin ${req} ${parts.length} ${checksum(text)} ${list(from, to)} ${list(anchor)},${anchor.turns} ${(onLast ? "o" : "") + (force ? "f" : "") || "-"} ${name}`,
    ...parts.map((part, i) => `scriptevent kit:data ${req} ${i} ${part}`),
    `scriptevent kit:go ${req}`,
  ]);
  return `built ${name}: ${built.cells.length} blocks from ${list(from)} to ${list(to)}`;
}

async function main() {
  const { values, positionals: [command, world, file] } = parseArgs({ allowPositionals: true, options: { player: { type: "string" }, "on-last": { type: "boolean" }, air: { type: "boolean" }, force: { type: "boolean" } } });
  if (!/^kid\d+$/.test(world ?? "")) throw new Error("the world must be kid1, kid2, ...");
  const container = process.env.KIT_CONTAINER ?? `bedrock-${world}`;
  if (command === "start") {
    await remote(`bedrock-worlds backup ${container} --label session`).finished;
    return `backed up ${world}`;
  }
  if (command === "where") {
    const { players, name } = await where(container);
    return [players.map(show).join("\n") || "nobody is in the world", name && `last build: ${name}`].filter(Boolean).join("\n");
  }
  if (command === "build" && file) return build(container, file, values);
  if (command === "undo") {
    const req = newId(), { name, kept } = await ask(container, req, [`scriptevent kit:undo ${req}`]);
    return `undid ${name}${kept ? `; kept ${kept} blocks changed by hand` : ""}`;
  }
  throw new Error("usage: node kit.mjs start|where|undo <world>, or build <world> <design.mjs> [--player N] [--on-last] [--air] [--force]");
}
main().then((message) => console.log(message), (error) => { console.error(error.message); process.exitCode = 1; });
