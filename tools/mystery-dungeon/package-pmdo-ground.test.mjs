import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectPng,validateGroundAssets,resolveAtlasFile} from './package-pmdo-ground.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const png=(width,height)=>{
  const buffer=Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a','hex').copy(buffer);
  buffer.write('IHDR',12,'ascii');
  buffer.writeUInt32BE(width,16);buffer.writeUInt32BE(height,20);
  return buffer;
};
const terrain={id:'camp',width:3,height:3,tileSize:8,tags:Array(9).fill(0)};
const plan={id:'camp',cellSize:24,sheets:['BaseCamp'],layers:[{width:1,height:1,
  cells:[{frames:[{sheet:'BaseCamp',tx:1,ty:2}]}]}]};

test('validates source frame coordinates against actual PNG atlas dimensions',()=>{
  assert.deepEqual(inspectPng(png(72,96)),{width:72,height:96});
  assert.equal(validateGroundAssets(terrain,plan,{BaseCamp:png(72,96)}).id,'camp');
  assert.throws(()=>validateGroundAssets(terrain,plan,{BaseCamp:png(24,24)}),/out of bounds/);
});
test('rejects absent or damaged art before packaging',()=>{
  assert.throws(()=>validateGroundAssets(terrain,plan,{}),/Missing ground atlas/);
  assert.throws(()=>validateGroundAssets(terrain,plan,{BaseCamp:Buffer.alloc(24)}),/Invalid PNG/);
});
test('locates atlas files from complete RawAsset checkout or flat directory',()=>{
  const root=mkdtempSync(join(tmpdir(),'pmdo-rawasset-'));
  try {
    mkdirSync(join(root,'Tile','24x24'),{recursive:true});
    const nested=join(root,'Tile','24x24','BaseCamp.png');
    writeFileSync(nested,png(24,24));
    assert.equal(resolveAtlasFile(root,'BaseCamp'),nested);
    mkdirSync(join(root,'Tile','8x8'),{recursive:true});
    const small=join(root,'Tile','8x8','TownBase.png');
    writeFileSync(small,png(24,24));
    assert.equal(resolveAtlasFile(root,'TownBase',8),small);
    const flat=join(root,'BaseCamp.png');
    writeFileSync(flat,png(24,24));
    assert.equal(resolveAtlasFile(root,'BaseCamp'),flat);
    assert.throws(()=>resolveAtlasFile(root,'../private'),/Unsafe/);
    assert.throws(()=>resolveAtlasFile(root,'Other'),/Missing ground atlas/);
  } finally {rmSync(root,{recursive:true,force:true});}
});
test('CLI packages six grounds including 8x8 TownBase and 24x24 PostOffice',()=>{
  const root=mkdtempSync(join(tmpdir(),'pmdo-package-cli-'));
  const imported=join(root,'imported'),assets=join(root,'RawAsset'),output=join(root,'output');
  try {
    mkdirSync(imported,{recursive:true});
    mkdirSync(join(assets,'Tile','24x24'),{recursive:true});
    mkdirSync(join(assets,'Tile','8x8'),{recursive:true});
    for(const [id,sheet] of [['base_camp','BaseCamp'],['guild_path','GuildPath'],['guild_hut','InsideHut'],['base_camp_2','TownBase'],['post_office','PostOffice'],['luminous_spring','LuminousSpring']]) {
      writeFileSync(join(imported,`${id}.terrain.json`),JSON.stringify({...terrain,id}));
      const cellSize=id==='base_camp_2'?8:24;
      writeFileSync(join(imported,`${id}.render-plan.json`),JSON.stringify({...plan,id,cellSize,sheets:[sheet],layers:plan.layers.map(layer=>({...layer,width:cellSize===8?3:1,height:cellSize===8?3:1,cells:layer.cells.map(cell=>({...cell,frames:cell.frames.map(frame=>({...frame,sheet}))}))}))}));
      writeFileSync(join(imported,`${id}.markers.json`),JSON.stringify({id,entryMarkers:[{id:'entrance_center',x:1,y:1}]}));
      writeFileSync(join(assets,'Tile',id==='base_camp_2'?'8x8':'24x24',`${sheet}.png`),png(72,96));
    }
    writeFileSync(join(imported,'ground-links.json'),JSON.stringify({version:1,links:[]}));
    const result=spawnSync(process.execPath,[fileURLToPath(new URL('./package-pmdo-ground.mjs',import.meta.url)),imported,assets,output],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    assert.equal(JSON.parse(readFileSync(join(output,'manifest.json'),'utf8')).maps.length,6);
    assert.ok(existsSync(join(output,'ground-links.json')));
    assert.ok(existsSync(join(output,'base_camp.markers.json')));
  } finally {rmSync(root,{recursive:true,force:true});}
});
