#!/usr/bin/env node
/**
 * Installs a user-exported SkyTemple DTEF PNG into the local web client.
 * No ROM, decompression, download or copyrighted pixels are bundled here.
 *
 * node tools/mystery-dungeon/install-dtef.mjs --source "C:\My DTEF export" --biome overgrown
 */
import { readFile, mkdir, copyFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BIOMES = Object.freeze(["overgrown", "moonstone", "ember"]);
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const BASE_SHEET_WIDTH = 24 * 6 * 3;
const BASE_SHEET_HEIGHT = 24 * 8;
const WEB_ATLAS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)),
  "../../client/public/dungeon/atlas");

export function inspectDtefPng(data) {
  if (!Buffer.isBuffer(data) || data.length < 33 || data.length > 8_000_000 ||
      !data.subarray(0, 8).equals(PNG_SIGNATURE) ||
      data.subarray(12, 16).toString("ascii") !== "IHDR") {
    throw new Error("DTEF tileset_0.png must be a valid PNG header (max 8 MB).");
  }
  const width = data.readUInt32BE(16), height = data.readUInt32BE(20);
  if (width !== BASE_SHEET_WIDTH || height !== BASE_SHEET_HEIGHT)
    throw new Error("Expected a 432x192 PNG (18x8 tiles at 24px), got " + width + "x" + height + ".");
  return { width, height };
}

export function validateDtefMetadata(xml) {
  const root = xml.match(/<DungeonTileset\b[^>]*>/i)?.[0] ?? "";
  if (!/\bdimensions\s*=\s*["']24["']/.test(root))
    throw new Error("SkyTemple DTEF metadata must declare DungeonTileset dimensions=24.");
}

export async function installDtef(sourceDirectory, biome, outputRoot = WEB_ATLAS_ROOT) {
  if (!BIOMES.includes(biome)) throw new Error("Unknown biome; use: " + BIOMES.join(", "));
  const source = resolve(sourceDirectory);
  const [xml, png] = await Promise.all([
    readFile(join(source, "tileset.dtef.xml"), "utf8"),
    readFile(join(source, "tileset_0.png")),
  ]);
  validateDtefMetadata(xml);
  const dimensions = inspectDtefPng(png);
  const targetDirectory = join(resolve(outputRoot), biome);
  await mkdir(targetDirectory, { recursive: true });
  const target = join(targetDirectory, "tileset_0.png");
  if (resolve(source, "tileset_0.png") !== target)
    await copyFile(join(source, "tileset_0.png"), target);
  return { biome, target, ...dimensions };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const sourceIndex = args.indexOf("--source"), biomeIndex = args.indexOf("--biome");
  const source = sourceIndex >= 0 ? args[sourceIndex + 1] : undefined;
  const biome = biomeIndex >= 0 ? args[biomeIndex + 1] : undefined;
  if (!source || !biome || source.startsWith("--") || biome.startsWith("--")) {
    console.error("Usage: node tools/mystery-dungeon/install-dtef.mjs --source /path/to/dtef --biome overgrown|moonstone|ember");
    process.exitCode = 2;
  } else {
    try {
      const { target } = await installDtef(source, biome);
      console.log("DTEF atlas installed locally at " + target + " (not tracked by git).");
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  }
}
