#!/usr/bin/env node
/**
 * Read-only audit of authentic PMDO GroundObject triggers and arrival markers.
 * Usage: node tools/mystery-dungeon/audit-pmdo-source-tiles.mjs [Data/Ground directory]
 * Without a local directory, downloads source JSON from the public DumpAsset repo.
 * The tool parses JSON data ONLY; it never executes original Lua.
 */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const names=['base_camp','base_camp_2','guild_path','guild_hut','post_office','luminous_spring'];
const remote='https://raw.githubusercontent.com/audinowho/DumpAsset/master/Data/Ground/';
const toolDir=fileURLToPath(new URL('.',import.meta.url));
const imported=resolve(toolDir,'imported');
const groundDir=process.argv[2]?resolve(process.argv[2]):null;
const expected=JSON.parse(readFileSync(join(imported,'ground-links.json'),'utf8')).links;
const verified=JSON.parse(readFileSync(join(imported,'source-exit-colliders.json'),'utf8')).entries;

async function readSource(id){
  if(groundDir){
    const filename=join(groundDir,id+'.rsground');
    if(!existsSync(filename))throw new Error('Missing original ground map: '+filename);
    return JSON.parse(readFileSync(filename,'utf8').replace(/^\uFEFF/,'')).Object;
  }
  const response=await fetch(remote+id+'.rsground',{redirect:'error'});
  if(!response.ok)throw new Error('Original PMDO source unavailable: '+id+' HTTP '+response.status);
  return JSON.parse((await response.text()).replace(/^\uFEFF/,'')).Object;
}

const collides=(a,b)=>a.X<b.X+b.Width&&b.X<a.X+a.Width&&
  a.Y<b.Y+b.Height&&b.Y<a.Y+a.Height;
function trace(id,map){
  const width=map.obstacles?.length,height=map.obstacles?.[0]?.length;
  if(!width||!height||map.obstacles.some(col=>col.length!==height))
    throw new Error('Invalid source collision grid: '+id);
  const objects=(map.Entities||[]).flatMap(layer=>layer.GroundObjects||[]);
  const markers=(map.Entities||[]).flatMap(layer=>layer.Markers||[]);
  const namesToAudit=new Set(expected.filter(l=>l.from===id).map(l=>l.portal));
  // Also include conditional destination selectors which are not direct portals.
  for(const obj of objects)if(/(?:North|South|East|West)_Exit$/.test(obj.EntName||''))
    namesToAudit.add(obj.EntName);
  const exits=[];
  for(const name of namesToAudit){
    const obj=objects.find(x=>x.EntName===name&&x.EntEnabled!==false);
    if(!obj?.Collider){exits.push({event:name,error:'No enabled source GroundObject collider'});continue;}
    const b=obj.Collider;
    const cells=[];
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const tile=map.obstacles[x][y];
      if(tile?.Tags!==0)continue;
      // Use tile bounds, not a zero-size point: narrow 4px edge triggers
      // intersect an 8px tile even when its centre sits exactly at X=4.
      const tileBounds={X:x*8,Y:y*8,Width:8,Height:8};
      if(collides(tileBounds,b))cells.push([x,y]);
    }
    const bounds=cells.length?{minX:Math.min(...cells.map(p=>p[0])),
      maxX:Math.max(...cells.map(p=>p[0])),
      minY:Math.min(...cells.map(p=>p[1])),
      maxY:Math.max(...cells.map(p=>p[1]))}:null;
    exits.push({event:name,pixelCollider:b,walkableTileBounds:bounds,
      walkableCells:cells.length,samples:cells.slice(0,8)});
  }
  const entries=markers.filter(m=>/^entrance_/i.test(m.EntName||''))
    .map(m=>({id:m.EntName,x:Math.floor((m.Collider.X+m.Collider.Width/2)/8),
      y:Math.floor((m.Collider.Y+m.Collider.Height/2)/8)}));
  return {id,width,height,exits,entries};
}
try{
  const results=[];
  for(const name of names)results.push(trace(name,await readSource(name)));
  const mismatches=[];
  for(const entry of verified){
    const actual=results.find(map=>map.id===entry.mapId)?.exits
      .find(exit=>exit.event===entry.event);
    if(JSON.stringify(actual?.pixelCollider)!==JSON.stringify(entry.pixel))
      mismatches.push(entry.mapId+'/'+entry.event+': original collider changed');
    const b=entry.pixel;
    const derived={minX:Math.floor(b.X/8),maxX:Math.ceil((b.X+b.Width)/8)-1,
      minY:Math.floor(b.Y/8),maxY:Math.ceil((b.Y+b.Height)/8)-1};
    if(JSON.stringify(derived)!==JSON.stringify(entry.touch))
      mismatches.push(entry.mapId+'/'+entry.event+': original tile conversion mismatch');
  }
  process.stdout.write(JSON.stringify({
    source:groundDir??remote,sourcePolicy:'read-only JSON, no Lua execution',
    sourceTriggerChecks:verified.length,mismatches,maps:results},null,2)+'\n');
  if(mismatches.length)process.exitCode=1;
}catch(error){process.stderr.write(String(error)+'\n');process.exitCode=1;}
