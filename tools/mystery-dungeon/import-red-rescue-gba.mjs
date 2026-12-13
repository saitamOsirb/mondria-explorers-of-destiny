#!/usr/bin/env node
/**
 * Convert the player's own Red Rescue Team GBA cartridge dump into local-only
 * dungeon atlases. NO ROM bytes or generated textures are committed to Git.
 *
 *   node tools/mystery-dungeon/import-red-rescue-gba.mjs --rom "Red Rescue Team.zip"
 *   node tools/mystery-dungeon/import-red-rescue-gba.mjs --rom game.gba --replace
 *
 * File archive, AT4P and 3x3 metatile layout are documented by pret/pmd-red:
 * src/file_system.c, src/decompress_at.c, src/dungeon_map_access.c.
 * Stage/floor tileset IDs come from the dungeon main_data.inc tables (offset 2).
 */
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, inflateRawSync } from "node:zlib";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUTPUT = resolve(HERE, "../../client/public/dungeon/gba/local-tilesets");
const PNG_MAGIC = Buffer.from("89504e470d0a1a0a", "hex");
const TILE = 24, COLS = 18, ROWS = 8;
const SIZE = TILE * COLS * TILE * ROWS * 4;

// Official Red Rescue Team story-stage order; each pair is [tileset ID, floors].
// Some boss floors have their own terrain, hence per-floor selection in manifest.
export const STAGE_RUNS = Object.freeze({
  "tiny-woods": [[14, 3]],
  "thunderwave-cave": [[50, 5]],
  "mt-steel": [[39, 5], [40, 3], [64, 1]],
  "sinister-woods": [[41, 12], [65, 1]],
  "silent-chasm": [[2, 9]],
  "mt-thunder": [[42, 10]],
  "mt-thunder-peak": [[43, 2], [66, 1]],
  "great-canyon": [[44, 12]],
  "lapis-cave": [[45, 14]],
  "mt-blaze": [[46, 12]],
  "mt-blaze-peak": [[46, 2], [67, 1]],
  "frosty-forest": [[36, 9]],
  "frosty-grotto": [[36, 4], [68, 1]],
  "mt-freeze": [[47, 15]],
  "mt-freeze-peak": [[47, 4], [69, 1]],
  "magma-cavern": [[46, 7], [59, 10], [48, 6]],
  "magma-cavern-pit": [[48, 2], [70, 1]],
  "sky-tower": [[35, 25]],
  "sky-tower-summit": [[35, 8], [71, 1]],
});

// DTEF rule order used by client/mondria-explorers-of-destiny/src/expedition/dungeon-map-art.ts.
export const DTEF_MASKS = [
  28, 124, 112, 20, 68, 80, 31, 255, 241, 17, 0, 65,
  7, 199, 193, 5, 16, null, 245, 95, 84, 4, 85, 64,
  125, 215, 69, 21, 1, 81, 247, 223, 23, 209, 116, 92,
  253, 127, 29, 113, 197, 71, 93, 117, 87, 213, 119, 221,
];

function assertRange(ok, message) { if (!ok) throw new Error(message); }

/** Read an unencrypted standard ZIP holding a single 32 MiB .gba ROM. */
export function readRomFromZip(zip) {
  const eocd = zip.lastIndexOf(Buffer.from("504b0506", "hex"));
  assertRange(eocd >= 0 && eocd + 22 <= zip.length, "ZIP central directory missing");
  const records = zip.readUInt16LE(eocd + 10);
  let cursor = zip.readUInt32LE(eocd + 16);
  for (let i = 0; i < records; i++) {
    assertRange(zip.toString("hex", cursor, cursor + 4) === "504b0102", "Invalid ZIP directory");
    const method = zip.readUInt16LE(cursor + 10);
    const flags = zip.readUInt16LE(cursor + 8);
    const compressed = zip.readUInt32LE(cursor + 20);
    const original = zip.readUInt32LE(cursor + 24);
    const len = zip.readUInt16LE(cursor + 28);
    const extras = zip.readUInt16LE(cursor + 30);
    const comments = zip.readUInt16LE(cursor + 32);
    const filename = zip.toString("utf8", cursor + 46, cursor + 46 + len);
    if (/\.gba$/i.test(filename) && !filename.includes("/") && !filename.includes("\\")) {
      assertRange((flags & 1) === 0 && (method === 0 || method === 8), "Encrypted/unsupported ZIP");
      assertRange(original === 33554432 && compressed <= 33554432, "Unexpected ROM size in ZIP");
      const local = zip.readUInt32LE(cursor + 42);
      assertRange(zip.toString("hex", local, local + 4) === "504b0304", "Invalid local ZIP entry");
      const dataStart = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      assertRange(dataStart + compressed <= zip.length, "Truncated ROM ZIP entry");
      const bytes = zip.subarray(dataStart, dataStart + compressed);
      const rom = method === 8 ? inflateRawSync(bytes, { maxOutputLength: 33554432 }) : bytes;
      assertRange(rom.length === original, "Incorrect uncompressed ROM length");
      return rom;
    }
    cursor += 46 + len + extras + comments;
  }
  throw new Error("ZIP does not contain a .gba cartridge image");
}

