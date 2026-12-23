import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isNatural, isTrunk } from "./pack/scripts/natural.js";
import { settled } from "./pack/scripts/wire.js";

const KIT = new URL("./kit.mjs", import.meta.url).pathname;
// Stands in for ssh. Keeps what was sent, and answers each request from ANSWERS (message id to JSON body).
const STUB = `#!/usr/bin/env node
const fs = require("fs"), dir = __dirname, cmd = process.argv.at(-1), sent = dir + "/sent";
process.on("SIGTERM", () => process.exit(143)); // as ssh and sh do
if (cmd.includes("docker logs")) {
  console.log("[2026-12-23 INFO] Player connected: SecretGamer, xuid: 123"); console.error("SecretGamer");
  const answers = JSON.parse(process.env.ANSWERS), done = new Set();
  setInterval(() => { if (!fs.existsSync(sent)) return;
    for (const m of fs.readFileSync(sent, "utf8").matchAll(/scriptevent kit:(where|go|undo) (\\S+)/g)) if (!done.has(m[2]) && answers[m[1]]) {
      done.add(m[2]); const say = (b) => console.log('[WARN] [Scripting] [kit] ' + JSON.stringify({ req: m[2], ...b })), a = answers[m[1]];
      if (a.slow) { const id = setInterval(() => say({ progress: true }), 200); setTimeout(() => { clearInterval(id); say({ ok: true, name: 'cube' }); }, a.slow); } else say(a); } }, 20);
} else { fs.appendFileSync(dir + "/commands", cmd + "\\n"); fs.appendFileSync(sent, fs.readFileSync(0, "utf8")); }
`;
function kit(args, answers = {}, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "kit-")), stub = join(dir, "ssh");
  writeFileSync(stub, STUB); chmodSync(stub, 0o755);
  writeFileSync(join(dir, "cube.mjs"), 'export default (g) => g.box(0, 0, 0, 2, 2, 2, "stone");');
  const r = spawnSync("node", [KIT, ...args.map((a) => (a === "CUBE" ? join(dir, "cube.mjs") : a))], { encoding: "utf8", env: { ...process.env, KIT_SSH: stub, ANSWERS: JSON.stringify(answers), KIT_TIMEOUT: "3", ...env } });
  return { ...r, all: r.stdout + r.stderr, sent: existsSync(join(dir, "sent")) ? readFileSync(join(dir, "sent"), "utf8") : "", ran: existsSync(join(dir, "commands")) };
}
const ONE = { n: 1, x: 0.5, y: 90, g: 70, z: 0.5, dx: 1, dz: 0 }, TWO = { n: 2, x: 50.5, y: 71, g: 71, z: 9.5, dx: 0, dz: 1 };

