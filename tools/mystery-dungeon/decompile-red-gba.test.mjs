import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import {
  parseRedDecompileArgs, ensurePrivateRedOutput, inspectAtBlock,
  scanAtSignatures, inventoryDungeonArchive, buildRedRescueMosaic,
} from "./decompile-red-gba.mjs";

test("CLI rejects missing ROM and invalid mixes, and accepts Windows style paths", () => {
  assert.throws(() => parseRedDecompileArgs([]), /Missing --rom/);
  assert.throws(() => parseRedDecompileArgs(["--rom"]), /Missing value/);
  assert.throws(() => parseRedDecompileArgs(["--rom", "game.gba", "--wat"]), /Unknown option/);
  assert.throws(() => parseRedDecompileArgs(["--rom", "a.gba", "--decoded-bpc", "x"]), /requires --square/);
  assert.throws(() => parseRedDecompileArgs(["--rom", "a.gba", "--metadata-only", "--square"]), /cannot/);
  assert.equal(parseRedDecompileArgs(["--rom", "C:\\games\\red.gba", "--replace"]).rom,
    "C:\\games\\red.gba");
});

test("private paths cannot write to tracked client/public or repo directory", () => {
  assert.throws(() => ensurePrivateRedOutput(resolve("client/public/dungeon")), /must be under/);
  assert.throws(() => ensurePrivateRedOutput(resolve(".")), /must be under/);
  const privatePath = ensurePrivateRedOutput(resolve("tools/mystery-dungeon/local-rom-assets/demo"));
  assert.ok(privatePath.endsWith(join("local-rom-assets", "demo")));
});

test("AT4P metadata scan is bounded and ignores malformed signatures", () => {
  const bytes = Buffer.alloc(140);
  bytes.write("AT4P", 12);
  bytes.writeUInt16LE(25, 17);
  bytes.writeUInt16LE(9, 28);
  bytes.write("AT3P", 72);
  bytes.writeUInt16LE(22, 77);
  bytes.write("AT4P", 105);
  bytes.writeUInt16LE(5000, 110);
  const a = inspectAtBlock(bytes, 12);
  assert.deepEqual(a, { magic: "AT4P", offset: 12, compressedBytes: 25,
    decodedBytes: 9, decodeSupported: true });
  const found = scanAtSignatures(bytes);
  assert.deepEqual(found.map(x => x.offset), [12, 72]);
  assert.equal(found[1].decodeSupported, false);
  assert.equal(inspectAtBlock(bytes, 105), null);
  assert.throws(() => scanAtSignatures(bytes, 0), /Invalid/);
});

test("archive classification does not confuse palette, metatile and boss-map data", () => {
  const rom = Buffer.alloc(200);
  rom.write("AT4P", 12); rom.writeUInt16LE(24, 17); rom.writeUInt16LE(14, 28);
  rom.write("AT4P", 80); rom.writeUInt16LE(24, 85); rom.writeUInt16LE(12, 96);
  const found = inventoryDungeonArchive(rom, new Map([
    ["b14fon", 12], ["b14pal", 50], ["b64emap0", 80],
  ]));
  assert.equal(found.length, 3);
  assert.equal(found[0].tilesetId, 14);
  assert.match(found[0].category, /graphics/);
  assert.match(found[1].category, /palette/);
  assert.match(found[2].category, /boss-room/);
  assert.equal(found[0].safelyDecoded, true);
  assert.equal(found[1].safelyDecoded, false);
});

test("mosaic is local-only and accurately marks atlas previews vs true screenshots", () => {
  const html = buildRedRescueMosaic([
    { stageId: "tiny-woods", floorCount: 3, terrain: [{ tilesetId: 14, floors: 3 }] },
  ], true);
  assert.match(html, /dungeon-atlases\/14\/tileset_0\.png/);
  assert.match(html, /NOT a scene screenshot/);
  assert.doesNotMatch(html, /https?:\/\//);
});

test("real user ROM integration stays opt-in through PMD_RED_ROM", {
  skip: !process.env.PMD_RED_ROM,
}, async () => {
  const { main } = await import("./decompile-red-gba.mjs");
  const out = await mkdtemp(join(tmpdir(), "pmd-red-index-"));
  try {
    const result = await main(["--rom", process.env.PMD_RED_ROM, "--out", out,
      "--metadata-only"]);
    assert.equal(result.stageCount, 19);
    assert.ok(result.archiveEntries >= 100);
    const report = JSON.parse(await readFile(join(out, "report.json"), "utf8"));
    assert.equal(report.extraction.terrainAtlases, "indexed-only");
    assert.equal(report.extraction.pokemonSprites, "not-decoded");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
