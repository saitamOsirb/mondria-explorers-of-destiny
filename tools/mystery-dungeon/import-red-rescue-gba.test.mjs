import assert from "node:assert/strict";
import test from "node:test";
import { deflateSync } from "node:zlib";
import {
  STAGE_RUNS, DTEF_MASKS, gbaNeighborMask,
  decompressAt, encodePng, fixedRoomSelection, readRomFromZip,
} from "./import-red-rescue-gba.mjs";

test("all 19 story stages retain 187 authentic floor assignments", () => {
  assert.equal(Object.keys(STAGE_RUNS).length, 19);
  assert.equal(Object.values(STAGE_RUNS).reduce((n, runs) =>
    n + runs.reduce((m, [, floors]) => m + floors, 0), 0), 187);
  assert.deepEqual(STAGE_RUNS["mt-steel"], [[39, 5], [40, 3], [64, 1]]);
  assert.deepEqual(STAGE_RUNS["magma-cavern"], [[46, 7], [59, 10], [48, 6]]);
  assert.deepEqual(STAGE_RUNS["sky-tower-summit"], [[35, 8], [71, 1]]);
});

test("DTEF directions correspond to the GBA adjacency bit layout", () => {
  assert.equal(DTEF_MASKS.length, 48);
  assert.equal(gbaNeighborMask(1), 0x10); // north
  assert.equal(gbaNeighborMask(16), 0x01); // south
  assert.equal(gbaNeighborMask(255), 255);
  assert.equal(gbaNeighborMask(0), 0);
});

test("AT4P literals decompress to their expected length", () => {
  const header = Buffer.alloc(18);
  header.write("AT4P", 0);
  header[4] = "X".charCodeAt(0);
  header.writeUInt16LE(22, 5);
  header.writeUInt16LE(3, 16);
  const result = decompressAt(Buffer.concat([header, Buffer.from([0xe0, 7, 8, 9])]), 0);
  assert.deepEqual([...result], [7, 8, 9]);
});

test("PNG encoder emits a valid 432 by 192 RGBA sprite sheet", () => {
  const png = encodePng(Buffer.alloc(432 * 192 * 4, 127));
  assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 432);
  assert.equal(png.readUInt32BE(20), 192);
});

test("fixed-room classifier selects genuine boss metatiles", () => {
  const emap = Buffer.alloc(24 * 24, 1);
  for (let y = 6; y < 18; y++) for (let x = 6; x < 18; x++) emap[y * 24 + x] = 11;
  const choose = fixedRoomSelection(emap);
  assert.equal(choose(0, 255, 0), 1);
  assert.equal(choose(2, 255, 0), 11);
});

test("ZIP reader rejects a ZIP with no cartridge", () => {
  const payload = deflateSync(Buffer.from("example"));
  assert.throws(() => readRomFromZip(payload), /ZIP central directory/);
});
