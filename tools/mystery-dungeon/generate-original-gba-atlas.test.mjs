import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { BIOMES, COLUMNS, ROWS, TILE, WIDTH, HEIGHT, VARIATIONS,
  createGbaAtlas, generateGbaAtlases } from "./generate-original-gba-atlas.mjs";

function decodedRgba(png) {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), WIDTH);
  assert.equal(png.readUInt32BE(20), HEIGHT);
  assert.equal(png[24], 8);
  assert.equal(png[25], 6); // 8-bit RGBA
  const data = [];
  for (let offset = 8; offset < png.length;) {
    const bytes = png.readUInt32BE(offset);
    const kind = png.toString("ascii", offset + 4, offset + 8);
    if (kind === "IDAT") data.push(png.subarray(offset + 8, offset + 8 + bytes));
    offset += bytes + 12;
    if (kind === "IEND") break;
  }
  const raster = inflateSync(Buffer.concat(data));
  assert.equal(raster.length, HEIGHT * (1 + WIDTH * 4));
  const pixel = (x, y) => {
    const start = y * (1 + WIDTH * 4);
    assert.equal(raster[start], 0);
    return [...raster.subarray(start + 1 + x * 4, start + 5 + x * 4)];
  };
  return { pixel };
}

test("Fifteen original GBA terrain sheets are deterministic, distinct, and exactly 18×8 native cells", () => {
  assert.equal(TILE, 24);
  assert.equal(COLUMNS, 18);
  assert.equal(ROWS, 8);
  const images = new Set();
  assert.equal(VARIATIONS, 5);
  for (const biome of BIOMES) for (let variation = 0; variation < VARIATIONS; variation++) {
    const png = createGbaAtlas(biome, variation);
    assert.deepEqual(png, createGbaAtlas(biome, variation));
    const { pixel } = decodedRgba(png);
    // DTEF's slot 17 is intentionally unpopulated in all three tile regions.
    for (const section of [0, 6, 12]) {
      assert.equal(pixel((section + 5) * 24 + 12, 2 * 24 + 12)[3], 0);
      assert.equal(pixel((section + 1) * 24 + 12, 1 * 24 + 12)[3], 255);
    }
    images.add(png.toString("base64"));
  }
  assert.equal(images.size, BIOMES.length * VARIATIONS);
});

test("GBA floor contacts shade exposed edges but leave connected seams unframed", () => {
  const { pixel } = decodedRgba(createGbaAtlas("overgrown", 3));
  // Tile 7 connects to every neighbor, while tile 10 has no matching neighbor.
  const connected = pixel((12 + 7 % 6) * TILE + 12, Math.floor(7 / 6) * TILE);
  const exposed = pixel((12 + 10 % 6) * TILE + 12, Math.floor(10 / 6) * TILE);
  assert.deepEqual(exposed, [0x30, 0x43, 0x33, 255],
    "A missing north-floor neighbor uses the overgrown shadow palette");
  assert.notDeepEqual(connected, exposed,
    "A fully connected floor must not inherit its exposed edge frame");
});

test("Generated GBA art is checked in and custom replacements cannot be overwritten silently", () => {
  const checkedIn = resolve(dirname(fileURLToPath(import.meta.url)),
    "../../client/public/dungeon/gba/atlas");
  assert.equal(generateGbaAtlases(checkedIn, { check: true }).length, 15);
  const target = mkdtempSync(join(tmpdir(), "mondria-gba-art-"));
  try {
    assert.equal(generateGbaAtlases(target).length, 15);
    const selected = join(target, "overgrown", "tileset_0.png");
    const original = readFileSync(selected);
    writeFileSync(selected, Buffer.from("custom user art"));
    assert.throws(() => generateGbaAtlases(target), /not overwritten/);
    assert.equal(readFileSync(selected).toString(), "custom user art");
    assert.equal(generateGbaAtlases(target, { replace: true }).length, 15);
    assert.deepEqual(readFileSync(selected), original);
  } finally {
    rmSync(target, { recursive: true, force: true });
  }
});
