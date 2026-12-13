import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ATLAS_NAMES,downloadAtlases,fetchAtlas,listAllAtlases} from './fetch-pmdocollab-atlases.mjs';

function png() {
  const b=Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a','hex').copy(b);
  b.write('IHDR',12,'ascii');
  b.writeUInt32BE(24,16);b.writeUInt32BE(48,20);
  return b;
}
test('downloads four allowlisted validated atlases to a new private directory',async()=>{
  const parent=mkdtempSync(join(tmpdir(),'pmdo-atlas-test-'));
  const destination=join(parent,'private');
  const urls=[];
  const fetcher=async url=>{urls.push(url);return {ok:true,arrayBuffer:async()=>png()};};
  try {
    const entries=await downloadAtlases(destination,fetcher);
    assert.deepEqual(entries.map(x=>x.name),ATLAS_NAMES);
    assert.equal(urls.length,4);
    for(const entry of entries) {
      assert.equal(entry.width,24);
      assert.equal(entry.height,48);
      assert.match(entry.sha256,/^[a-f0-9]{64}$/);
      assert.equal(existsSync(join(destination,entry.file)),true);
    }
    await assert.rejects(downloadAtlases(destination,fetcher),/Destination exists/);
  } finally {rmSync(parent,{recursive:true,force:true});}
});
test('rejects unknown names and failed fetches',async()=>{
  await assert.rejects(fetchAtlas('Other'),/allowlisted/);
  await assert.rejects(fetchAtlas('BaseCamp',async()=>({ok:false,status:403})),/HTTP 403/);
});
test('all mode enumerates RawAsset tree and downloads nested 24x24 atlases',async()=>{
  const parent=mkdtempSync(join(tmpdir(),'pmdo-all-atlas-test-'));
  const destination=join(parent,'private');
  const fetched=[];
  const fetcher=async url=>{
    fetched.push(url);
    if(url.includes('/git/trees/')) {
      const tree=url.endsWith('/master')?[{path:'Tile',type:'tree',sha:'tile'}]:
        url.endsWith('/tile')?[{path:'24x24',type:'tree',sha:'24'}]:
        [{path:'Z.png',type:'blob'},{path:'Interior/A.png',type:'blob'},{path:'README.txt',type:'blob'}];
      return {ok:true,json:async()=>({tree,truncated:false})};
    }
    return {ok:true,arrayBuffer:async()=>png()};
  };
  try {
    assert.deepEqual(await listAllAtlases(fetcher),['Tile/24x24/Interior/A.png','Tile/24x24/Z.png']);
    const entries=await downloadAtlases(destination,fetcher,true);
    assert.deepEqual(entries.map(x=>x.file),['Tile/24x24/Interior/A.png','Tile/24x24/Z.png']);
    assert.ok(existsSync(join(destination,'Tile','24x24','Interior','A.png')));
    assert.ok(fetched.some(x=>x.endsWith('/24?recursive=1')));
  } finally {rmSync(parent,{recursive:true,force:true});}
});
test('rejects truncated inventory and unsafe paths',async()=>{
  const f=async()=>({ok:true,json:async()=>({tree:[],truncated:true})});
  await assert.rejects(listAllAtlases(f),/Incomplete/);
  await assert.rejects(fetchAtlas('../evil.png',async()=>({ok:true}),true),/Unsafe/);
});
test('all scope includes assets outside Tile and tiles scope includes other resolutions',async()=>{
  const fetcher=async url=>({ok:true,json:async()=>({truncated:false,tree:
    url.endsWith('/master')?[{path:'Tile',type:'tree',sha:'tile'},{path:'Sprite',type:'tree',sha:'sprite'}]:
      url.endsWith('/tile?recursive=1')?[{path:'24x24/Camp.png',type:'blob'},{path:'16x16/Forest.png',type:'blob'}]:
      [{path:'Tile/16x16/Forest.png',type:'blob'},{path:'Sprite/Mon.png',type:'blob'}]})});
  assert.deepEqual(await listAllAtlases(fetcher,'tiles'),['Tile/16x16/Forest.png','Tile/24x24/Camp.png']);
  assert.deepEqual(await listAllAtlases(fetcher,'all'),['Sprite/Mon.png','Tile/16x16/Forest.png']);
});