test("world must be a kid's world", () => {
  for (const world of ["bedrock", "kid1;x", "../kid1", ""]) { const r = kit(["where", world]); assert.notEqual(r.status, 0); assert.equal(r.ran, false); }
});
test("only kit lines are printed", () => {
  const r = kit(["where", "kid1"], { where: { players: [ONE] } });
  assert.equal(r.status, 0); assert.match(r.stdout, /1.*0.*90.*0/); assert.doesNotMatch(r.all, /SecretGamer|123/);
});
test("a build stands on the ground below a flying player", () => {
  const r = kit(["build", "kid1", "CUBE"], { where: { players: [ONE] }, go: { ok: true } });
  assert.equal(r.status, 0, r.all); assert.match(r.sent, /kit:begin \S+ 1 \d+ 4,70,-1,6,72,1 /);
});
test("--air builds at the height of a flying player", () => {
  assert.match(kit(["build", "kid1", "CUBE", "--air"], { where: { players: [ONE] }, go: { ok: true } }).sent, / 4,90,-1,6,92,1 /);
});
test("two players need --player", () => {
  const r = kit(["build", "kid1", "CUBE"], { where: { players: [ONE, TWO] } });
  assert.notEqual(r.status, 0); assert.match(r.all, /--player/); assert.match(r.all, /50/); assert.doesNotMatch(r.sent, /kit:begin/);
  assert.match(kit(["build", "kid1", "CUBE", "--player", "2"], { where: { players: [ONE, TWO] }, go: { ok: true } }).sent, / 49,71,13,51,73,15 /);
});
test("nobody online is explained", () => assert.match(kit(["build", "kid1", "CUBE"], { where: { players: [] } }).all, /nobody/i));
test("--on-last uses the last build's spot", () => {
  const r = kit(["build", "kid1", "CUBE", "--on-last"], { where: { players: [], last: [10, 80, 10, 0] }, go: { ok: true } });
  assert.equal(r.status, 0, r.all); assert.match(r.sent, / 10,80,8,12,82,10 10,80,10,0 o /);
  assert.notEqual(kit(["build", "kid1", "CUBE", "--on-last"], { where: { players: [ONE] } }).status, 0);
});
test("errors exit non-zero", () => {
  const r = kit(["build", "kid1", "CUBE"], { where: { players: [ONE] }, go: { error: "something is in the way", blocks: { oak_planks: 3 } } });
  assert.notEqual(r.status, 0); assert.match(r.all, /in the way.*oak_planks/s);
  const quiet = kit(["undo", "kid1"], {}, { KIT_TIMEOUT: "0.5" }); assert.notEqual(quiet.status, 0); assert.match(quiet.all, /no answer/);
});
test("natural terrain list", () => {
  for (const id of ["air", "grass_block", "dirt", "stone", "oak_leaves", "water", "terracotta", "red_terracotta", "snow_layer", "short_grass", "deepslate_iron_ore", "sandstone", "poppy"]) assert(isNatural(`minecraft:${id}`), id);
  for (const id of ["oak_planks", "chest", "glass", "stone_bricks", "stripped_oak_log", "pink_concrete", "torch", "cut_sandstone", "stone_stairs", "red_wool", "flower_pot", "snow", "oak_log", "oak_wood", "white_glazed_terracotta", "raw_gold_block", "blue_ice", "obsidian"]) assert(!isNatural(`minecraft:${id}`), id);
});
test("a slow undo that reports progress does not time out", () => {
  const r = kit(["undo", "kid1"], { undo: { slow: 1500 } }, { KIT_TIMEOUT: "0.8" }); assert.equal(r.status, 0, r.all); assert.match(r.stdout, /undid cube/);
});
test("an undo without an answer warns before a second one", () => assert.match(kit(["undo", "kid1"], {}, { KIT_TIMEOUT: "0.5" }).all, /where.*before/s));
test("where names the last build", () => assert.match(kit(["where", "kid1"], { where: { players: [], name: "cake-dragon" } }).stdout, /last build: cake-dragon/));
test("only a log below growing leaves is a tree", () => {
  const world = (cells) => (x, y, z) => cells[[x, y, z]];
  const log = { id: "minecraft:oak_log" }, grown = { id: "minecraft:oak_leaves", grown: true }, placed = { id: "minecraft:oak_leaves", grown: false };
  const at = { x: 0, y: 0, z: 0 };
  assert(isTrunk(world({ "0,0,0": log, "0,1,0": log, "1,2,0": grown }), at));
  assert(!isTrunk(world({ "0,0,0": log, "0,1,0": log }), at)); assert(!isTrunk(world({ "0,0,0": log, "0,1,0": placed }), at));
  assert(!isTrunk(world({ "0,0,0": { id: "minecraft:oak_planks" }, "0,1,0": grown }), at));
});
test("a block someone swapped during the build stays theirs", () => {
  assert(settled("minecraft:stone", "minecraft:stone")); assert(settled("minecraft:grass_block", "minecraft:dirt")); assert(settled("minecraft:torch", "minecraft:air"));
  assert(!settled("minecraft:stone", "minecraft:chest")); assert(!settled("minecraft:air", "minecraft:chest"));
});
