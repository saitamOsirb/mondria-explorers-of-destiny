#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { decodeSquarePng, squareSheetMask, squareSheetEntrances } from "./pokemon-square-sheet.mjs";
import { normalizeSquareImage, tileizeSquare, maskRectangles,
  buildSquareTiledMap, renderTiledLayers, extractTiledGameplay } from "./pokemon-square-tiled.mjs";

const COLS = 120, ROWS = 90, TILE = 8;
const synthetic = () => {
  const pixels = Buffer.alloc(COLS * ROWS * TILE * TILE * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const px = (i / 4) % (COLS * TILE);
    const py = Math.floor((i / 4) / (COLS * TILE));
    pixels[i] = (Math.floor(px / TILE) % 2) * 200;
    pixels[i + 1] = (Math.floor(py / TILE) % 2) * 200;
    pixels[i + 2] = (px + py) % 256;
    pixels[i + 3] = 255;
  }
  return { width: COLS * TILE, height: ROWS * TILE, pixels };
};

test("tile map round-trips pixels without baking a single image layer", () => {
  const image = synthetic(), tiles = tileizeSquare(image);
  assert.equal(tiles.data.length, COLS * ROWS);
  assert.ok(tiles.tileCount > 1 && tiles.tileCount < tiles.data.length);
  const rows = Array.from({ length: ROWS }, () => "0".repeat(COLS));
  rows[10] = "0".repeat(20) + "1".repeat(15) + "0".repeat(COLS - 35);
  rows[11] = rows[10];
  const mask = { rows };
  const map = buildSquareTiledMap(tiles, mask, squareSheetEntrances());
  assert.equal(map.type, "map");
  assert.deepEqual(map.layers.map(x => x.name),
    ["Suelo", "Detalles", "Primer plano", "Colisiones", "Entradas"]);
  assert.equal(map.layers[0].data.length, COLS * ROWS);
  assert.equal(map.layers[3].objects.length, 1);
  assert.deepEqual([map.layers[3].objects[0].x, map.layers[3].objects[0].y,
    map.layers[3].objects[0].width, map.layers[3].objects[0].height],
    [20 * TILE, 10 * TILE, 15 * TILE, 2 * TILE]);
  assert.equal(map.layers[4].objects.length, 9);
  const exported = decodeSquarePng(renderTiledLayers(map, tiles.atlas));
  assert.equal(exported.channels, 4);
  assert.deepEqual(exported.pixels, image.pixels);
  const result = extractTiledGameplay(map);
  assert.deepEqual(result.mask.rows, mask.rows);
  assert.equal(result.terrain[10][20], "#");
  assert.equal(result.terrain[12][20], ".");
});

test("Tiled foreground changes are rendered and collision editing is exported", () => {
  const tiles = tileizeSquare(synthetic());
  const map = buildSquareTiledMap(tiles, { rows: Array(ROWS).fill("0".repeat(COLS)) },
    squareSheetEntrances());
  const before = decodeSquarePng(renderTiledLayers(map, tiles.atlas));
  map.layers[2].data[0] = map.layers[0].data[1];
  const after = decodeSquarePng(renderTiledLayers(map, tiles.atlas));
  assert.notDeepEqual(after.pixels.subarray(0, 32), before.pixels.subarray(0, 32));
  map.layers[3].objects.push({ x: 0, y: 0, width: TILE, height: TILE });
  assert.equal(extractTiledGameplay(map).mask.rows[0][0], "1");
});

test("collision rectangles preserve exact grid coverage", () => {
  const rows = Array(ROWS).fill("1".repeat(COLS));
  assert.deepEqual(maskRectangles(rows), [{ x: 0, y: 0, width: 960, height: 720 }]);
});

test("real user rip (when provided) renders pixel-exact and has reachable entrances", async t => {
  const source = process.env.POKEMON_SQUARE_SHEET;
  if (!source) { t.skip("Set POKEMON_SQUARE_SHEET to test the user-supplied screenshot"); return; }
  const original = await readFile(source);
  const image = normalizeSquareImage(original);
  const tiles = tileizeSquare(image);
  const mask = squareSheetMask(original);
  const map = buildSquareTiledMap(tiles, mask, squareSheetEntrances());
  const exported = decodeSquarePng(renderTiledLayers(map, tiles.atlas));
  assert.deepEqual(exported.pixels, image.pixels);
  assert.deepEqual(extractTiledGameplay(map).mask.rows, mask.rows);
  assert.equal(map.layers[4].objects.length, 9);
});
