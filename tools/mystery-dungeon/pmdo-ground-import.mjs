#!/usr/bin/env node
/** Converts PMDO GroundMap JSON into editor data without executing Lua. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGroundVisualPlan } from './pmdo-ground-visual.mjs';

const assert = (condition, message) => { if (!condition) throw new Error(message); };
const number = value => Number.isSafeInteger(value) && value >= 0;

export function convertGround(source, id = 'ground') {
  const root = typeof source === 'string' ? JSON.parse(source.replace(/^\uFEFF/, '')) : source;
  const map = root?.Object;
  assert(map?.$type?.includes('GroundMap'), 'Not a PMDO GroundMap');
  const columns = map.obstacles;
  assert(Array.isArray(columns) && columns.length > 0 && columns.length <= 1024, 'Invalid obstacle columns');
  const width = columns.length;
  const height = columns[0]?.length;
  assert(number(height) && height > 0 && height <= 1024 && columns.every(col => Array.isArray(col) && col.length === height), 'Invalid obstacle grid');
  const blocked = new Array(width * height);
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) {
    const cell = columns[x][y];
    assert(cell?.Bounds?.X === x * 8 && cell.Bounds.Y === y * 8 && cell.Bounds.Width === 8 && cell.Bounds.Height === 8 && number(cell.Tags), `Invalid collision at ${x},${y}`);
    blocked[y * width + x] = cell.Tags;
  }
  const entities = (map.Entities ?? []).flatMap(layer => [
    ...(layer.MapChars ?? []).map(ch => ({kind: 'npc', name: ch.EntName ?? '', species: ch.Data?.BaseForm?.Species ?? '', x: ch.serializationLoc?.X, y: ch.serializationLoc?.Y, enabled: ch.EntEnabled !== false})),
    ...(layer.GroundObjects ?? []).map(obj => ({kind: 'object', name: obj.EntName ?? '', x: obj.Collider?.X, y: obj.Collider?.Y, width: obj.Collider?.Width, height: obj.Collider?.Height, enabled: obj.EntEnabled !== false})),
    ...(layer.Markers ?? []).map(marker => ({kind: 'marker', name: marker.EntName ?? '', x: marker.Collider?.X, y: marker.Collider?.Y, width: marker.Collider?.Width, height: marker.Collider?.Height, enabled: marker.EntEnabled !== false})),
  ]).filter(ent => number(ent.x) && number(ent.y));
  const animations = (map.Layers ?? []).map((layer, index) => ({index, name: layer.Name, order: layer.Layer, visible: layer.Visible, tiles: layer.Tiles}));
  assert(animations.length > 0 && animations.every(layer => Array.isArray(layer.tiles) && layer.tiles.length > 0), 'Missing visual tile layers');
  const collisionObjects = [];
  for (let y=0; y<height; y++) for (let x=0; x<width;) {
    const tag=blocked[y*width+x];
    if (!tag) { x++; continue; }
    const start=x;
    while (x<width && blocked[y*width+x]===tag) x++;
    collisionObjects.push({id:collisionObjects.length+1,name:'Obstacle',type:'collision',x:start*8,y:y*8,width:(x-start)*8,height:8,visible:true,
      properties:[{name:'pmdoTags',type:'int',value:tag}]});
  }
  const objects = entities.map((ent, i) => ({id: i+1, name: ent.name, type: ent.kind, x: ent.x, y: ent.y, point: true, width: 0, height: 0, visible: true,
    properties: Object.entries({species: ent.species ?? '', enabled: ent.enabled ?? true}).map(([name,value]) => ({name, type: typeof value === 'boolean' ? 'bool' : 'string', value}))}));
  const tiled = {type:'map', version:'1.10', orientation:'orthogonal', renderorder:'right-down', infinite:false, width, height, tilewidth:8, tileheight:8,
    nextobjectid: objects.length+collisionObjects.length+1, nextlayerid:3, tilesets:[], layers:[
      {id:1,name:'Colisiones PMDO',type:'objectgroup',opacity:1,visible:false,x:0,y:0,objects:collisionObjects},
      {id:2,name:'Entidades PMDO',type:'objectgroup',opacity:1,visible:true,x:0,y:0,objects:objects.map(obj=>({...obj,id:obj.id+collisionObjects.length}))}],
    properties:[{name:'sourceId',type:'string',value:id},{name:'visualTilesInSidecar',type:'bool',value:true}]};
  // Visual cells contain PMDO autotile definitions, not Tiled GIDs. Keep losslessly
  // for a later atlas conversion; never show a fake rendered map.
  return {tiled, visual:{id,texSize:map.TexSize,layers:animations,decorations:map.Decorations ?? [],background:map.Background}, renderPlan:{id,...buildGroundVisualPlan(map)}, terrain:{id,width,height,tileSize:8,tags:blocked}, events:{id,entities, entryMarkers:entities.filter(x => x.kind === 'marker' && /^entrance_/i.test(x.name)).map(marker => ({name:marker.name,x:Math.floor((marker.x+(marker.width??0)/2)/8),y:Math.floor((marker.y+(marker.height??0)/2)/8)})), luaExecuted:false}};
}

function main(args) {
  assert(args.length === 2, 'Usage: node pmdo-ground-import.mjs source.rsground output-directory');
  const [input, output] = args.map(resolve);
  const id = basename(input, '.rsground').replace(/[^a-zA-Z0-9_-]/g, '_');
  const converted = convertGround(readFileSync(input,'utf8'), id);
  mkdirSync(output,{recursive:true});
  for (const [key, name] of [['tiled',`${id}.tmj`],['visual',`${id}.visual.json`],['renderPlan',`${id}.render-plan.json`],['terrain',`${id}.terrain.json`],['events',`${id}.events.json`]])
    writeFileSync(resolve(output,name),JSON.stringify(converted[key],null,2)+'\n');
  process.stdout.write(`${id}: ${converted.tiled.width}x${converted.tiled.height}, ${converted.events.entities.length} entities\n`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { process.stderr.write(String(error)+'\n'); process.exitCode=1; }
}
