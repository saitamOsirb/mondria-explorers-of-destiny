import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { readEuropeanSquareSections } from "./red-rom-reader.mjs";
import { decodeGroundPalettes, decodeRawGroundBpc, renderGroundPixels,
  encodeGroundPng } from "./ground-background-renderer.mjs";

function sample() {
  const bpl = Buffer.alloc(4 + 15 * 4);
  bpl.writeUInt16LE(1);
  bpl.set([235, 40, 25], 4); // palette 0, index 1: red
  bpl.set([35, 195, 70], 8); // palette 0, index 2: green
  const bpc = Buffer.alloc(16 + 32 + 18);
  bpc.writeUInt16LE(3, 0);
  bpc.writeUInt16LE(3, 2);
  bpc.writeUInt16LE(2, 4); // transparent tile 0 and one 4bpp tile
  bpc.writeUInt16LE(2, 14); // blank chunk and one 3x3 chunk
  bpc.fill(0x11, 16, 48);
  bpc[16] = 0x21; // first pixel red, second green
  for (let n = 0; n < 9; n++) bpc.writeUInt16LE(n === 1 ? 0x401 : 1, 48 + n * 2);
  const bma = Buffer.from([
    6, 3, 3, 3, 2, 1, 1, 0, 0, 0, 1, 0,
    0xc0, 0x01, 0x00, 0x00, // chunk 1, empty chunk 0
    0x05, 0x05, 0x05,       // all walkable, three tile rows
  ]);
  return { bpl, bpc, bma };
}

test("BPL and raw BPC decode authentic palette/tile/chunk fields", () => {
  const { bpl, bpc } = sample();
  const palettes = decodeGroundPalettes(bpl);
  assert.deepEqual(palettes[0][0], [0, 0, 0, 0]);
  assert.deepEqual(palettes[0][1], [235, 40, 25, 255]);
  const parsed = decodeRawGroundBpc(bpc);
  assert.deepEqual(parsed.chunks[1][1], { tileId: 1, flipX: true,
    flipY: false, palette: 0 });
  assert.throws(() => decodeRawGroundBpc(bpc.subarray(0, -2)),
    /packed or truncated/);
});

test("BPC map renderer joins real tiles to BMA geometry and collision", () => {
  const { bpl, bpc, bma } = sample();
  const { width, height, rgba, collision } = renderGroundPixels(bpl, bpc, bma);
  const at = (x, y) => Array.from(rgba.subarray((y * width + x) * 4,
    (y * width + x) * 4 + 4));
  assert.deepEqual([width, height], [48, 24]);
  assert.deepEqual(at(0, 0), [235, 40, 25, 255]);
  assert.deepEqual(at(1, 0), [35, 195, 70, 255]);
  assert.deepEqual(at(8, 0), [235, 40, 25, 255]); // horizontally flipped tile
  assert.deepEqual(at(15, 0), [235, 40, 25, 255]);
  assert.deepEqual(at(30, 0), [0, 0, 0, 0]); // blank chunk
  assert.equal(collision.walkableCount, 18);
});

test("PNG encoder writes standards-compliant RGBA dimensions and scanlines", () => {
  const { bpl, bpc, bma } = sample();
  const map = renderGroundPixels(bpl, bpc, bma);
  const png = encodeGroundPng(map.width, map.height, map.rgba);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 48);
  assert.equal(png.readUInt32BE(20), 24);
  assert.equal(png[25], 6); // PNG RGBA colour type
  const idat = png.indexOf("IDAT", 30, "ascii");
  const length = png.readUInt32BE(idat - 4);
  const rows = inflateSync(png.subarray(idat + 4, idat + 4 + length));
  assert.equal(rows[0], 0); // scanline filter None
  assert.deepEqual(Array.from(rows.subarray(1, 5)), [235, 40, 25, 255]);
  assert.throws(() => encodeGroundPng(5, 5, Buffer.alloc(2)), /Invalid ground/);
});

test("EU private BPC is not silently treated as already-decoded US tile data",
  { skip: !process.env.PMD_RED_ROM }, async () => {
    const rom = await readFile(process.env.PMD_RED_ROM);
    const sections = readEuropeanSquareSections(rom);
    assert.throws(() => decodeRawGroundBpc(sections.bpc),
      /packed or truncated/);
  });
