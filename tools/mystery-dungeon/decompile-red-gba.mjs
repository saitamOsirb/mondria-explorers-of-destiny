#!/usr/bin/env node
/**
 * Private, read-only Red Rescue Team GBA asset inspector/extractor.
 * This is not a GBA source-code decompiler or a ROM emulator. It uses the
 * validated Mondria AT3P/AT4P dungeon decoders and original ROM index.
 * NEVER publish extracted bytes, screenshots, or proprietary ROM assets.
 */
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  STAGE_RUNS, checkRom, decompressAt, findDungeonArchive, importRom,
  readRomFromZip,
} from "./import-red-rescue-gba.mjs";
import {
  decodeGroundChunkMap, decodeGroundCollision, readEuropeanSquareSections,
} from "./red-rom-reader.mjs";
import { renderGroundPixels, encodeGroundPng } from "./ground-background-renderer.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PRIVATE_ROOT = join(ROOT, "tools/mystery-dungeon/local-rom-assets");
const DEFAULT_OUT = join(PRIVATE_ROOT, "red-rescue-extraction");
const ROM_BYTES = 33554432;
const LIMIT = 6000;

export function parseRedDecompileArgs(argv) {
  const options = { rom: "", output: DEFAULT_OUT, replace: false,
    metadataOnly: false, square: false, decodedBpc: "",
    dumpArchive: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--rom" || a === "--out" || a === "--decoded-bpc") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) throw Error("Missing value after " + a);
      const value = argv[++i];
      if (a === "--rom") options.rom = value;
      else if (a === "--out") options.output = value;
      else options.decodedBpc = value;
    } else if (a === "--replace") options.replace = true;
    else if (a === "--metadata-only") options.metadataOnly = true;
    else if (a === "--square") options.square = true;
    else if (a === "--dump-archive") options.dumpArchive = true;
    else if (a === "--help" || a === "-h") options.help = true;
    else throw Error("Unknown option: " + a);
  }
  if (!options.help && !options.rom) throw Error("Missing --rom path");
  if (options.decodedBpc && !options.square) throw Error("--decoded-bpc requires --square");
  if (options.metadataOnly && (options.dumpArchive || options.square || options.decodedBpc))
    throw Error("--metadata-only cannot be combined with extraction options");
  return options;
}

export function ensurePrivateRedOutput(path) {
  const target = resolve(path);
  const rel = relative(ROOT, target);
  const internal = rel === "" || (!rel.startsWith(".." + sep) &&
    rel !== ".." && !isAbsolute(rel));
  if (internal) {
    const privateRelative = relative(PRIVATE_ROOT, target);
    if (privateRelative === "" || privateRelative === ".." ||
        privateRelative.startsWith(".." + sep) || isAbsolute(privateRelative))
      throw Error("Output inside repository must be under tools/mystery-dungeon/local-rom-assets");
  }
  if (target === ROOT || target === resolve(ROOT, "..")) throw Error("Unsafe output directory");
  return target;
}

/** Does not decompress arbitrary candidates found in unrelated ROM code. */
export function inspectAtBlock(rom, offset) {
  if (!Buffer.isBuffer(rom) || !Number.isInteger(offset) ||
      offset < 0 || offset + 18 > rom.length) return null;
  const magic = rom.toString("ascii", offset, offset + 4);
  if (magic !== "AT3P" && magic !== "AT4P") return null;
  const compressedBytes = rom.readUInt16LE(offset + 5);
  const decodedBytes = magic === "AT4P" ? rom.readUInt16LE(offset + 16) : null;
  if (compressedBytes < 16 || offset + compressedBytes > rom.length ||
      (decodedBytes !== null && (decodedBytes < 1 || decodedBytes > 0x20000)))
    return null;
  return { magic, offset, compressedBytes, decodedBytes, decodeSupported: magic === "AT4P" };
}

