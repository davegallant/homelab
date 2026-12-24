#!/usr/bin/env node
// A throwaway copy of the shared world on this computer, for trying builds and add-ons. See README.md.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { withExperiment } from "./leveldat.mjs";
import { lakes, rank, tilesFor } from "./flat.mjs";

const ROOT = new URL("..", import.meta.url).pathname, NAME = process.env.LAB_NAME ?? "bedrock-lab", LEVEL = "Bedrock level", HOST = process.env.LAB_SSH ?? "root@bedrock", PACKS = "/data/development_behavior_packs";
const IMAGE = readFileSync(join(ROOT, "docker-compose.yml"), "utf8").match(/image: (\S*minecraft-bedrock-server\S*)/)[1];
const USAGE = `lab.mjs start [archive.tar.gz]        copy the newest backup of the live world (or this one) and start it
lab.mjs flat <width> <depth> <x1> <z1> <x2> <z2>   rank the flattest dry, unbuilt sites in an area
lab.mjs water <size> <x1> <z1> <x2> <z2>             squares of open water, nearest to the first corner first
lab.mjs scan <design>                  what people built where a design would go
lab.mjs place <design> | check <design>            place it and compare, or only compare, every block
lab.mjs act <file.mjs> <x> <y> <z>     let a simulated player join there and run a test (acts/ranch.mjs)
lab.mjs repair <design> [place|live] [missing]   list what differs; put it right here, or on the live server
lab.mjs console <command...> | stop`;
const docker = (...a) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).trim();
const quiet = (...a) => spawnSync("docker", a, { stdio: "ignore" }), fail = (m) => { console.error(m); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), logs = (since) => { const r = spawnSync("docker", ["logs", "--since", since, NAME], { encoding: "utf8", maxBuffer: 1 << 28 }); return r.stdout + r.stderr; };
const now = () => new Date().toISOString();
async function until(since, ready, seconds, what) { for (let i = 0; i < seconds * 2; i++) { const t = logs(since), r = ready(t); if (r) return r; await sleep(500); } fail(`Gave up waiting for ${what}. See: docker logs ${NAME}`); }

