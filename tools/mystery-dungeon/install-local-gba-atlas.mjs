#!/usr/bin/env node
/**
 * Installs already-converted, user-provided 24px DTEF atlases for one GBA stage.
 * Does not download or extract game data. The destination is gitignored.
 *
 * Usage:
 *   node tools/mystery-dungeon/install-local-gba-atlas.mjs \
 *     --stage tiny-woods --source "C:/my-own-atlases/tiny-woods"
 *   Add --replace to update an existing local override.
 */
import { copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const STAGES = new Set(["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon","lapis-cave","mt-blaze","mt-blaze-peak","frosty-forest","frosty-grotto","mt-freeze","mt-freeze-peak","magma-cavern","magma-cavern-pit","sky-tower","sky-tower-summit"]);
const ROOT = fileURLToPath(new URL("../../client/public/dungeon/gba/local-stages/", import.meta.url));
const args = process.argv.slice(2);
let stage = null, source = null, replace = false, dryRun = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--stage") stage = args[++i] ?? null;
  else if (args[i] === "--source") source = args[++i] ?? null;
  else if (args[i] === "--replace") replace = true;
  else if (args[i] === "--dry-run") dryRun = true;
  else throw new Error("Unknown argument: " + args[i]);
}
if (!stage || !STAGES.has(stage))
  throw new Error("Invalid --stage. Expected one of: " + [...STAGES].join(", "));
if (!source) throw new Error("Pass --source with your local DTEF atlas folder.");
const dir = resolve(source);
const destination = join(ROOT, stage);
const files = [];
for (let index = 0; index <= 4; index++) {
  const name = "tileset_" + index + ".png";
  const path = join(dir, name);
  try {
    const data = await readFile(path);
    const pngSignature = Buffer.from([137,80,78,71,13,10,26,10]);
    if (data.length < 24 || !data.subarray(0, 8).equals(pngSignature) ||
        data.toString("ascii", 12, 16) !== "IHDR" ||
        data.readUInt32BE(16) !== 432 || data.readUInt32BE(20) !== 192)
      throw new Error("Invalid PNG/size: " + path + " (expected 432x192)");
    files.push({ name, path });
  } catch (error) {
    if (error?.code === "ENOENT" && index > 0) continue;
    throw error;
  }
}
if (!files.some(file => file.name === "tileset_0.png"))
  throw new Error("Missing tileset_0.png");
if (!replace) {
  for (const file of files) {
    try {
      await stat(join(destination, file.name));
      throw new Error("Destination exists: " + file.name + "; use --replace.");
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
}
if (!dryRun) {
  await mkdir(destination, { recursive: true });
  // Publish the base last, once all optional variants are present.
  for (const file of [...files].sort((a,b) => b.name.localeCompare(a.name)))
    await copyFile(file.path, join(destination, file.name));
}
console.log((dryRun ? "Validated" : "Installed") + " " +
  files.length + " local atlas sheet(s) for " + stage + ".");
console.log("Local-only destination: " + destination);
