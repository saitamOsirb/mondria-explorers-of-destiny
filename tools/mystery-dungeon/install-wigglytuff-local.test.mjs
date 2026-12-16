import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {ensureSource,gitBlobHash,FILES} from "./install-wigglytuff-local.mjs";
test("targeted pinned sprite acquisition preserves credits and validates cache",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"wigglytuff-source-test-")),root=join(dir,"source");
 try{
  const bytes=Buffer.from("test asset"),files=[["sprite/0040/credits.txt","Sprite/0040/credits.txt",gitBlobHash(bytes)]];
  let calls=0;
  const download=async url=>{calls++;assert.match(url,/1ba5fbb1.*sprite\/0040\/credits\.txt$/);return new Response(bytes);};
  const check=async()=>{};
  await ensureSource(root,{download,files,check});await ensureSource(root,{download,files,check});
  assert.equal(calls,1);assert.deepEqual(await readFile(join(root,"Sprite/0040/credits.txt")),bytes);
  await writeFile(join(root,"Sprite/0040/credits.txt"),"changed");
  await assert.rejects(ensureSource(root,{download,files,check}),/blob mismatch/);
  assert.equal(calls,1);
  const bad=join(dir,"bad");
  await assert.rejects(ensureSource(bad,{download:async()=>new Response("wrong"),files,check}),/blob mismatch/);
  await assert.rejects(stat(bad),{code:"ENOENT"});
  assert.equal(FILES.length,7);
 }finally{await rm(dir,{recursive:true,force:true});}
});
