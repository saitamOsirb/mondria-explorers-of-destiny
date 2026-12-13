#!/usr/bin/env node
/** Inventory local PMDO resources without guessing map topology.
 * PNG atlases alone are NOT maps. This does not modify private assets.
 */
import { readdirSync, statSync, existsSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

function listFiles(dir, extension, depth = 0) {
  if (!existsSync(dir) || depth > 6) return [];
  const output = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) output.push(...listFiles(path, extension, depth + 1));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(extension)) output.push(path);
  }
  return output;
}

/** Map IDs cannot be inferred from similarly named PNG sheets. */
export function inspectPmdoResourceTree(root) {
  const input = resolve(root);
  if (!existsSync(input) || !statSync(input).isDirectory())
    throw new Error('PMDO directory does not exist');
  const mapFiles = listFiles(join(input, 'Data', 'Ground'), '.rsground');
  const directMaps = listFiles(join(input, 'Ground'), '.rsground');
  const atlases = [
    ...listFiles(join(input, 'Tile', '24x24'), '.png'),
    ...listFiles(join(input, 'Tile', '8x8'), '.png'),
  ];
  const maps = [...new Set([...mapFiles, ...directMaps])].map(path => ({
    id: basename(path, '.rsground'), path,
  })).sort((a, b) => a.id.localeCompare(b.id));
  const sheets = atlases.map(path => basename(path, '.png')).sort();
  return {
    source: input,
    maps, atlases: [...new Set(sheets)],
    candidates: ['TownBase', 'PostOffice'].map(name => ({
      atlas: name,
      pngFound: sheets.includes(name),
      // A matching filename alone does not prove the imported scene uses it.
      mapDataVerified: false,
    })),
    warning: 'An atlas PNG is not a GroundMap. Missing rsground, scripts, collision and portal markers must not be fabricated.',
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3) throw new Error(
      'Usage: node tools/mystery-dungeon/audit-pmdo-local.mjs "path-to-pmdo-resources"');
    const result = inspectPmdoResourceTree(process.argv[2]);
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (!result.maps.length) process.exitCode = 2;
  } catch (error) {
    process.stderr.write(String(error) + '\n'); process.exitCode = 1;
  }
}
