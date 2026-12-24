import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { palaceBlocks, ranchBlocks, write } from "./pack-builds.mjs";
test("the palace alone fills its box and nothing outside it, on a solid foundation", () => {
  const { box: [x1, y1, z1, x2, y2, z2], BOXES, NAMES, ART } = palaceBlocks(), W = x2 - x1 + 1, D = z2 - z1 + 1, got = new Int16Array(W * D * (y2 - y1 + 1)).fill(-1);
  for (const [a, b, c, x, y, z, m] of BOXES) { assert(a >= x1 && b >= y1 && c >= z1 && x <= x2 && y <= y2 && z <= z2 && NAMES[m]); for (let q = b; q <= y; q++) for (let w = c; w <= z; w++) for (let u = a; u <= x; u++) got[((q - y1) * D + w - z1) * W + u - x1] = m; }
  assert(!got.includes(-1)); for (let i = 0; i < W * D * 4; i++) assert.equal(NAMES[got[i]], "dirt");
  assert(ART.length > 200); for (const [, x, y, z] of ART) assert(x >= x1 && x <= x2 && y >= y1 && y <= y2 && z >= z1 && z <= z2);
});
test("the add-on has every file its manifests and scripts ask for", () => {
  const out = mkdtempSync(join(tmpdir(), "builds-")); try {
    assert(existsSync(write(out))); const pack = join(out, "packs/WorldBuilds"), looks = JSON.parse(readFileSync(join(out, "packs/WorldBuildsLooks/manifest.json"), "utf8")), own = JSON.parse(readFileSync(join(pack, "manifest.json"), "utf8"));
    assert.deepEqual(own.dependencies.find((d) => d.uuid), { uuid: looks.header.uuid, version: looks.header.version });
    for (const f of ["main", "buildings", "guardlife", "guards", "palace", "ranch", "ranchlife"]) for (const [, q] of readFileSync(join(pack, `scripts/${f}.js`), "utf8").matchAll(/from "\.\/([^"]+)"/g)) assert(existsSync(join(pack, "scripts", q)), `${f} asks for ${q}`);
    for (const [a] of palaceBlocks().ART) assert(existsSync(join(pack, `structures/${a.replace(":", "/")}.mcstructure`)), a);
  } finally { rmSync(out, { recursive: true }); }
});
test("the ranch stays inside the space the first pack saved, and keeps that pack's id", () => {
  const { box: b, BOXES } = ranchBlocks(); assert.deepEqual(b, [93, 50, -71, 203, 99, 65]); for (const q of BOXES) assert(q[0] >= b[0] && q[1] >= b[1] && q[2] >= b[2] && q[3] <= b[3] && q[4] <= b[4] && q[5] <= b[5]);
  const m = JSON.parse(readFileSync(new URL("../buildpack/manifest.json", import.meta.url), "utf8")); assert.equal(m.header.uuid, "f2f6c1de-6f5c-4b0e-9a55-0d6f0a7c3e01"); assert(m.header.version[0] >= 2);
});
