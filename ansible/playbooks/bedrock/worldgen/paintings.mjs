// Real paintings for the palace. No command summons a painting, but a saved structure can hold one: a structure per
// picture and direction, loaded where it hangs.
//   node paintings.mjs files   writes every picture, each way round: ../pack/structures/pimp/art_*.mcstructure
//   node paintings.mjs commands   prints the console commands; run them once, each run hangs another copy
import { mkdirSync, writeFileSync } from "node:fs";
import { palace, FLOORS } from "./palace.mjs";
import { GROUND as G, PALACE as P } from "../pack/scripts/palace.js";

const ART = {
  "4x4": ["orb", "unpacked", "Pigscene", "Pointer"], "3x4": ["backyard", "pond"], "3x3": ["sunflowers", "bouquet", "tides", "cavebird", "cotan", "fern", "owlemons"],
  "4x2": ["passage", "finding", "lowmist", "changing", "Fighters"], "2x2": ["baroque", "Stage", "humble", "Match", "Bust", "Void", "Water", "Earth", "Wind"], "1x2": ["Wanderer", "prairie_ride", "Graham"],
};
// The way a painting faces: its data, and the step from its wall into the room
const FACE = { s: { Dir: 2, Direction: 0, turn: 180, step: [0, 1] }, w: { Dir: 1, Direction: 1, turn: 90, step: [-1, 0] }, n: { Dir: 0, Direction: 2, turn: 0, step: [0, -1] }, e: { Dir: 3, Direction: 3, turn: 270, step: [1, 0] } };
const QUAD = { x1: 52, x2: 129, z1: 161, z2: 216 };

export function paintings(design = palace()) {
  const at = (x, f, z) => design.cells.get(`${x},${G + f},${z}`) ?? "air", out = [], used = new Set(), turnOf = {};
  const inside = (x, z) => (x > P.x1 && x < P.x2 && z > P.z1 && z < P.z2 && !(x >= QUAD.x1 - 1 && x <= QUAD.x2 + 1 && z >= QUAD.z1 - 1 && z <= QUAD.z2 + 1)) || (z > P.z2 && Math.abs(x - 90.5) < 9);
  const stairs = (x, z) => { const a = Math.abs(x - 90.5) - 0.5; return (a >= 42 && z < 225 && (z < 155 || z > 216)) || (a <= 7 && z > 216 && z < 225); }; // no pictures in the stairwells
  const WALL = /terracotta|birch_planks|smooth_quartz$|quartz_block|gold_block|dark_oak_planks/, clear = (b) => /^(air|light_block)/.test(b);
  const spot = (face, u, line, f) => (face === "n" || face === "s" ? [u, f, line] : [line, f, u]);
  const fits = (face, u, line, f, w, h, gap = 0) => { const [dx, dz] = FACE[face].step; for (let a = u - gap; a < u + w + gap; a++) for (let q = f; q < f + h; q++) { const [x, , z] = spot(face, a, line, q), k = `${face},${x},${q},${z}`; if (used.has(k)) return false; if (a < u || a >= u + w) continue; if (!inside(x + dx, z + dz) || stairs(x + dx, z + dz) || !WALL.test(at(x, q, z)) || !clear(at(x + dx, q, z + dz)) || used.has(`${x + dx},${q},${z + dz}`)) return false; }
    return !gap || [u - 1, u + w].every((a) => { const [x, , z] = spot(face, a, line, f); return clear(at(x + dx, f, z + dz)); }); }; // off the corners, where two would overlap
  const hang = (face, u, line, f, size) => { const [w, h] = size.split("x").map(Number), n = (turnOf[size] = (turnOf[size] ?? -1) + 1), motif = ART[size][n % ART[size].length]; for (let a = u; a < u + w; a++) for (let q = f; q < f + h; q++) { const [x, , z] = spot(face, a, line, q); used.add(`${face},${x},${q},${z}`); used.add(`${x + FACE[face].step[0]},${q},${z + FACE[face].step[1]}`); } const [x, , z] = spot(face, u, line, f); out.push({ motif, w, h, face, x, y: G + f, z }); };
  // Every framed panel first, in its gold frame or covering it
  design.pictures.forEach(([x, f, z], i) => { for (const face of ["s", "n"]) if (i % 2 && fits(face, x - 1, z, f - 1, 4, 4)) hang(face, x - 1, z, f - 1, "4x4"); else if (fits(face, x, z, f, 2, 2)) hang(face, x, z, f, "2x2"); });
  // Then the plain walls, one every few steps
  for (const [l, { f }] of FLOORS.entries()) for (const face of ["s", "n", "e", "w"]) {
    const flat = face === "s" || face === "n", lines = flat ? [P.z1, P.z2 + 8] : [P.x1, P.x2], along = flat ? [P.x1, P.x2] : [P.z1, P.z2];
    for (let line = lines[0]; line <= lines[1]; line++) for (let u = along[0], n = line; u <= along[1]; u++) {
      const sizes = l === 2 ? [["4x2", 1], ["2x2", 1]] : [["3x3", 1], ["4x2", 2], ["3x4", 1], ["2x2", 2]], k = n % sizes.length;
      const pick = [...sizes.slice(k), ...sizes.slice(0, k)].find(([s, up]) => { const [w, h] = s.split("x").map(Number); return fits(face, u, line, f + up, w, h, 3); });
      if (pick) { hang(face, u, line, f + pick[1], pick[0]); u += +pick[0][0] + 14; n++; }
    }
  }
  return out;
}

