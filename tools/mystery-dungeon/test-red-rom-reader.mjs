import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { readGbaHeader, verifyEuropeanRedRom, gbaPointerOffset,
  inspectSiro, scanPrintableRuns, decodeGroundChunkMap, decodeGroundCollision,
  readEuropeanSquareSections,
  inspectEuropeanRedRom, RED_ROM_EU } from "./red-rom-reader.mjs";

test("GBA header is interpreted without applying another region's offsets", () => {
  const data = Buffer.alloc(0xc0);
  data.write("POKE DUNGEON", 0xa0, "ascii");
  data.write("B24P01", 0xac, "ascii");
  data[0xb2] = 0x96;
  assert.equal(readGbaHeader(data).gameCode, "B24P");
  assert.equal(readGbaHeader(data).makerCode, "01");
  assert.throws(() => verifyEuropeanRedRom(data), /Unsupported cartridge/);
  assert.equal(gbaPointerOffset(0x08000020, 100), 32);
  assert.equal(gbaPointerOffset(0x09000020, 100), null);
});

test("SIR0 pointer headers are only accepted inside ROM bounds", () => {
  const bytes = Buffer.alloc(100);
  bytes.write("SIRO");
  bytes.writeUInt32LE(0x08000010, 4);
  assert.equal(inspectSiro(bytes, 0).firstDataOffset, 16);
  bytes.write("INVALID");
  assert.equal(inspectSiro(bytes, 0), null);
});

test("printable text inventory does not infer a localized narrative script", () => {
  const data = Buffer.from([0, ...Buffer.from("Wake up already"), 0xff,
    ...Buffer.from("short"), 0]);
  assert.deepEqual(scanPrintableRuns(data, 10),
    [{ offset: 1, byteLength: "Wake up already".length }]);
});

test("BMA original chunk NRL reconstructs row deltas, not invented collision", () => {
  const bma = Buffer.from([
    6, 6, 3, 3, 2, 2, 1, 0, 0, 0, 1, 0,
    0xc0, 0x04, 0x30, 0x00, // two 12-bit chunk IDs: 4 and 3
    0x00, // copy from preceding row
  ]);
  const result = decodeGroundChunkMap(bma);
  assert.deepEqual(result.chunkIndices, [[4, 3], [4, 3]]);
  assert.equal(result.bytesConsumed, 17);
  assert.equal(result.collisionSectionsStillEncoded, 1);
});

test("BMA collision RLE restores real tile solidity via previous-row XOR", () => {
  const bma = Buffer.from([
    6, 3, 3, 3, 2, 1, 1, 0, 0, 0, 1, 0,
    0xc0, 0x01, 0x20, 0x00, // chunk 1 and chunk 2
    0x85,                   // six solid tiles
    0x05,                   // six unchanged (still solid)
    0x82, 0x02,             // first three toggle to walkable
  ]);
  // The synthetic header declares 3 tile-rows and one chunk-row, deliberately
  // allowing a collision mask independent from the map's decorative imagery.
  const map = { widthTiles: 6, heightTiles: 3, bytesConsumed: 16 };
  const collision = decodeGroundCollision(bma, map);
  assert.deepEqual(collision.rows, [
    [1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1], [0, 0, 0, 1, 1, 1],
  ]);
  assert.equal(collision.blockedCount, 15);
  assert.equal(collision.walkableCount, 3);
  assert.equal(collision.bytesConsumed, bma.length);
  assert.throws(() => decodeGroundCollision(bma.subarray(0, -1), map),
    /Truncated BMA collision stream/);
});

const romPath = process.env.PMD_RED_ROM;
test("user-owned European ROM exposes the actual Pokémon Square chunk map",
  { skip: !romPath }, async () => {
    const data = await readFile(romPath);
    const sections = readEuropeanSquareSections(data);
    assert.equal(sections.bpl.length, 304);
    assert.equal(sections.bpc.length, 11092);
    const square = decodeGroundChunkMap(sections.bma);
    assert.equal(square.widthTiles, 144);
    assert.equal(square.heightTiles, 111);
    assert.equal(square.chunkIndices.length, 37);
    assert.equal(square.chunkIndices[0].length, 48);
    assert.ok(square.chunkIndices.flat().every(index => index >= 0 && index < 94));
    const collision = decodeGroundCollision(sections.bma, square);
    assert.equal(collision.rows.length, 111);
    assert.ok(collision.rows.every(row => row.length === 144));
    assert.equal(collision.blockedCount, 6888);
    assert.equal(collision.walkableCount, 9096);
    assert.equal(collision.bytesConsumed, sections.bma.length);
    const audit = inspectEuropeanRedRom(data);
    assert.equal(audit.cartridge.md5, RED_ROM_EU.md5);
    assert.equal(audit.officialSquare.chunkMapDecoded, true);
    assert.equal(audit.officialSquare.collisionDecoded, true);
    assert.equal(audit.extractionStatus.audioAndMusic, "not-decoded");
  });
