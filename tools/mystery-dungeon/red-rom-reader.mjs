import { createHash } from "node:crypto";

// Original research reference: PMDe B24_offsets.ini (SunakazeKun/PMDe).
// File offsets identify the *European* edition only. They are NOT GBA pointers.
const EUROPEAN_OFFSETS = Object.freeze({
  dungeonDataSiro: 0x007343a4,
  pokemonDataSiro: 0x005fac6c,
  itemDataSiro: 0x005b0940,
  dungeonMain: 0x00271d98,
  dungeonFloorsPointer: 0x000961a4,
  dungeonMap: 0x001add6c,
  starters: 0x001b683a,
  partners: 0x001b68b0,
  exclusivePokemon: 0x00272d74,
  friendAreas: 0x00272af8,
  moves: 0x0060aa84,
  money: 0x00272458,
});

export const RED_ROM_EU = Object.freeze({
  gameId: "B24P01",
  title: "POKE DUNGEON",
  md5: "9837da1fdfe900c52f2109d9718d4e85",
  size: 32 * 1024 * 1024,
  languages: ["en", "fr", "de", "es", "it"],
  offsets: EUROPEAN_OFFSETS,
});

/** Verified B24P01 file locations: these bytes were independently matched
 * against T00P01 resources from the research decompilation. This map is
 * Pokémon Square (script BGM_SWITCH(MUS_POKEMON_SQUARE)).
 * ROM offsets only; NO graphic/palette/script bytes are stored in this code. */
export const EU_POKEMON_SQUARE = Object.freeze({
  id: "T00P01",
  name: "Pokémon Square",
  bpl: { offset: 31103672, length: 304 },
  bpc: { offset: 31103976, length: 11092 },
  bma: { offset: 31115068, length: 2676 },
});

function hash(data, algorithm) {
  return createHash(algorithm).update(data).digest("hex");
}

function ascii(data, from, count) {
  return data.toString("ascii", from, from + count).replace(/\0+$/, "");
}

export function readGbaHeader(data) {
  if (!Buffer.isBuffer(data) || data.length < 0xc0)
    throw new Error("Not a GBA ROM: header is missing");
  return {
    title: ascii(data, 0xa0, 12),
    gameCode: ascii(data, 0xac, 4),
    makerCode: ascii(data, 0xb0, 2),
    fixedValue: data[0xb2],
    version: data[0xbc],
  };
}

/** Fail closed: US offsets are incompatible with this user's EU cartridge. */
export function verifyEuropeanRedRom(data) {
  const header = readGbaHeader(data);
  const gameId = header.gameCode + header.makerCode;
  if (data.length !== RED_ROM_EU.size || gameId !== RED_ROM_EU.gameId ||
      header.title !== RED_ROM_EU.title || header.fixedValue !== 0x96)
    throw new Error("Unsupported cartridge: expected the European B24P01 Red Rescue Team ROM");
  const md5 = hash(data, "md5");
  if (md5 !== RED_ROM_EU.md5)
    throw new Error("Unsupported ROM revision or modified dump (MD5 differs from B24P01)");
  return { ...header, gameId, size: data.length, md5, sha1: hash(data, "sha1"),
    languages: RED_ROM_EU.languages };
}

export function gbaPointerOffset(value, length) {
  if (!Number.isInteger(value) || value < 0x08000000 || value >= 0x08000000 + length)
    return null;
  return value - 0x08000000;
}

/** SIR0/"SIRO" directory used by the monster, dungeon and item containers. */
export function inspectSiro(data, offset) {
  if (offset + 16 > data.length || ascii(data, offset, 4) !== "SIRO")
    return null;
  const first = data.readUInt32LE(offset + 4);
  const second = data.readUInt32LE(offset + 8);
  return {
    offset,
    firstDataOffset: gbaPointerOffset(first, data.length),
    secondDataOffset: second ? gbaPointerOffset(second, data.length) : null,
  };
}