/** Candidate AT signatures, not a guarantee that a block is a valid asset. */
export function scanAtSignatures(rom, max = LIMIT) {
  if (!Buffer.isBuffer(rom) || !Number.isInteger(max) || max < 1 || max > 50000)
    throw Error("Invalid AT scan input");
  const found = [];
  for (const magic of ["AT4P", "AT3P"]) {
    let cursor = 0;
    while (cursor < rom.length && found.length < max) {
      const at = rom.indexOf(magic, cursor, "ascii");
      if (at < 0) break;
      const info = inspectAtBlock(rom, at);
      if (info) found.push(info);
      cursor = at + 4;
    }
  }
  return found.sort((a, b) => a.offset - b.offset);
}

function archivePayloadOffset(rom, start) {
  if (!Number.isInteger(start) || start < 0 || start >= rom.length) return null;
  const prefix = rom.toString("ascii", start, start + 4);
  if (prefix !== "SIR0" && prefix !== "SIRO") return start;
  if (start + 8 > rom.length) return null;
  const pointer = rom.readUInt32LE(start + 4);
  if (pointer < 0x08000000 || pointer >= 0x08000000 + rom.length) return null;
  return pointer - 0x08000000;
}

const KINDS = Object.freeze({
  fon: "Dungeon 4bpp graphics", pal: "Dungeon colour palette",
  cel: "Dungeon 3x3 metatile definitions", cex: "Dungeon autotile adjacency",
  emap0: "Fixed boss-room tile layout",
});