const T = { byte: 1, int: 3, long: 4, float: 5, string: 8, list: 9, compound: 10 }, le = (n, f) => { const b = Buffer.alloc(n); f(b); return b; };
const text = (s) => Buffer.concat([le(2, (b) => b.writeUInt16LE(Buffer.byteLength(s))), Buffer.from(s)]);
const body = ([type, v]) => type === "byte" ? Buffer.from([v]) : type === "int" ? le(4, (b) => b.writeInt32LE(v)) : type === "long" ? le(8, (b) => b.writeBigInt64LE(BigInt(v))) : type === "float" ? le(4, (b) => b.writeFloatLE(v)) : type === "string" ? text(v)
  : type === "list" ? Buffer.concat([Buffer.from([v.length ? T[v[0][0]] : 0]), le(4, (b) => b.writeInt32LE(v.length)), ...v.map(body)]) : Buffer.concat([...Object.entries(v).flatMap(([k, q]) => [Buffer.from([T[q[0]]]), text(k), body(q)]), Buffer.from([0])]);
const list = (type, v) => ["list", v.map((q) => [type, q])];
// The structure's corner is the lowest, first block of the air in front of the wall; -1 leaves the blocks as they are
export function structure({ motif, w, h, face }) {
  const { Dir, Direction, turn, step: [dx, dz] } = FACE[face], flat = dz !== 0, size = flat ? [w, h, 1] : [1, h, w], near = 1 / 32, wall = dx + dz > 0 ? near : 1 - near, none = Array(w * h).fill(-1);
  const painting = { Dir: ["byte", Dir], Direction: ["byte", Direction], Motif: ["string", motif], Motion: list("float", [0, 0, 0]), OnGround: ["byte", 1], Pos: list("float", flat ? [w / 2, h / 2, wall] : [wall, h / 2, w / 2]), Rotation: list("float", [turn, 0]), UniqueID: ["long", -1000], identifier: ["string", "minecraft:painting"] };
  return Buffer.concat([Buffer.from([10, 0, 0]), body(["compound", { format_version: ["int", 1], size: list("int", size), structure: ["compound", { block_indices: ["list", [list("int", none), list("int", none)]], entities: ["list", [["compound", painting]]], palette: ["compound", { default: ["compound", { block_palette: ["list", []], block_position_data: ["compound", {}] }] }] }], structure_world_origin: list("int", [0, 0, 0]) }])]);
}
export const file = ({ motif, face }) => `art_${motif.toLowerCase()}_${face}`;
export const commands = (all) => all.map((p) => { const [dx, dz] = FACE[p.face].step; return `structure load pimp:${file(p)} ${p.x + dx} ${p.y} ${p.z + dz}`; });

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const all = paintings(); if (process.argv[2] === "files") { const dir = new URL("../pack/structures/pimp/", import.meta.url); mkdirSync(dir, { recursive: true }); for (const [size, motifs] of Object.entries(ART)) for (const motif of motifs) for (const face of Object.keys(FACE)) { const p = { motif, face, w: +size[0], h: +size[2] }; writeFileSync(new URL(`${file(p)}.mcstructure`, dir), structure(p)); } } else console.log(commands(all).join("\n"));
}
