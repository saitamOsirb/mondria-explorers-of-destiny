import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SOURCE_RECT, MAP_WIDTH, MAP_HEIGHT, decodeSquarePng,
  squareSheetEntrances, squareSheetMask, connectedWalkability } from "./pokemon-square-sheet.mjs";

const IMAGE_PATH = process.env.POKEMON_SQUARE_SHEET ||
  new URL("../../client/public/ui/mystery-dungeon/official-square/square-sheet.png", import.meta.url);

test("sheet uses only the authentic city region, excluding captions and strips", () => {
  assert.deepEqual(SOURCE_RECT, { x: 45, y: 24, width: 958, height: 719 });
  assert.equal(MAP_WIDTH, 960);
  assert.equal(MAP_HEIGHT, 720);
});

test("uploaded sheet decodes true RGB and yields its own, versioned collision grid", async () => {
  const bytes = await readFile(IMAGE_PATH);
  const image = decodeSquarePng(bytes);
  assert.deepEqual([image.width, image.height, image.channels], [1064, 1007, 3]);
  const at = (346 * image.width + 550) * image.channels;
  assert.deepEqual(Array.from(image.pixels.subarray(at, at + 3)), [240, 240, 200]);
  const mask = squareSheetMask(bytes);
  assert.deepEqual([mask.widthTiles, mask.heightTiles], [120, 90]);
  assert.equal(mask.walkableCount + mask.blockedCount, 120 * 90);
  assert.ok(mask.walkableCount > 1000);
  assert.match(mask.source, /NOT original BMA collision/);
});

test("all Mondria locations have a reachable walkable tile from Square spawn", async () => {
  const mask = squareSheetMask(await readFile(IMAGE_PATH));
  const manifest = squareSheetEntrances();
  const connected = connectedWalkability(mask.rows, manifest.spawn);
  assert.ok(connected.size > 1300, "spawn must reach the main paths and wooden bridge");
  for (const entrance of manifest.entrances) {
    let minDistance = Infinity;
    for (const cell of connected) {
      const x = cell % mask.widthTiles, y = Math.floor(cell / mask.widthTiles);
      minDistance = Math.min(minDistance,
        Math.hypot(x * 8 + 4 - entrance.x, y * 8 + 4 - entrance.y));
    }
    assert.ok(minDistance <= entrance.radius - 3,
      `No safe approach to ${entrance.id}: ${minDistance.toFixed(1)} px`);
  }
});