export function inventoryDungeonArchive(rom, archive = findDungeonArchive(rom)) {
  return [...archive].map(([name, offset]) => {
    const at = archivePayloadOffset(rom, offset);
    const info = at === null ? null : inspectAtBlock(rom, at);
    const match = /^b(\d{2})(fon|pal|cel|cex|emap0)$/.exec(name);
    return { name, romOffset: offset, payloadOffset: at,
      tilesetId: match ? Number(match[1]) : null,
      category: match ? KINDS[match[2]] : "Unknown archive entry",
      compression: info?.magic ?? "not-identified",
      compressedBytes: info?.compressedBytes ?? null,
      decodedBytes: info?.decodedBytes ?? null,
      safelyDecoded: info?.decodeSupported ?? false };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

function escapeHtml(input) {
  return String(input).replace(/[&<>"']/g, x =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x]);
}

export function buildRedRescueMosaic(stages, tilesetsAvailable) {
  const cards = stages.map(stage => {
    const first = stage.terrain[0];
    const id = first?.tilesetId;
    const path = tilesetsAvailable && id !== undefined ?
      "./dungeon-atlases/" + id + "/tileset_0.png" : null;
    return '<article class="card"><div class="picture">' +
      (path ? '<img src="' + escapeHtml(path) + '" loading="lazy" alt="Terrain atlas" />' :
        '<span class="missing">Terrain not rendered</span>') +
      '</div><h2>' + escapeHtml(stage.stageId) + '</h2><p>' +
      escapeHtml(stage.floorCount + " floors · tilesets " +
        stage.terrain.map(t => t.tilesetId + "×" + t.floors).join(", ")) +
      '</p><small>Atlas preview, NOT a scene screenshot or boss-room map</small></article>';
  }).join("\n");
  return '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Red Rescue Team · local ROM resource gallery</title>' +
    '<style>body{background:#101923;color:#ecf0e8;font:15px system-ui;padding:20px}' +
    'h1{font-size:23px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}' +
    '.card{background:#1f3040;border:1px solid #566b73;border-radius:9px;padding:10px;min-width:0}' +
    '.picture{height:170px;background:#0c131d;display:grid;place-items:center;overflow:hidden}' +
    '.picture img{width:100%;height:100%;object-fit:contain;image-rendering:pixelated}' +
    'h2{font-size:17px;margin:9px 0 4px}p{margin:0 0 8px}small{color:#c1c9bd}' +
    '</style></head><body><h1>Red Rescue Team · recursos del cartucho</h1>' +
    '<p>Solo referencia privada. Las hojas de terreno no son capturas de escenas.' +
    ' Sprites, retratos y cinemáticas todavía requieren decodificadores específicos.</p>' +
    '<div class="grid">' + cards + '</div></body></html>';
}

function stageInventory() {
  return Object.entries(STAGE_RUNS).map(([stageId, rows]) => ({
    stageId, floorCount: rows.reduce((sum, [, count]) => sum + count, 0),
    terrain: rows.map(([tilesetId, floors]) => ({ tilesetId, floors })),
  }));
}

function markdownReport(report) {
  const rows = report.stages.map(s =>
    "| " + s.stageId + " | " + s.floorCount + " | " +
    s.terrain.map(t => t.tilesetId + " (" + t.floors + ")").join(", ") + " |");
  return [
    "# Informe local · Descompilación parcial PMD Rojo (GBA)",
    "",
    "Cartridge: " + report.cartridge.gameCode + " · SHA-256: " + report.cartridge.sha256,
    "",
    "## Estado verificable",
    "- Terrenos: " + (report.extraction.terrainAtlases === "rendered" ?
      "PNG renderizados a partir de la ROM" : "solo inventariados") + ".",
    "- Índice de archivos de mazmorra: " + report.archiveEntries.length + " entradas encontradas.",
    "- Firmas AT3P/AT4P: " + report.compressedCandidates.length +
      " candidatas; no todas son imágenes.",
    "- Plaza Pokémon: " + report.extraction.square + ".",
    "- Retratos y sprites de Pokémon: NO DECODIFICADOS por esta herramienta.",
    "- Fondos de cinemáticas, UI, efectos y animaciones: NO DECODIFICADOS.",
    "- Texto/guiones/eventos: NO DESCOMPILADOS (requieren análisis separado).",
    "",
    "## Relación de mazmorras y terrenos",
    "| Mazmorra | Pisos | Tileset ID (pisos) |",
    "|---|---:|---|", ...rows,
    "",
    "## Entregables",
    "- report.json: índice sin contenido gráfico incrustado.",
    "- gallery.html: mosaico local de tilesets extraídos.",
    "- dungeon-atlases/: PNG de terrenos, si no se usó --metadata-only.",
    "- pokemon-square/: colisiones y capas de datos EU si se usó --square.",
    "- archive/: recursos AT4P binarios decodificados si se usó --dump-archive.",
    "",
    "## Seguridad",
    "No subir a GitHub, adjuntar ROM, PNGs extraídos ni scripts privados.",
    "El report.json de metadatos puede compartirse después de revisarlo.",
    ""
  ].join("\n");
}

async function writeOutput(path, content, replace) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, { flag: replace ? "w" : "wx" });
}

export async function decompileRedRescueRom(rom, output, opts = {}) {
  const out = ensurePrivateRedOutput(output);
  const options = { replace: false, metadataOnly: false, square: false,
    decodedBpc: "", dumpArchive: false, ...opts };
  const gameCode = checkRom(rom);
  const archive = findDungeonArchive(rom);
  const entries = inventoryDungeonArchive(rom, archive);
  const stages = stageInventory();
  const candidates = scanAtSignatures(rom);
  const sha256 = createHash("sha256").update(rom).digest("hex");

  // Strictly reject an existing report to avoid overwriting an owner's work.
  try {
    await stat(join(out, "report.json"));
    if (!options.replace) throw Error("A report already exists. Pass --replace to regenerate.");
  } catch (error) { if (error.code !== "ENOENT") throw error; }

  let terrainAtlases = "indexed-only";
  if (!options.metadataOnly) {
    // Decoder validates all required dungeon file names before writing.
    await importRom(rom, join(out, "dungeon-atlases"), { replace: options.replace });
    terrainAtlases = "rendered";
  }

  let square = "not-requested";
  if (options.square) {
    if (gameCode !== "B24P") throw Error("--square only supports verified European B24P01");
    const sections = readEuropeanSquareSections(rom);
    const chunk = decodeGroundChunkMap(sections.bma);
    const collision = decodeGroundCollision(sections.bma, chunk);
    for (const ext of ["bpl", "bpc", "bma"])
      await writeOutput(join(out, "pokemon-square", "T00P01." + ext),
        sections[ext], options.replace);
    await writeOutput(join(out, "pokemon-square", "map-and-collision.json"),
      JSON.stringify({
        mapId: "T00P01", widthTiles: chunk.widthTiles,
        heightTiles: chunk.heightTiles, chunkIndices: chunk.chunkIndices,
        blockedCount: collision.blockedCount,
        walkableCount: collision.walkableCount,
        collisionRows: collision.rows.map(row => row.join("")),
      }, null, 2), options.replace);
    square = "chunks-and-collision-only";
    if (options.decodedBpc) {
      const decoded = await readFile(resolve(options.decodedBpc));
      const scene = renderGroundPixels(sections.bpl, decoded, sections.bma);
      await writeOutput(join(out, "pokemon-square", "square.png"),
        encodeGroundPng(scene.width, scene.height, scene.rgba), options.replace);
      square = "rendered-from-external-decoded-BPC";
    }
  }

  let archiveBlobs = 0;
  if (options.dumpArchive) {
    for (const entry of entries) {
      if (entry.compression !== "AT4P" || entry.payloadOffset === null) continue;
      const decoded = decompressAt(rom, entry.payloadOffset);
      await writeOutput(join(out, "archive", entry.name + ".bin"), decoded, options.replace);
      archiveBlobs++;
    }
  }

  const report = {
    schemaVersion: 1, type: "red-rescue-gba-local-extraction",
    cartridge: { gameCode, bytes: ROM_BYTES, sha256 },
    extraction: { terrainAtlases, square, archiveBlobs,
      pokemonSprites: "not-decoded", dialoguePortraits: "not-decoded",
      cutscenes: "not-decoded", audio: "not-decoded", scriptEvents: "not-decoded" },
    stages, archiveEntries: entries, compressedCandidates: candidates,
    notes: [
      "AT signature matches are candidates, not verified graphical assets.",
      "Terrain atlases are texture rules, not pre-rendered dungeon floors.",
      "No GBA source code or complete cutscene animation can be reconstructed by this command.",
      "All ROM-derived images and binary data are local private files.",
    ],
  };
  await writeOutput(join(out, "report.json"),
    JSON.stringify(report, null, 2) + "\n", options.replace);
  await writeOutput(join(out, "report.md"), markdownReport(report), options.replace);
  await writeOutput(join(out, "gallery.html"),
    buildRedRescueMosaic(stages, terrainAtlases === "rendered"), options.replace);
  return { gameCode, out, archiveEntries: entries.length, signatures: candidates.length,
    stageCount: stages.length, terrainAtlases, square, archiveBlobs };
}

function usage() {
  return [
    "Uso: node tools/mystery-dungeon/decompile-red-gba.mjs --rom \"C:\\ruta\\juego.gba\"",
    "Opcional: --out RUTA_PRIVADA --replace --metadata-only --square",
    "          --decoded-bpc RUTA_BPC_DECODIFICADO --dump-archive",
    "Admite archivo .gba o .zip. Es un extractor parcial, no un descompilador completo.",
    "La salida predeterminada esta ignorada por Git: tools/mystery-dungeon/local-rom-assets/red-rescue-extraction.",
  ].join("\n");
}

export async function main(argv) {
  const options = parseRedDecompileArgs(argv);
  if (options.help) { process.stdout.write(usage() + "\n"); return null; }
  const raw = await readFile(resolve(options.rom));
  const rom = raw.subarray(0, 2).toString("ascii") === "PK" ?
    readRomFromZip(raw) : raw;
  const result = await decompileRedRescueRom(rom, options.output, options);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write("Error: " + error.message + "\n");
    process.exitCode = 1;
  });
