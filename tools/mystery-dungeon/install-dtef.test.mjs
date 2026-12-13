import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectDtefPng, installDtef, validateDtefMetadata } from "./install-dtef.mjs";

function header(width = 432, height = 192) {
  // The installer only checks the PNG signature and IHDR dimensions.
  const data = Buffer.alloc(33);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(data);
  data.writeUInt32BE(13, 8);
  data.write("IHDR", 12, "ascii");
  data.writeUInt32BE(width, 16);
  data.writeUInt32BE(height, 20);
  return data;
}

test("DTEF metadata and PNG dimensions must match the 24px SkyTemple export", () => {
  validateDtefMetadata('<DungeonTileset dimensions="24"></DungeonTileset>');
  assert.deepEqual(inspectDtefPng(header()), { width: 432, height: 192 });
  assert.throws(() => validateDtefMetadata('<DungeonTileset dimensions="32" />'));
  assert.throws(() => inspectDtefPng(header(256, 256)));
  assert.throws(() => inspectDtefPng(Buffer.from("not png")));
});

test("Only a named local biome receives the user-provided export", async () => {
  const root = await mkdtemp(join(tmpdir(), "mondria-dtef-test-"));
  try {
    const source = join(root, "source"), output = join(root, "destination");
    await mkdir(source, { recursive: true });
    await writeFile(join(source, "tileset.dtef.xml"),
      '<DungeonTileset dimensions="24"></DungeonTileset>');
    const image = header();
    await writeFile(join(source, "tileset_0.png"), image);
    await assert.rejects(installDtef(source, "../outside", output), /Unknown biome/);
    const result = await installDtef(source, "overgrown", output);
    assert.equal(result.width, 432);
    assert.equal(result.height, 192);
    assert.deepEqual(await readFile(join(output, "overgrown", "tileset_0.png")), image);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