export function checkRom(rom) {
  assertRange(rom.length === 33554432, "Expected a 32 MiB Red Rescue Team GBA ROM");
  const code = rom.toString("ascii", 0xac, 0xb0);
  assertRange(code === "B24P" || code === "B24E", `Unsupported game code ${JSON.stringify(code)} (expected B24P or B24E)`);
  assertRange(rom.indexOf("b00fon", 0, "ascii") !== -1, "No dungeon texture archive found");
  return code;
}

/** Find real GBA ROM pointers in the sorted, embedded pksdir0 file table. */
export function findDungeonArchive(rom) {
  const at = rom.indexOf("b00fon", 0, "ascii");
  assertRange(at > 0, "Dungeon file archive not found");
  const anchor = Buffer.alloc(4); anchor.writeUInt32LE(0x08000000 + at);
  const tableEntry = rom.indexOf(anchor);
  assertRange(tableEntry > 0 && (tableEntry & 3) === 0, "Dungeon file pointers not found");
  const entries = new Map();
  for (let offset = Math.max(0, tableEntry - 8192); offset < Math.min(rom.length - 8, tableEntry + 8192); offset += 8) {
    const nameAt = rom.readUInt32LE(offset) - 0x08000000;
    const dataAt = rom.readUInt32LE(offset + 4) - 0x08000000;
    if (nameAt < 0 || dataAt < 0 || nameAt + 9 > rom.length || dataAt >= rom.length) continue;
    const end = rom.indexOf(0, nameAt);
    if (end < nameAt || end > nameAt + 12) continue;
    const name = rom.toString("ascii", nameAt, end);
    if (/^b\d{2}(?:fon|pal|cel|cex|emap0)$/.test(name)) entries.set(name, dataAt);
  }
  assertRange(entries.size >= 100, `Partial dungeon archive (${entries.size} files)`);
  return entries;
}

/** PMD's AT3P/AT4P decompressor; compressedLength includes its header. */
export function decompressAt(data, start, expectedLength = undefined) {
  const magic = data.toString("ascii", start, start + 4);
  assertRange(magic === "AT4P" || magic === "AT3P", `Bad AT magic at ${start.toString(16)}`);
  const compressedLength = data.readUInt16LE(start + 5);
  const size = magic === "AT4P" ? data.readUInt16LE(start + 16) : expectedLength;
  assertRange(Number.isInteger(size) && size > 0 && size <= 0x20000, "AT output size invalid");
  if (expectedLength !== undefined) assertRange(size === expectedLength, "Unexpected AT data length");
  const end = start + compressedLength;
  assertRange(end <= data.length, "Truncated AT file");
  const output = Buffer.alloc(size);
  if (data[start + 4] === 0x4e) {
    assertRange(compressedLength - 7 === size, "Invalid uncompressed AT file");
    data.copy(output, 0, start + 7, end);
    return output;
  }
  const flags = Array.from({ length: 9 }, (_, i) => data[start + 7 + i] + 3);
  let pos = start + (magic === "AT4P" ? 18 : 16);
  let written = 0, bit = 8, bits = 0;
  const push = value => { assertRange(written < size, "AT output overflow"); output[written++] = value & 255; };
  while (pos < end) {
    if (bit === 8) { bits = data[pos++]; bit = 0; }
    if (bits & 0x80) push(data[pos++]);
    else {
      let command = (data[pos] >> 4) + 3;
      const flagIndex = flags.indexOf(command);
      if (flagIndex !== -1) command = 0x1f - flagIndex;
      if (command >= 0x17 && command <= 0x1f) {
        const color = data[pos++] & 15;
        const c = shift => (color + shift) & 15;
        switch (command) {
          case 0x1f: push(c(0) * 17); push(c(0) * 17); break;
          case 0x1e: push(c(0) * 16 | c(1)); push(c(1) * 17); break;
          case 0x1d: push(c(0) * 16 | c(-1)); push(c(0) * 17); break;
          case 0x1c: push(c(0) * 17); push(c(-1) * 16 | c(0)); break;
          case 0x1b: push(c(0) * 17); push(c(0) * 16 | c(-1)); break;
          case 0x1a: push(c(0) * 16 | c(-1)); push(c(-1) * 17); break;
          case 0x19: push(c(0) * 16 | c(1)); push(c(0) * 17); break;
          case 0x18: push(c(0) * 17); push(c(1) * 16 | c(0)); break;
          case 0x17: push(c(0) * 17); push(c(0) * 16 | c(1)); break;
        }
      } else {
        const back = ((data[pos] & 15) << 8) | data[pos + 1];
        pos += 2;
        const source = written + back - 0x1000;
        assertRange(source >= 0, "AT backreference before beginning");
        for (let i = 0; i < command; i++) push(output[source + i]);
      }
    }
    bit++; bits <<= 1;
  }
  assertRange(written === size, `AT output was ${written} bytes, expected ${size}`);
  return output;
}

