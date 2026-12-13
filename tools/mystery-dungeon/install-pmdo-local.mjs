#!/usr/bin/env node
/** Install the already-imported PMDO maps from user-owned RawAsset PNG files.
 * The package is local-only and gitignored. Never move or modify source art.
 * Refuse overwrites so a previous working package cannot be lost.
 */
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const toolsDir = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PMDO_TARGET = resolve(toolsDir,
  "../../client/public/dungeon/pmdo-ground-local");

export function installPmdoLocal(assetsDirectory, target = DEFAULT_PMDO_TARGET, options = {}) {
  const root = resolve(assetsDirectory);
  // Accept the native PMDO root and the organized external library.
  const assets = existsSync(join(root, "pmdo", "Tile", "24x24"))
    ? join(root, "pmdo") : root;
  const destination = resolve(target);
  if (!existsSync(join(assets, "Tile", "24x24")) &&
      !existsSync(join(assets, "BaseCamp.png"))) {
    throw new Error("Expected a PMDO RawAsset root containing Tile/24x24 or PNG atlases");
  }
  if (existsSync(destination) && options.upgrade !== true) {
    throw new Error("PMDO package already installed. Refusing to overwrite: " + destination);
  }
  mkdirSync(dirname(destination), { recursive: true });
  const workspace = destination === DEFAULT_PMDO_TARGET
    ? resolve(toolsDir, "../../client/.cache/pmdo-ground-local")
    : destination;
  mkdirSync(dirname(workspace), { recursive: true });
  const staging = workspace + ".staging-" + process.pid;
  if (existsSync(staging)) throw new Error("PMDO staging directory already exists: " + staging);
  try {
    const packager = join(toolsDir, "package-pmdo-ground.mjs");
    const imported = join(toolsDir, "imported");
    const result = spawnSync(process.execPath,
      [packager, imported, assets, staging], { encoding: "utf8", windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error((result.stderr || result.stdout ||
        "PMDO validation failed").trim());
    }
    // A manifest is written last by the packager after verifying every map.
    if (!existsSync(join(staging, "manifest.json"))) {
      throw new Error("PMDO package has no validated manifest");
    }
    let backup = null;
    if (existsSync(destination)) {
      backup = workspace + ".backup-" + Date.now() + "-" + process.pid;
      renameSync(destination, backup);
    }
    try { renameSync(staging, destination); }
    catch (error) {
      if (backup) renameSync(backup, destination);
      throw error;
    }
    return { destination, backup, details: result.stdout.trim() };
  } catch (error) {
    rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}

if (process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length < 3 || process.argv.length > 4 ||
        (process.argv.length === 4 && process.argv[3] !== '--upgrade')) throw new Error(
      'Usage: node tools/mystery-dungeon/install-pmdo-local.mjs "C:\\path\\to\\pmdo-recursos-completo"');
    const result = installPmdoLocal(process.argv[2], DEFAULT_PMDO_TARGET,
      { upgrade: process.argv[3] === '--upgrade' });
    process.stdout.write(result.details + "\nInstalled local-only PMDO maps at " +
      result.destination + "\n" + (result.backup ? "Previous package backed up at " + result.backup + "\n" : ""));
  } catch (error) {
    process.stderr.write(String(error) + "\n");
    process.exitCode = 1;
  }
}
