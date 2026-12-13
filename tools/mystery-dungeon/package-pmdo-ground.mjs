#!/usr/bin/env node
/** Packages an imported ground for the browser after validating every atlas. */
import {readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function inspectPng(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 24 ||
      !bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) ||
      bytes.toString('ascii',12,16)!=='IHDR') throw new Error('Invalid PNG atlas');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if (!width || !height || width>16384 || height>16384) throw new Error('Invalid PNG dimensions');
  return {width,height};
}

export function validateGroundAssets(terrain,plan,atlasBytes) {
  if (plan.id!==terrain.id || terrain.tileSize!==8 ||
      terrain.tags?.length!==terrain.width*terrain.height ||
      ![8,24,32,40,48,56,64,72,80,88,96,104,112,120,128].includes(plan.cellSize))
    throw new Error('Ground source mismatch');
  const dimensions=new Map();
  for (const sheet of plan.sheets) {
    if (!/^[\w.-]+$/.test(sheet) || !atlasBytes[sheet])
      throw new Error('Missing ground atlas: '+sheet);
    const size=inspectPng(atlasBytes[sheet]);
    if (size.width%plan.cellSize || size.height%plan.cellSize)
      throw new Error('Atlas size is not tile-aligned: '+sheet);
    dimensions.set(sheet,size);
  }
  for (const layer of plan.layers) {
    if (layer.width*plan.cellSize!==terrain.width*8 ||
        layer.height*plan.cellSize!==terrain.height*8) throw new Error('Layer/collision size mismatch');
    for (const cell of layer.cells) for (const frame of cell.frames) {
      const atlas=dimensions.get(frame.sheet);
      if (!atlas || !Number.isSafeInteger(frame.tx) || !Number.isSafeInteger(frame.ty) ||
          frame.tx<0 || frame.ty<0 || (frame.tx+1)*plan.cellSize>atlas.width ||
          (frame.ty+1)*plan.cellSize>atlas.height)
        throw new Error('Atlas frame out of bounds: '+frame.sheet);
    }
  }
  return {id:terrain.id,width:terrain.width,height:terrain.height,cellSize:plan.cellSize,
    atlases:Object.fromEntries([...dimensions].map(([key,size])=>[key,{file:`atlases/${key}.png`,...size}]))};
}

/** Supports a flat atlas folder or a complete RawAsset checkout. */
export function resolveAtlasFile(assets,sheet,cellSize=24) {
  if (!/^[\w.-]+$/.test(sheet)) throw new Error('Unsafe ground atlas name');
  const sizeDir=cellSize===8?'8x8':'24x24';
  const candidates=[join(assets,`${sheet}.png`),join(assets,'Tile',sizeDir,`${sheet}.png`)];
  const file=candidates.find(existsSync);
  if (!file) throw new Error(`Missing ground atlas ${sheet}; searched ${candidates.join(' and ')}`);
  return file;
}

function main(args) {
  if (args.length!==3) throw new Error('Usage: node package-pmdo-ground.mjs imported-directory atlas-directory output-directory');
  // Array.map also passes (index, array); path.resolve accepts variadic arguments.
  const [imported,assets,output]=args.map(arg=>resolve(arg));
  if (existsSync(output)) throw new Error('Output already exists; choose a new folder');
  const all=['base_camp','guild_path','guild_hut','base_camp_2','post_office','luminous_spring'];
  const packages=[];
  for (const id of all) {
    const terrain=JSON.parse(readFileSync(join(imported,`${id}.terrain.json`),'utf8'));
    const plan=JSON.parse(readFileSync(join(imported,`${id}.render-plan.json`),'utf8'));
    const atlasBytes=Object.fromEntries(plan.sheets.map(sheet=>[sheet,readFileSync(resolveAtlasFile(assets,sheet,plan.cellSize))]));
    packages.push({id,terrain,plan,manifest:validateGroundAssets(terrain,plan,atlasBytes)});
  }
  // No output is written until *all* scenes and all sheets have passed validation.
  mkdirSync(join(output,'atlases'),{recursive:true});
  const sheets=new Set();
  for (const pack of packages) {
    writeFileSync(join(output,`${pack.id}.terrain.json`),JSON.stringify(pack.terrain));
    writeFileSync(join(output,`${pack.id}.render-plan.json`),JSON.stringify(pack.plan));
    const markers=join(imported,`${pack.id}.markers.json`);
    if (existsSync(markers)) copyFileSync(markers,join(output,`${pack.id}.markers.json`));
    for (const sheet of pack.plan.sheets) sheets.add(sheet);
  }
  const links=join(imported,'ground-links.json');
  if (existsSync(links)) copyFileSync(links,join(output,'ground-links.json'));
  for (const sheet of sheets) {
    const source=packages.find(pack=>pack.plan.sheets.includes(sheet));
    if (!source) throw new Error('Missing source atlas plan: '+sheet);
    copyFileSync(resolveAtlasFile(assets,sheet,source.plan.cellSize),join(output,'atlases',`${sheet}.png`));
  }
  writeFileSync(join(output,'manifest.json'),JSON.stringify({version:1,maps:packages.map(p=>p.manifest)},null,2)+'\n');
  process.stdout.write(`Prepared ${packages.length} PMDO maps and ${sheets.size} atlases\n`);
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {main(process.argv.slice(2));}catch(error){process.stderr.write(String(error)+'\n');process.exitCode=1;}
}
