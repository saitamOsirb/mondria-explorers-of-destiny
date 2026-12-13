#!/usr/bin/env node
/** Map-only import of the user-supplied Pokémon Square sheet. The screenshot
 * includes animation strips and labels OUTSIDE SOURCE_RECT; do not display them.
 * Unlike the legacy ROM BMA mask, this is an estimated visual navigation mask.
 */
import { readFile, writeFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

export const SOURCE_RECT = Object.freeze({ x: 45, y: 24, width: 958, height: 719 });
export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 720;
export const TILE = 8;

const ENTRANCES = [
  { id: "base", x: 28, y: 327, radius: 42 },
  { id: "kecleon-shop", x: 296, y: 290, radius: 36 },
  { id: "kecleon-wares", x: 403, y: 286, radius: 36 },
  { id: "pelipper", x: 925, y: 326, radius: 42 },
  { id: "dojo", x: 522, y: 687, radius: 46 },
  { id: "expeditions", x: 505, y: 511, radius: 46 },
  { id: "pond", x: 514, y: 33, radius: 42 },
  { id: "mailbox", x: 80, y: 328, radius: 38 },
];

// Conservative no-walk outlines for roofs and façades. Entrances are placed
// on the approach paths outside these shapes, not inside a painted building.
const BUILDING_BOUNDS = [
  [264, 170, 345, 270], [353, 163, 436, 258],
  [620, 159, 703, 249], [767, 162, 848, 253],
  [293, 376, 396, 512], [623, 349, 703, 496], [728, 354, 816, 496],
];

/** Small dependency-free PNG reader: exact source pixels, no resampling or AI.
 * Supports 8-bit RGB/RGBA PNGs with their standard five row filters. */
export function decodeSquarePng(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.subarray(0, 8).equals(
    Buffer.from("89504e470d0a1a0a", "hex"))) throw new Error("Not a PNG");
  let at = 8, width = 0, height = 0, channels = 0;
  const blocks = [];
  while (at + 12 <= buffer.length) {
    const size = buffer.readUInt32BE(at);
    const type = buffer.toString("ascii", at + 4, at + 8);
    if (at + 12 + size > buffer.length) throw new Error("Truncated PNG");
    const chunk = buffer.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0); height = chunk.readUInt32BE(4);
      if (chunk[8] !== 8 || ![2, 6].includes(chunk[9]) || chunk[12] !== 0 ||
          !width || !height || width * height > 8_000_000) throw new Error("Unsupported PNG");
      channels = chunk[9] === 2 ? 3 : 4;
    } else if (type === "IDAT") blocks.push(chunk);
    else if (type === "IEND") break;
    at += 12 + size;
  }
  if (!width || !blocks.length) throw new Error("Missing PNG image data");
  const raw = inflateSync(Buffer.concat(blocks));
  const stride = width * channels;
  if (raw.length !== height * (stride + 1)) throw new Error("PNG scanline length mismatch");
  const pixels = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    const offset = y * (stride + 1), type = raw[offset];
    if (type > 4) throw new Error("Unknown PNG filter");
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const a = x >= channels ? pixels[index - channels] : 0;
      const b = y ? pixels[index - stride] : 0;
      const c = y && x >= channels ? pixels[index - stride - channels] : 0;
      let predictor = 0;
      if (type === 1) predictor = a;
      else if (type === 2) predictor = b;
      else if (type === 3) predictor = Math.floor((a + b) / 2);
      else if (type === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[index] = (raw[offset + 1 + x] + predictor) & 255;
    }
  }
  return { width, height, channels, pixels };
}

/** Conservative safe walkways: light path/stone pixels only. Grass, water,
 * trees, roofs, walls and fences are solid until mapped with proper GBA events. */