export function readEuropeanSquareSections(data) {
  verifyEuropeanRedRom(data);
  const sections = Object.fromEntries(["bpl", "bpc", "bma"].map(name => {
    const { offset, length } = EU_POKEMON_SQUARE[name];
    return [name, data.subarray(offset, offset + length)];
  }));
  if (sections.bpl.readUInt16LE(0) !== 5 ||
      sections.bpc.readUInt16LE(0) !== 3 ||
      sections.bpc.readUInt16LE(2) !== 3 ||
      sections.bma[2] !== 3 || sections.bma[3] !== 3)
    throw new Error("Pokémon Square resource signatures differ from expected B24P01 data");
  return sections;
}

/**
 * Decode the authentic 3x3-chunk background mapping of Pokémon Square.
 * Uses the game's row-delta, 12-bit pair NRL packing; does not render tiles.
 * This is *not* a collision mask: those bytes are another BMA data section.
 */
export function decodeGroundChunkMap(bma) {
  if (!Buffer.isBuffer(bma) || bma.length < 12) throw new Error("BMA header missing");
  const [widthTiles, heightTiles, tileW, tileH, widthChunks, heightChunks] = bma;
  const numLayers = bma.readUInt16LE(6);
  if (tileW !== 3 || tileH !== 3 || numLayers !== 1 ||
      !widthChunks || !heightChunks || widthChunks > 64 || heightChunks > 64 ||
      widthTiles !== widthChunks * 3 || heightTiles !== heightChunks * 3)
    throw new Error("Unsupported BMA dimensions");
  const rows = [];
  let offset = 12;
  for (let y = 0; y < heightChunks; y++) {
    const row = [];
    const old = y ? rows[y - 1] : null;
    while (row.length < widthChunks) {
      if (offset >= bma.length) throw new Error("Truncated BMA chunk stream");
      const command = bma[offset++];
      const repeats = command >= 0xc0 ? command - 0xbf :
        command >= 0x80 ? command - 0x7f : command + 1;
      for (let i = 0; i < repeats; i++) {
        let a = 0, b = 0;
        if (command >= 0x80) {
          if (offset + 3 > bma.length) throw new Error("Truncated BMA packed pair");
          const pair = bma[offset] | bma[offset + 1] << 8 | bma[offset + 2] << 16;
          a = pair & 0xfff;
          b = (pair >>> 12) & 0xfff;
          if (command >= 0xc0) offset += 3;
        }
        const index = row.length;
        row.push((old?.[index] ?? 0) ^ a, (old?.[index + 1] ?? 0) ^ b);
        if (row.length > widthChunks) throw new Error("BMA row overflow");
      }
      if (command >= 0x80 && command < 0xc0) offset += 3;
    }
    rows.push(row);
  }
  return {
    widthTiles, heightTiles, widthChunks, heightChunks,
    chunkIndices: rows, bytesConsumed: offset,
    collisionSectionsStillEncoded: bma.readUInt16LE(10),
  };
}

/**
 * Decode the original, tile-resolution collision layer after the BMA chunk grid.
 * Each row is run-length encoded as zero/one runs and XORed with the previous
 * row. A 1 means that the game marks the tile solid. The B24P01 Square has
 * exactly one collision layer and no separate data layer; fail closed for
 * layouts that require additional decoding instead of guessing their offsets.
 */
