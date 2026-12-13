import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createPreviewServer} from './preview-pmdo-ground.mjs';

test('serves local tile preview and approved package files only',async()=>{
  const root=mkdtempSync(join(tmpdir(),'pmdo-preview-test-'));
  mkdirSync(join(root,'atlases'));
  writeFileSync(join(root,'manifest.json'),'{}');
  writeFileSync(join(root,'base_camp.terrain.json'),'{}');
  writeFileSync(join(root,'atlases','BaseCamp.png'),Buffer.from('fake'));
  const server=createPreviewServer(root);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url=`http://127.0.0.1:${server.address().port}`;
  try{
    const page=await fetch(url+'/');
    assert.equal(page.status,200);
    assert.match(await page.text(),/ctx\.drawImage/);
    assert.equal((await fetch(url+'/data/base_camp.terrain.json')).status,200);
    assert.equal((await fetch(url+'/data/atlases/BaseCamp.png')).status,200);
    assert.equal((await fetch(url+'/data/..%2fmanifest.json')).status,404);
    assert.equal((await fetch(url+'/data/unknown.js')).status,404);
  }finally{server.close();rmSync(root,{recursive:true,force:true});}
});