export function buildSquareWalkability(png) {
  if (png.width !== 1064 || png.height !== 1007)
    throw new Error("The rip must be the exact supplied 1064x1007 sheet");
  const rows = [];
  for (let ty = 0; ty < MAP_HEIGHT / TILE; ty++) {
    let row = "";
    for (let tx = 0; tx < MAP_WIDTH / TILE; tx++) {
      let path = 0;
      for (const sy of [1, 3, 5, 7]) for (const sx of [1, 3, 5, 7]) {
        const ix = SOURCE_RECT.x + Math.min(SOURCE_RECT.width - 1,
          Math.floor((tx * TILE + sx) * SOURCE_RECT.width / MAP_WIDTH));
        const iy = SOURCE_RECT.y + Math.min(SOURCE_RECT.height - 1,
          Math.floor((ty * TILE + sy) * SOURCE_RECT.height / MAP_HEIGHT));
        const offset = (iy * png.width + ix) * png.channels;
        const r = png.pixels[offset], g = png.pixels[offset + 1], b = png.pixels[offset + 2];
        if (r >= 199 && g >= 196 && b >= 118 && b <= 240 && Math.abs(r - g) <= 32)
          path++;
      }
      // The wooden footbridge is passable despite using dark wood pixels.
      const cx = tx * TILE + 4, cy = ty * TILE + 4;
      const woodenBridge = cx >= 113 && cx <= 205 && cy >= 307 && cy <= 343;
      const building = BUILDING_BOUNDS.some(([left, top, right, bottom]) =>
        cx >= left && cx <= right && cy >= top && cy <= bottom);
      // Image-derived heuristic, explicitly NOT original ROM collision data.
      row += !building && (path >= 8 || woodenBridge) ? "0" : "1";
    }
    rows.push(row);
  }
  return rows;
}

export function connectedWalkability(rows, start) {
  const width = MAP_WIDTH / TILE;
  const startX = Math.floor(start[0] / TILE), startY = Math.floor(start[1] / TILE);
  const queue = [[startX, startY]];
  const visited = new Set([startY * width + startX]);
  if (rows[startY]?.[startX] !== "0") return visited;
  for (let index = 0; index < queue.length; index++) {
    const [x, y] = queue[index];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = ny * width + nx;
      if (ny < 0 || ny >= rows.length || nx < 0 || nx >= width ||
          rows[ny][nx] !== "0" || visited.has(key)) continue;
      visited.add(key); queue.push([nx, ny]);
    }
  }
  return visited;
}

export function squareSheetEntrances() {
  return { schemaVersion: 2,
    source: "Mondria approximate locations on supplied Pokémon Square sheet, not extracted ROM warps",
    spawn: [515, 326], entrances: ENTRANCES };
}

export function squareSheetMask(buffer) {
  const image = decodeSquarePng(buffer);
  const rows = buildSquareWalkability(image);
  return { widthTiles: MAP_WIDTH / TILE, heightTiles: MAP_HEIGHT / TILE,
    source: "Visual estimate from user-supplied rip; NOT original BMA collision",
    blockedCount: rows.join("").replaceAll("0", "").length,
    walkableCount: rows.join("").replaceAll("1", "").length, rows };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [, , input, maskPath, entrancesPath, serverTerrainPath] = process.argv;
  if (!input || !maskPath || !entrancesPath) {
    console.error("Usage: node pokemon-square-sheet.mjs INPUT.png MASK.json ENTRANCES.json [SERVER_TERRAIN.ts]");
    process.exitCode = 1;
  } else {
    const mask = squareSheetMask(await readFile(input));
    await writeFile(maskPath, JSON.stringify(mask, null, 2) + "\n");
    await writeFile(entrancesPath, JSON.stringify(squareSheetEntrances(), null, 2) + "\n");
    if (serverTerrainPath) {
      const lines = mask.rows.map(row => `  ${JSON.stringify(row.replaceAll("0", ".").replaceAll("1", "#"))},`);
      await writeFile(serverTerrainPath,
        "// Generated by tools/mystery-dungeon/pokemon-square-sheet.mjs.\n" +
        "// Visual path estimate from the user-supplied rip; NOT GBA collision data.\n" +
        "// Keep in sync with client/public/.../collision-mask-sheet.json.\n" +
        "export const TOWN_SQUARE_TERRAIN = [\n" + lines.join("\n") + "\n] as const;\n");
    }
    console.log(`Wrote ${mask.widthTiles}x${mask.heightTiles} visual mask (${mask.walkableCount} walkable)`);
  }
}