export function decodeGroundCollision(bma, chunkMap = decodeGroundChunkMap(bma)) {
  if (!Buffer.isBuffer(bma) || bma.length < 12)
    throw new Error("BMA collision header missing");
  const dataLayers = bma.readUInt16LE(8);
  const collisionLayers = bma.readUInt16LE(10);
  if (dataLayers !== 0 || collisionLayers !== 1)
    throw new Error("Unsupported BMA collision layers");
  const { widthTiles, heightTiles } = chunkMap;
  let cursor = chunkMap.bytesConsumed;
  const rows = [];
  let blockedCount = 0;
  for (let y = 0; y < heightTiles; y++) {
    const row = [];
    const previous = rows[y - 1];
    while (row.length < widthTiles) {
      if (cursor >= bma.length) throw new Error("Truncated BMA collision stream");
      const command = bma[cursor++];
      const count = command < 0x80 ? command + 1 : command - 0x7f;
      if (row.length + count > widthTiles)
        throw new Error("BMA collision row overflow");
      const toggled = command >= 0x80 ? 1 : 0;
      for (let n = 0; n < count; n++) {
        const index = row.length;
        const solid = toggled ^ (previous?.[index] ?? 0);
        row.push(solid);
        blockedCount += solid;
      }
    }
    rows.push(row);
  }
  if (cursor !== bma.length)
    throw new Error("Unrecognized bytes after BMA collision layer");
  return { widthTiles, heightTiles, rows, blockedCount,
    walkableCount: widthTiles * heightTiles - blockedCount,
    bytesConsumed: cursor };
}

/** Non-decoding inventory. Text control markers are kept as bytes, not treated as dialogue logic. */
export function scanPrintableRuns(data, minimum = 16) {
  if (!Buffer.isBuffer(data) || !Number.isInteger(minimum) || minimum < 4 || minimum > 4096)
    throw new Error("Invalid text scan arguments");
  const found = [];
  let start = -1;
  for (let i = 0; i <= data.length; i++) {
    const printable = i < data.length && data[i] >= 32 && data[i] <= 126;
    if (printable && start < 0) start = i;
    if (!printable && start >= 0) {
      if (i - start >= minimum) found.push({ offset: start, byteLength: i - start });
      start = -1;
    }
  }
  return found;
}

/** Metadata only: no copyrighted ROM bytes, screenshots, scripts or audio in this JSON. */
export function inspectEuropeanRedRom(data) {
  const cartridge = verifyEuropeanRedRom(data);
  const anchors = Object.fromEntries(
    Object.entries(EUROPEAN_OFFSETS).map(([name, offset]) =>
      [name, { offset, inRange: offset >= 0 && offset < data.length,
        ...(name.endsWith("Siro") ? { container: inspectSiro(data, offset) } : {}) }]),
  );
  if (!["dungeonDataSiro", "pokemonDataSiro", "itemDataSiro"]
    .every(name => anchors[name].container?.firstDataOffset !== null))
    throw new Error("Known EU container signatures were not found");
  const runs = scanPrintableRuns(data);
  return {
    schemaVersion: 1,
    kind: "private-gba-rom-audit",
    cartridge,
    anchorVersion: "PMDe-B24P01",
    anchors,
    officialSquare: (() => {
      const sections = readEuropeanSquareSections(data);
      const map = decodeGroundChunkMap(sections.bma);
      const collision = decodeGroundCollision(sections.bma, map);
      return {
        id: EU_POKEMON_SQUARE.id,
        mapSizeTiles: [map.widthTiles, map.heightTiles],
        chunks: [map.widthChunks, map.heightChunks],
        chunkMapDecoded: true,
        collisionDecoded: true,
        blockedTiles: collision.blockedCount,
        walkableTiles: collision.walkableCount,
        tileGraphicsDecoded: false,
        resourceOffsets: EU_POKEMON_SQUARE,
      };
    })(),
    textIndex: {
      scanner: "printable-ascii-runs; not localized or script-parsed",
      minimumBytes: 16,
      count: runs.length,
      totalBytes: runs.reduce((sum, run) => sum + run.byteLength, 0),
      entryOffsets: runs.map(run => run.offset),
    },
    extractionStatus: {
      romIdentified: "verified",
      textRuns: "indexed-not-decoded",
      openingStory: "not-decoded",
      overworldMaps: "pokemon-square-chunk-grid-and-collision",
      indoorMapsAndAnimations: "not-decoded",
      pokemonSprites: "not-decoded",
      audioAndMusic: "not-decoded",
    },
  };
}
