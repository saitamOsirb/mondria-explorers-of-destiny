#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectEuropeanRedRom, scanPrintableRuns,
  readEuropeanSquareSections, decodeGroundChunkMap,
  decodeGroundCollision } from "./red-rom-reader.mjs";
import { renderGroundPixels, encodeGroundPng } from "./ground-background-renderer.mjs";

function usage() {
  return [
    "Usage: node tools/mystery-dungeon/inspect-red-rom.mjs --rom /path/to/own-red-rescue-team.gba --out /private/folder",
    "Optional: --extract-text (private raw text inventory), --extract-square (original T00P01 map resources)",
    "Optional: --decoded-bpc /path/to/decoded-T00P01c.bpc (renders square.png only with validated raw tile data)",
    "Only the exact EU B24P01 revision is supported. Never commit the ROM or extracted text/art.",
  ].join("\n");
}

export async function main(args) {
  let romFile = "", out = "", extractText = false, extractSquare = false;
  let decodedBpc = "";
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--rom") romFile = args[++i] ?? "";
    else if (arg === "--out") out = args[++i] ?? "";
    else if (arg === "--extract-text") extractText = true;
    else if (arg === "--extract-square") extractSquare = true;
    else if (arg === "--decoded-bpc") decodedBpc = args[++i] ?? "";
    else throw new Error(usage());
  }
  if (!romFile || !out) throw new Error(usage());
  if (decodedBpc && !extractSquare) throw new Error("--decoded-bpc requires --extract-square");
  const destination = resolve(out);
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const allowedPrivate = resolve(repo, "tools/mystery-dungeon/local-rom-assets");
  // The only permitted in-repo destination is ignored by git. Outside the
  // repository the caller is responsible for keeping data private.
  if ((destination === repo || destination.startsWith(repo + "/")) &&
      destination !== allowedPrivate && !destination.startsWith(allowedPrivate + "/"))
    throw new Error("Refusing to output ROM data to a tracked project directory");
  const rom = await readFile(resolve(romFile));
  const report = inspectEuropeanRedRom(rom);
  await mkdir(destination, { recursive: true });
  await writeFile(resolve(destination, "red-rom-audit.json"),
    JSON.stringify(report, null, 2) + "\n", { flag: "w" });
  if (extractText) {
    const lines = scanPrintableRuns(rom).map(({ offset, byteLength }) =>
      JSON.stringify({ offset, byteLength,
        raw: rom.toString("latin1", offset, offset + byteLength) }));
    await writeFile(resolve(destination, "raw-text-runs.ndjson"),
      lines.join("\n") + "\n", { flag: "w" });
  }
  if (extractSquare) {
    const sections = readEuropeanSquareSections(rom);
    const square = resolve(destination, "pokemon-square");
    await mkdir(square, { recursive: true });
    for (const name of ["bpl", "bpc", "bma"])
      await writeFile(resolve(square, "T00P01." + name), sections[name], { flag: "w" });
    const map = decodeGroundChunkMap(sections.bma);
    await writeFile(resolve(square, "chunk-map.json"), JSON.stringify(map, null, 2) + "\n",
      { flag: "w" });
    const collision = decodeGroundCollision(sections.bma, map);
    await writeFile(resolve(square, "collision-mask.json"), JSON.stringify({
      widthTiles: collision.widthTiles,
      heightTiles: collision.heightTiles,
      blockedCount: collision.blockedCount,
      walkableCount: collision.walkableCount,
      // 1 = solid, 0 = walkable. Rows are text to avoid JSON array overhead.
      rows: collision.rows.map(row => row.join("")),
    }, null, 2) + "\n", { flag: "w" });
    if (decodedBpc) {
      const rawBpc = await readFile(resolve(decodedBpc));
      const rendered = renderGroundPixels(sections.bpl, rawBpc, sections.bma);
      await writeFile(resolve(square, "square.png"),
        encodeGroundPng(rendered.width, rendered.height, rendered.rgba), { flag: "w" });
    }
  }
  return {
    version: report.cartridge.gameId,
    languages: report.cartridge.languages,
    textRuns: report.textIndex.count,
    output: destination,
    extractedText: extractText,
    extractedSquare: extractSquare,
    renderedSquare: Boolean(decodedBpc),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2))
    .then(result => process.stdout.write(JSON.stringify(result, null, 2) + "\n"))
    .catch(error => { process.stderr.write(error.message + "\n"); process.exitCode = 1; });
}