const packs = () => ["pack", "snow/pack"].filter((p) => existsSync(join(ROOT, p, "manifest.json")));
// Put the working tree's add-ons, and one job for the lab add-on, into the test world and restart it
async function run(job, act) {
  if (!docker("ps", "-q", "-f", `name=^${NAME}$`)) fail("The test world is not running: lab.mjs start");
  const dir = mkdtempSync(join(tmpdir(), "lab-"));
  try {
    for (const p of packs()) { const to = join(dir, p.replace("/", "-")); execFileSync("cp", ["-rL", join(ROOT, p), to]); /* cpSync leaves nested links broken */ if (p === "pack") writeFileSync(join(to, "scripts/config.js"), 'export const HERE = "shared";\nexport const WORLDS = [{ id: "shared", label: "Test world", host: "127.0.0.1", port: 19132 }];\n'); }
    cpSync(join(ROOT, "lab/pack"), join(dir, "lab"), { recursive: true }); writeFileSync(join(dir, "lab/scripts/job.js"), `export const JOB = ${JSON.stringify(job)};\n`); if (act) cpSync(act, join(dir, "lab/scripts/act.js")); for (const s of ["hatches.js", "shinkansen.js", "northpole.js", "concert.js", "bigben.js", "niagara.js", "kruger.js", "krugerdata.js", "lodge.js", "passport.js", "races.js", "hunts.js", "data.js", "pads.js", "secrets.js", "zones.js", "guides.js"].filter((q) => existsSync(join(ROOT, "pack/scripts", q)))) cpSync(join(ROOT, "pack/scripts", s), join(dir, "lab/scripts", s));
    docker("stop", "-t", "30", NAME);
    docker("run", "--rm", "-v", `${NAME}:/data`, "-v", `${dir}:/src:ro`, "--entrypoint", "sh", IMAGE, "-c", `rm -rf ${PACKS}/* && cp -r /src/. ${PACKS}/ && chown -R 0:0 /data`);
  } finally { rmSync(dir, { recursive: true }); }
  const since = now(); docker("start", NAME);
  const lines = (t) => [...t.matchAll(/\[lab\] (\{.*\})/g)].map((m) => JSON.parse(m[1]));
  const out = await until(since, (t) => { if (/\[Lab[^\]]*\].*rror/.test(t)) fail(t.split("\n").filter((l) => /rror/.test(l)).join("\n")); const l = lines(t); return l.some((q) => /^(done|error)$/.test(q.kind)) && l; }, +(process.env.LAB_WAIT ?? 170), job.name);
  const scripts = [...new Set(logs(since).split("\n").filter((l) => /\[Scripting\].*rror/.test(l) && !l.includes("[lab]")).map((l) => l.replace(/^\[[^\]]*\] /, "").slice(0, 200)))];
  if (scripts.length) console.log(`Add-on errors (${scripts.length} kinds):\n  ${scripts.slice(0, 5).join("\n  ")}`);
  const error = out.find((q) => q.kind === "error"); if (error) fail(error.data); return out;
}
async function start(archive) {
  const dir = mkdtempSync(join(tmpdir(), "lab-"));
  try {
    if (!archive) { const newest = execFileSync("ssh", ["-o", "BatchMode=yes", HOST, "ls -t /root/world-backups/bedrock/*.tar.gz | head -1"], { encoding: "utf8" }).trim(); archive = join(dir, "world.tar.gz"); console.log(`Copying ${newest}`); execFileSync("scp", ["-q", `${HOST}:${newest}`, archive]); }
    mkdirSync(join(dir, "w")); execFileSync("tar", ["-xzf", resolve(archive), "-C", join(dir, "w")]);
    const world = join(dir, "w", LEVEL), dat = join(world, "level.dat"); writeFileSync(dat, withExperiment(readFileSync(dat), "gametest"));
    mkdirSync(join(dir, "looks")); execFileSync("cp", ["-rL", join(ROOT, "guards/pack"), join(dir, "looks/guards")]); cpSync(join(ROOT, "files/world_resource_packs.json"), join(world, "world_resource_packs.json"));
    const ids = [...packs(), "lab/pack"].map((p) => JSON.parse(readFileSync(join(ROOT, p, "manifest.json"), "utf8")).header); writeFileSync(join(world, "world_behavior_packs.json"), JSON.stringify(ids.map((h) => ({ pack_id: h.uuid, version: h.version }))));
    mkdirSync(join(dir, "config")); writeFileSync(join(dir, "config/permissions.json"), JSON.stringify({ allowed_modules: ["server", "server-ui", "server-gametest"].map((m) => `@minecraft/${m}`) }));
    stop(); docker("volume", "create", NAME);
    docker("run", "--rm", "-v", `${NAME}:/data`, "-v", `${dir}:/src:ro`, "--entrypoint", "sh", IMAGE, "-c", `mkdir -p /data/worlds /data/config/default /data/resource_packs ${PACKS} && cp -r /src/looks/. /data/resource_packs/ && cp -r "/src/w/${LEVEL}" /data/worlds/ && cp /src/config/permissions.json /data/config/default/ && chown -R 0:0 /data`);
  } finally { rmSync(dir, { recursive: true }); }
  // No published ports: only this computer's Docker can reach it. LAB_PORT opens it to people on the allow list instead
  const port = process.env.LAB_PORT, open = port ? ["--network", "host", "-e", `SERVER_PORT=${port}`, "-e", `SERVER_UDP_PORTS=${port}`, "-e", `SERVER_PUBLIC_IP=${process.env.LAB_IP ?? ""}`, "-e", "ALLOW_LIST=true", "-e", "VIEW_DISTANCE=32", "-e", "SERVER_NAME=Test world"] : [];
  const since = now(); docker("run", "-dit", "--name", NAME, ...open, "-e", "EULA=TRUE", "-e", `LEVEL_NAME=${LEVEL}`, "-e", "ALLOW_CHEATS=true", "-e", "CONTENT_LOG_CONSOLE_OUTPUT_ENABLED=true", "-v", `${NAME}:/data`, IMAGE);
  await until(since, (t) => t.includes("Server started"), 120, "the server"); console.log("The test world is running.");
}
function stop() { quiet("rm", "-f", NAME); quiet("volume", "rm", NAME); }
async function design(name) {
  const { design: load } = await import("../worldgen/designs.mjs"); try { const { boxes, bounds, areas } = load(name); return { box: bounds, boxes, areas }; } catch (e) { return fail(e.message); }
}
const table = (o) => Object.entries(o).sort((a, b) => (b[1].count ?? b[1]) - (a[1].count ?? a[1])).map(([k, v]) => `  ${v.count ?? v} ${k}${v.first ? `, first at ${v.first.join(" ")}` : ""}`).join("\n");

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "start") await start(args[0]);
else if (cmd === "stop") stop();
else if (cmd === "console" && args.length) { const since = now(); docker("exec", NAME, "send-command", args.join(" ")); await sleep(1500); console.log(logs(since).trim()); }
else if (cmd === "flat" && args.length === 6 && args.every((a) => Number.isInteger(+a))) {
  const [w, d, ...area] = args.map(Number), out = await run({ name: "flat", tiles: tilesFor(area) }), best = rank(out.filter((q) => q.kind === "row").map((q) => q.data), w, d);
  if (!best.length) console.log("No site of that size without buildings."); for (const s of best) console.log(`x ${s.x}..${s.x + s.w - 1}, z ${s.z}..${s.z + s.d - 1}: ground y ${s.y} (${s.low}..${s.high}), ${s.rough.toFixed(1)} blocks off level on average, ${Math.round(s.wet * 100)}% water`);
} else if (cmd === "water" && args.length === 5 && args.every((a) => Number.isInteger(+a))) {
  const [size, ...area] = args.map(Number), out = await run({ name: "flat", tiles: tilesFor(area) }), best = lakes(out.filter((q) => q.kind === "row").map((q) => q.data), size, area);
  if (!best.length) console.log("No open water of that size."); for (const s of best) console.log(`x ${s.x}..${s.x + size - 1}, z ${s.z}..${s.z + size - 1}: ${Math.round(s.dry * 100)}% land, ${Math.round(s.far)} blocks away`);
} else if (cmd === "scan" && args[0]) { const { box, areas } = await design(args[0]), s = (await run({ name: "scan", box, areas })).find((q) => q.kind === "scan").data; console.log(`Checked ${s.checked} blocks.\n${Object.keys(s.built).length ? `Not natural:\n${table(s.built)}` : "Nothing built there."}\n${Object.keys(s.animals).length ? `Living there:\n${table(s.animals)}` : "No animals."}`); }
else if (/^(place|check)$/.test(cmd) && args[0]) { const c = (await run({ name: cmd, ...(await design(args[0])) })).find((q) => q.kind === "compare").data; console.log(`${c.checked} blocks compared, ${c.different} different.${c.different ? `\n${table(c.wrong)}` : ""}`); }
else if (cmd === "repair" && args[0] && args.slice(1).every((a) => /^(place|live|missing)$/.test(a))) {
  const { plan, table: show, fills, send } = await import("../worldgen/repair.mjs"), d = await design(args[0]), out = await run({ name: "diff", ...d }), missing = args.includes("missing"), { todo, kept } = plan(args[0], out.filter((q) => q.kind === "diff").flatMap((q) => q.data), { missing });
  console.log(todo.length ? `${todo.length} blocks differ:\n${show(todo)}` : "Nothing to repair."); if (kept.length) console.log(`Left alone, as they may hold things:\n${show(kept)}`);
  const where = args.includes("live") ? { ssh: HOST, name: "bedrock" } : args.includes("place") ? { name: NAME } : undefined;
  if (where && todo.length) { const { n, odd } = await send(where, args[0], fills(todo)); console.log(`${n} blocks placed${n < todo.length ? `, ${todo.length - n} had changed since and stay` : ""}.${odd.length ? `\n${odd.slice(0, 5).join("\n")}` : ""}`); }
} else if (cmd === "act" && args.length === 4 && args.slice(1).every((a) => Number.isFinite(+a))) {
  const out = await run({ name: "act", at: args.slice(1).map(Number) }, args[0]); for (const { kind, data } of out) if (kind === "log") console.log(`  ${data}`); else if (kind === "check") console.log(`${data.ok ? "ok  " : "FAIL"} ${data.what}${data.detail === undefined ? "" : `: ${data.detail}`}`);
  if (out.find((q) => q.kind === "act").data.failed) process.exit(1);
} else fail(USAGE);
