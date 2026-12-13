/**
 * Generate Mondria-owned, 24px pixel-art terrain sheets for its GBA dungeon mode.
 * No ROM, Nintendo graphics, SkyTemple exports, or third-party assets are read.
 *
 * From the repository root:
 *   node tools/mystery-dungeon/generate-original-gba-atlas.mjs
 *   node tools/mystery-dungeon/generate-original-gba-atlas.mjs --check
 * Existing custom sheets are never overwritten without --replace.
 */
import { deflateSync } from "node:zlib";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const TILE = 24;
export const COLUMNS = 18;
export const ROWS = 8;
export const WIDTH = COLUMNS * TILE;
export const HEIGHT = ROWS * TILE;
export const BIOMES = ["overgrown", "moonstone", "ember"];
export const VARIATIONS = 5; // One base sheet and four deterministic alternates.

// The DTEF 47-rule order expected by dungeon-map-art.ts (slot 17 is unused).
const RULES = [
  28, 124, 112, 20, 68, 80, 31, 255, 241, 17, 0, 65,
  7, 199, 193, 5, 16, null, 245, 95, 84, 4, 85, 64,
  125, 215, 69, 21, 1, 81, 247, 223, 23, 209, 116, 92,
  253, 127, 29, 113, 197, 71, 93, 117, 87, 213, 119, 221,
];

const PALETTES = {
  overgrown: {
    earth: "#44583e", earthAlt: "#506345", speck: "#61744c",
    shade: "#304333", glint: "#81935a", stone: "#54665b",
    stoneAlt: "#62776a", rim: "#9aa781", rockShadow: "#2b3c37",
    vivid: "#86ac5b", bright: "#c5d88b", water: "#3a827b",
  },
  moonstone: {
    earth: "#31495c", earthAlt: "#3c5668", speck: "#597385",
    shade: "#21364c", glint: "#81a6b6", stone: "#53667d",
    stoneAlt: "#617c97", rim: "#a6b9c7", rockShadow: "#243748",
    vivid: "#64bbca", bright: "#b8f1e7", water: "#35699c",
  },
  ember: {
    earth: "#594039", earthAlt: "#63483b", speck: "#866051",
    shade: "#3a292b", glint: "#b6815e", stone: "#6d5149",
    stoneAlt: "#7e5c52", rim: "#c59a76", rockShadow: "#34272d",
    vivid: "#df7540", bright: "#ffd17d", water: "#a84d32",
  },
};

function hex(value) {
  return [1, 3, 5].map(index => Number.parseInt(value.slice(index, index + 2), 16));
}

function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function paintTile(bytes, left, top, index, role, biome, variation) {
  const p = PALETTES[biome];
  const mask = RULES[index];
  if (mask === null) return;
  const tint = Object.fromEntries(Object.entries(p).map(([name, color]) => [name, hex(color)]));
  const seed = (index + 1) * 30103 + (role + 1) * 997 +
    (BIOMES.indexOf(biome) + 1) * 6197 + (variation + 1) * 12289;
  const rand = random(seed);
  const rect = (x, y, width, height, color) => {
    const rgb = tint[color];
    for (let yy = Math.max(0, y); yy < Math.min(TILE, y + height); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(TILE, x + width); xx++) {
        const offset = ((top + yy) * WIDTH + left + xx) * 4;
        bytes[offset] = rgb[0]; bytes[offset + 1] = rgb[1];
        bytes[offset + 2] = rgb[2]; bytes[offset + 3] = 255;
      }
    }
  };

  if (role === 2) { // Native floor: scattered pixels, never a repeated 24px border.
    rect(0, 0, TILE, TILE, index % 2 ? "earthAlt" : "earth");
    for (let i = 0; i < 13; i++) {
      rect(1 + Math.floor(rand() * 20), 1 + Math.floor(rand() * 20),
        1 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 2),
        i % 3 === 0 ? "glint" : i % 2 ? "shade" : "speck");
    }
    // Frayed edge contact follows exactly the four disclosed DTEF neighbors.
    // Thin, broken silhouettes read as rock instead of artificial dark frames.
    if (!(mask & 1)) {
      rect(0, 0, 24, 1, "shade");
      rect(2, 1, 4, 1, "shade"); rect(14, 1, 5, 1, "shade");
    }
    if (!(mask & 4)) {
      rect(23, 0, 1, 24, "shade");
      rect(22, 4, 1, 4, "shade"); rect(22, 15, 1, 5, "shade");
    }
    if (!(mask & 16)) {
      rect(0, 23, 24, 1, "shade");
      rect(4, 22, 6, 1, "shade"); rect(16, 22, 4, 1, "shade");
    }
    if (!(mask & 64)) {
      rect(0, 0, 1, 24, "shade");
      rect(1, 5, 1, 4, "shade"); rect(1, 14, 1, 5, "shade");
    }
    if (rand() > 0.15) {
      const x = 4 + Math.floor(rand() * 11), y = 5 + Math.floor(rand() * 11);
      if (biome === "overgrown") {
        // Two leaf silhouettes around a dark root create a small fern crown.
        rect(x + 2, y + 1, 2, 7, "shade");
        rect(x + 3, y + 2, 1, 6, "vivid");
        rect(x, y + 3, 4, 2, "glint");
        rect(x + 3, y, 4, 2, "bright");
        rect(x + 3, y + 6, 5, 2, "vivid");
      } else if (biome === "moonstone") {
        // A three-prong crystal reads at one-to-one pixel scale.
        rect(x, y + 6, 9, 2, "shade");
        rect(x + 3, y, 3, 8, "vivid");
        rect(x + 4, y + 1, 1, 4, "bright");
        rect(x, y + 3, 2, 5, "speck");
        rect(x + 7, y + 4, 2, 4, "glint");
      } else {
        rect(x, y + 3, 9, 3, "shade");
        rect(x + 2, y + 3, 4, 1, "vivid");
        rect(x + 5, y + 5, 2, 1, "bright");
        rect(x + 7, y + 2, 1, 3, "vivid");
      }
    }
  } else if (role === 0) { // Raised stone, with a front face where no wall joins below.
    rect(0, 0, TILE, TILE, "rockShadow");
    rect(1, 1, 22, 17, index % 2 ? "stoneAlt" : "stone");
    rect(2, 2, 19, 2, "rim");
    rect(0, 18, 24, 6, "shade");
    for (let i = 0; i < 7; i++) {
      rect(3 + Math.floor(rand() * 16), 5 + Math.floor(rand() * 11),
        2 + Math.floor(rand() * 4), 1, i % 2 ? "rockShadow" : "speck");
    }
    // Broken stone seams add relief without separating connected wall tiles.
    const seam = 6 + Math.floor(rand() * 11);
    rect(seam, 7, 1, 7, "rockShadow");
    rect(seam + 1, 12, 4, 1, "rockShadow");
    rect(seam + 1, 8, 2, 1, "glint");
    if (!(mask & 1)) rect(0, 0, 24, 2, "rim");
    if (!(mask & 64)) rect(0, 2, 2, 16, "rockShadow");
    if (!(mask & 4)) rect(22, 2, 2, 16, "rockShadow");
    if (!(mask & 16)) {
      rect(1, 17, 22, 4, "stone");
      rect(2, 17, 20, 1, "rim");
      rect(1, 21, 22, 3, "rockShadow");
      if (rand() > 0.3) {
        rect(8, 19, 3, 4, "vivid");
        rect(9, 18, 2, 2, "bright");
      }
    }
  } else { // Third DTEF zone: unused today, ready for future liquid terrain.
    rect(0, 0, TILE, TILE, "water");
    for (let i = 0; i < 6; i++) {
      const x = 1 + Math.floor(rand() * 17), y = 1 + Math.floor(rand() * 20);
      rect(x, y, 3 + Math.floor(rand() * 4), 1, i % 2 ? "bright" : "vivid");
    }
  }
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = Array.from({ length: 256 }, (_, start) => {
  let crc = start;
  for (let i = 0; i < 8; i++) crc = crc & 1 ? (0xedb88320 ^ (crc >>> 1)) : crc >>> 1;
  return crc >>> 0;
});

function pngChunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const checksum = Buffer.concat([name, data]);
  let crc = 0xffffffff;
  for (const byte of checksum) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length, 0);
  name.copy(result, 4);
  data.copy(result, 8);
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4);
  return result;
}

export function createGbaAtlas(biome, variation = 0) {
  if (!BIOMES.includes(biome) || !Number.isSafeInteger(variation) ||
      variation < 0 || variation >= VARIATIONS) {
    throw new Error("Unknown biome or terrain variation");
  }
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 4);
  for (let role = 0; role < 3; role++) for (let index = 0; index < 48; index++) {
    paintTile(pixels, (role * 6 + index % 6) * TILE,
      Math.floor(index / 6) * TILE, index, role, biome, variation);
  }
  const scanlines = Buffer.alloc(HEIGHT * (1 + WIDTH * 4));
  for (let y = 0; y < HEIGHT; y++) {
    const rowStart = y * (1 + WIDTH * 4);
    scanlines[rowStart] = 0; // PNG filter: none, preserves exact RGBA pixels.
    pixels.copy(scanlines, rowStart + 1, y * WIDTH * 4, (y + 1) * WIDTH * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header[8] = 8; header[9] = 6; // RGBA, 8 bits per channel.
  return Buffer.concat([
    PNG_SIGNATURE, pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function generateGbaAtlases(outputRoot, { check = false, replace = false } = {}) {
  const results = [];
  for (const biome of BIOMES) for (let variation = 0; variation < VARIATIONS; variation++) {
    const path = join(outputRoot, biome, `tileset_${variation}.png`);
    const expected = createGbaAtlas(biome, variation);
    const present = existsSync(path);
    if (present && readFileSync(path).equals(expected)) {
      results.push({ path, status: "verified" });
      continue;
    }
    if (check) throw new Error(`Missing or modified atlas: ${path}`);
    if (present && !replace) throw new Error(`Custom atlas not overwritten: ${path}; pass --replace to regenerate`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, expected);
    results.push({ path, status: present ? "replaced" : "created" });
  }
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => !["--check", "--replace"].includes(arg)) ||
      (args.includes("--check") && args.includes("--replace"))) {
    console.error("Usage: node tools/mystery-dungeon/generate-original-gba-atlas.mjs [--check|--replace]");
    process.exitCode = 2;
  } else {
    try {
      const output = resolve(dirname(fileURLToPath(import.meta.url)),
        "../../client/public/dungeon/gba/atlas");
      const files = generateGbaAtlases(output, {
        check: args.includes("--check"), replace: args.includes("--replace"),
      });
      console.log(`GBA terrain sheets: ${files.length} ${args.includes("--check") ? "verified" : "ready"}.`);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    }
  }
}
