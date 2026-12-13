#!/usr/bin/env node
/** Fetch PMDCollab atlases or image assets for local inspection only. */
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inspectPng} from './package-pmdo-ground.mjs';

export const ATLAS_NAMES = Object.freeze(['BaseCamp','BeachWaves','GuildPath','InsideHut']);
const BASE = 'https://raw.githubusercontent.com/PMDCollab/RawAsset/master/';
const TREE_API = 'https://api.github.com/repos/PMDCollab/RawAsset/git/trees/';

async function fetchTree(ref, fetcher, recursive=false) {
  const response=await fetcher(`${TREE_API}${encodeURIComponent(ref)}${recursive?'?recursive=1':''}`,{
    headers:{Accept:'application/vnd.github+json'},redirect:'error'});
  if (!response.ok) throw new Error(`Cannot list RawAsset tree: HTTP ${response.status}`);
  const result=await response.json();
  if (!Array.isArray(result.tree)) throw new Error('Invalid RawAsset directory listing');
  return result;
}

async function collectBlobs(sha,fetcher,prefix='') {
  const result=await fetchTree(sha,fetcher,true);
  if (!result.truncated) return result.tree.filter(x=>x.type==='blob').map(x=>prefix+x.path);
  // GitHub caps recursive trees: walk subtrees when the response is truncated.
  const listing=await fetchTree(sha,fetcher);
  if (listing.truncated) throw new Error('Incomplete RawAsset directory listing');
  const paths=[];
  for(const item of listing.tree) {
    if(item.type==='blob') paths.push(prefix+item.path);
    else if(item.type==='tree') paths.push(...await collectBlobs(item.sha,fetcher,prefix+item.path+'/'));
  }
  return paths;
}

export async function listAllAtlases(fetcher=fetch,scope='24px') {
  const segments=scope==='all'?[]:scope==='tiles'?['Tile']:scope==='24px'?['Tile','24x24']:null;
  if (!segments) throw new Error(`Invalid atlas scope: ${scope}`);
  let sha='master';
  for (const segment of segments) {
    const {tree,truncated}=await fetchTree(sha,fetcher);
    if (truncated) throw new Error('Incomplete RawAsset directory listing');
    const directory=tree.find(entry=>entry.path===segment && entry.type==='tree');
    if (!directory?.sha) throw new Error(`Missing RawAsset directory: ${segment}`);
    sha=directory.sha;
  }
  const prefix=segments.length?segments.join('/')+'/':'';
  const paths=(await collectBlobs(sha,fetcher,prefix)).filter(path=>/\.png$/i.test(path)).sort();
  if (!paths.length) throw new Error('No PNG assets found');
  if (paths.some(path=>!path.split('/').every(part=>part && part!=='.' && part!=='..' && /^[\w .-]+$/.test(part))))
    throw new Error('Unsafe RawAsset atlas path');
  return paths;
}

export async function fetchAtlas(name, fetcher = fetch, all=false) {
  if (!all && !ATLAS_NAMES.includes(name)) throw new Error(`Atlas not allowlisted: ${name}`);
  if (all && (typeof name!=='string' || !name.endsWith('.png') ||
      !name.split('/').every(part=>part && part!=='.' && part!=='..' && /^[\w .-]+$/.test(part))))
    throw new Error(`Unsafe atlas name: ${name}`);
  const path=all?name:`Tile/24x24/${name}.png`;
  const source = BASE+path.split('/').map(encodeURIComponent).join('/');
  const response = await fetcher(source, {redirect:'error'});
  if (!response.ok) throw new Error(`Download failed for ${name}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 100 * 1024 * 1024) throw new Error(`Atlas exceeds size limit: ${name}`);
  const {width,height}=inspectPng(bytes);
  if (!all && (width % 24 || height % 24)) throw new Error(`Atlas is not 24px-aligned: ${name}`);
  return {bytes,entry:{name:all?name.slice(0,-4):name,file:all?path:`${name}.png`,source,width,height,
    sha256:createHash('sha256').update(bytes).digest('hex')}};
}

export async function downloadAtlases(destination, fetcher = fetch, scope='selected') {
  if (typeof scope==='boolean') scope=scope?'24px':'selected'; // previous API compatibility
  const directory = resolve(destination);
  if (existsSync(directory)) throw new Error('Destination exists; use a new private folder');
  const all=scope!=='selected';
  const names=all?await listAllAtlases(fetcher,scope):ATLAS_NAMES;
  // The four-atlas mode remains atomic; --all writes progressively to bound memory.
  const downloads=[];
  if (!all) for (const name of names) downloads.push(await fetchAtlas(name,fetcher));
  mkdirSync(directory,{recursive:true,mode:0o700});
  const entries=[];
  for (const name of names) {
    const {bytes,entry}=all?await fetchAtlas(name,fetcher,true):downloads.shift();
    mkdirSync(resolve(directory,entry.file,'..'),{recursive:true,mode:0o700});
    writeFileSync(join(directory,entry.file),bytes,{flag:'wx',mode:0o600});
    entries.push(entry);
  }
  writeFileSync(join(directory,'atlas-manifest.json'),JSON.stringify({
    sourceRepository:'PMDCollab/RawAsset',
    usage:'local evaluation only; redistribution authorization not verified',
    atlases:entries
  },null,2)+'\n',{flag:'wx',mode:0o600});
  return entries;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if (process.argv.length<3 || process.argv.length>4 || (process.argv[3] && !['--all','--tiles','--24px'].includes(process.argv[3]))) {
    process.stderr.write('Usage: node fetch-pmdocollab-atlases.mjs <new-private-directory> [--all|--tiles|--24px]\n');
    process.exitCode=1;
  } else {
    downloadAtlases(process.argv[2],fetch,process.argv[3]?.slice(2)??'selected').then(entries=>
      process.stdout.write(`Downloaded ${entries.length} private atlas files\n`)).catch(error=>{
      process.stderr.write(`${error.message}\n`);process.exitCode=1;
    });
  }
}