function fileDataStart(rom, at) {
  if (!["SIR0", "SIRO"].includes(rom.toString("ascii", at, at + 4))) return at;
  const ptr = rom.readUInt32LE(at + 4) - 0x08000000;
  assertRange(ptr >= 0 && ptr < rom.length, "Invalid SIR0 payload pointer");
  return ptr;
}

// DTEF order N NE E SE S SW W NW -> PMD order S SE E NE N NW W SW.
export function gbaNeighborMask(dtefMask) {
  const bits = [16, 8, 4, 2, 1, 128, 64, 32];
  return bits.reduce((out, dtefBit, i) => out | ((dtefMask & dtefBit) ? (1 << i) : 0), 0);
}

const NEIGHBORS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
function hamming8(n) { let count = 0; for (let i = 0; i < 8; i++) count += (n >> i) & 1; return count; }

/** Fixed boss arenas have a 24x24 map, not a procedural cex autotile table. */
export function fixedRoomSelection(emap) {
  const edgeCounts = new Map();
  for (let i = 0; i < 24; i++) for (const index of [i, 23 * 24 + i, 24 * i, 24 * i + 23]) {
    edgeCounts.set(emap[index], (edgeCounts.get(emap[index]) ?? 0) + 1);
  }
  const background = [...edgeCounts].sort((a, b) => b[1] - a[1])[0][0];
  const positions = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const id = emap[y * 24 + x];
    const outside = id === background;
    let mask = 0;
    for (let i = 0; i < 8; i++) {
      const [dx, dy] = NEIGHBORS[i];
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < 24 && ny < 24 && (emap[ny * 24 + nx] === background) === outside) mask |= 1 << i;
    }
    positions.push({ id, outside, mask, x, y });
  }
  return (group, mask, variant) => {
    const candidates = positions.filter(pos => pos.outside === (group === 0));
    const usable = candidates.length ? candidates : positions;
    const ranked = usable.map(pos => ({ ...pos, score: hamming8(pos.mask ^ mask) * 10 +
      (group === 2 ? Math.abs(pos.x - 12) + Math.abs(pos.y - 12) : 0) * 0.04 }));
    ranked.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x);
    return ranked[Math.min(variant, ranked.length - 1)].id;
  };
}

export function renderTileset(rom, archive, id, variant) {
  const prefix = `b${String(id).padStart(2, "0")}`;
  const get = suffix => {
    const at = archive.get(prefix + suffix);
    assertRange(at !== undefined, `Missing ${prefix + suffix} in cartridge archive`);
    return fileDataStart(rom, at);
  };
  const fon = decompressAt(rom, get("fon"));
  const cel = decompressAt(rom, get("cel"), 0x1194);
  const cex = id < 64 ? decompressAt(rom, get("cex"), 0x930) : null;
  const fixed = id >= 64 ? fixedRoomSelection(decompressAt(rom, get("emap0"), 0x240)) : null;
  const palAt = get("pal");
  const rgba = Buffer.alloc(SIZE);
  const colors = Array.from({ length: 256 }, (_, i) => [rom[palAt + i * 4], rom[palAt + i * 4 + 1], rom[palAt + i * 4 + 2]]);
  assertRange(fon.length % 32 === 0, `${prefix} graphics are not 4bpp tiles`);

  function drawMeta(metatile, px, py) {
    assertRange(metatile >= 0 && metatile < cel.length / 18, `Bad ${prefix} metatile ${metatile}`);
    for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 3; tx++) {
      const entry = cel.readUInt16LE(metatile * 18 + (ty * 3 + tx) * 2);
      const tileIndex = entry & 0x3ff;
      const palBank = (entry >> 12) & 15;
      const flipX = (entry & 0x400) !== 0;
      const flipY = (entry & 0x800) !== 0;
      assertRange(tileIndex * 32 + 32 <= fon.length, `${prefix} tile index outside graphics`);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const srcX = flipX ? 7 - x : x, srcY = flipY ? 7 - y : y;
        const data = fon[tileIndex * 32 + srcY * 4 + (srcX >> 1)];
        const colorIndex = palBank * 16 + ((srcX & 1) ? data >> 4 : data & 15);
        const color = colors[colorIndex];
        assertRange(color !== undefined, `${prefix} palette bank outside colors`);
        const target = ((py + ty * 8 + y) * TILE * COLS + px + tx * 8 + x) * 4;
        rgba[target] = color[0]; rgba[target + 1] = color[1]; rgba[target + 2] = color[2]; rgba[target + 3] = 255;
      }
    }
  }

  for (let rule = 0; rule < DTEF_MASKS.length; rule++) {
    const mask = DTEF_MASKS[rule];
    if (mask === null) continue;
    const adjacency = gbaNeighborMask(mask);
    for (let group = 0; group < 3; group++) {
      // cex maps [256 wall, 256 secondary, 256 walkable] × 3 variants to a 3x3 cel.
      const kind = group === 0 ? 0 : group === 1 ? 1 : 2;
      const index = (kind * 256 + adjacency) * 3 + (variant % 3);
      const metatile = cex === null ? fixed(group, adjacency, variant) : cex[index];
      drawMeta(metatile, (group * 6 + rule % 6) * TILE, Math.floor(rule / 6) * TILE);
    }
  }
  return rgba;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let bit = 0; bit < 8; bit++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
  return c >>> 0;
});
function pngChunk(type, payload) {
  const chunk = Buffer.alloc(12 + payload.length);
  chunk.writeUInt32BE(payload.length, 0);
  chunk.write(type, 4, 4, "ascii");
  payload.copy(chunk, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + payload.length; i++) crc = CRC_TABLE[(crc ^ chunk[i]) & 255] ^ (crc >>> 8);
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, chunk.length - 4);
  return chunk;
}
export function encodePng(rgba) {
  assertRange(rgba.length === SIZE, "Unexpected canvas RGBA size");
  const width = COLS * TILE, height = ROWS * TILE;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4);
  header[8] = 8; header[9] = 6;
  const stride = width * 4, raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([PNG_MAGIC, pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(raw, { level: 9 })), pngChunk("IEND", Buffer.alloc(0))]);
}

export async function importRom(rom, out, { replace = false } = {}) {
  const code = checkRom(rom);
  const archive = findDungeonArchive(rom);
  const ids = [...new Set(Object.values(STAGE_RUNS).flatMap(runs => runs.map(([id]) => id)))].sort((a, b) => a - b);
  // Fail before writing anything if an expected archive resource is missing.
  for (const id of ids) for (const suffix of (id < 64 ? ["fon", "pal", "cel", "cex"] : ["fon", "pal", "cel", "emap0"])) {
    assertRange(archive.has(`b${String(id).padStart(2, "0")}${suffix}`), `ROM is missing tileset ${id} ${suffix}`);
  }
  try { await stat(join(out, "manifest.json")); if (!replace) throw new Error("Imported atlases already exist; pass --replace to update them"); }
  catch (err) { if (err.code !== "ENOENT") throw err; }
  for (const id of ids) {
    const dest = join(out, String(id));
    await mkdir(dest, { recursive: true });
    for (let variant = 0; variant < 3; variant++) {
      const png = encodePng(renderTileset(rom, archive, id, variant));
      await writeFile(join(dest, `tileset_${variant}.png`), png);
    }
    process.stdout.write(`Tileset GBA ${id}: 3 hojas originales convertidas\n`);
  }
  await writeFile(join(out, "manifest.json"), JSON.stringify({ format: "red-rescue-gba-v1", gameCode: code, stages: STAGE_RUNS }, null, 2) + "\n");
  return { code, ids, stages: Object.keys(STAGE_RUNS).length, floorCount: Object.values(STAGE_RUNS).reduce((n, runs) => n + runs.reduce((m, [, count]) => m + count, 0), 0) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let romPath, output = DEFAULT_OUTPUT, replace = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--rom") romPath = args[++i];
    else if (args[i] === "--output") output = resolve(args[++i]);
    else if (args[i] === "--replace") replace = true;
    else throw new Error(`Unknown argument: ${args[i]}`);
  }
  if (!romPath) throw new Error("Usage: node tools/mystery-dungeon/import-red-rescue-gba.mjs --rom your-copy.zip [--replace]");
  const raw = await readFile(resolve(romPath));
  const rom = raw.subarray(0, 2).toString("ascii") === "PK" ? readRomFromZip(raw) : raw;
  const result = await importRom(rom, output, { replace });
  console.log(`Listo: ${result.ids.length} tilesets GBA, ${result.stages} escenarios, ${result.floorCount} pisos. Solo archivos locales: ${output}`);
}
