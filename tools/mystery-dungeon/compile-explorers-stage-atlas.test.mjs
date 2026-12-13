import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {encodePng} from "./import-red-rescue-gba.mjs";
import {resolveStageAtlas,stageAtlasCandidates,compileGbaStageAtlas,validateStageAtlas} from "./compile-explorers-stage-atlas.mjs";

const fixture=()=>encodePng(Buffer.alloc(432*192*4,255));
async function setup(fn){
 const root=await mkdtemp(join(tmpdir(),"mondria-stage-atlas-"));
 try{
  const repo=join(root,"repo"),home=join(root,"home");
  await mkdir(repo,{recursive:true});await mkdir(home,{recursive:true});
  await fn({repo,home});
 }finally{await rm(root,{recursive:true,force:true});}
}
test("reuses an existing original extraction, without ROM or encoder",()=>setup(async({repo,home})=>{
 const source=stageAtlasCandidates(repo,"thunderwave-cave",50)[2];
 await mkdir(dirname(source),{recursive:true});const png=fixture();await writeFile(source,png);
 const result=await resolveStageAtlas({repo,home,stage:"thunderwave-cave",compile:()=>{throw Error("Unexpected compile");}});
 assert.equal(result.id,50);assert.equal(result.mode,"reused-atlas");assert.equal(result.source,source);assert.deepEqual(result.png,png);
}));
test("compiles ID 50 directly from explicit local source, no intermediate atlas",()=>setup(async({repo,home})=>{
 const rom=join(home,"Red Rescue Team.gba"),raw=Buffer.from("test local source");await writeFile(rom,raw);
 const result=await resolveStageAtlas({repo,home,stage:"thunderwave-cave",rom,compile:(bytes,id)=>{
  assert.deepEqual(bytes,raw);assert.equal(id,50);return fixture();
 }});
 assert.equal(result.mode,"compiled-rom");assert.equal(result.id,50);assert.deepEqual(await readFile(rom),raw);
}));
test("detects local named ROM in Downloads when no extracted atlas exists",()=>setup(async({repo,home})=>{
 const folder=join(home,"Downloads");await mkdir(folder);const rom=join(folder,"Pokemon Mystery Dungeon - Red Rescue Team.zip");
 await writeFile(rom,Buffer.alloc(64,7));
 const result=await resolveStageAtlas({repo,home,stage:"thunderwave-cave",compile:(raw,id)=>{
  assert.equal(raw.length,64);assert.equal(id,50);return fixture();
 }});
 assert.equal(result.source,rom);assert.equal(result.mode,"compiled-rom");
}));
test("rejects corrupt atlas and invalid real ROM, never fabricates terrain",()=>setup(async({repo,home})=>{
 assert.throws(()=>compileGbaStageAtlas(Buffer.alloc(32),50),/32 MiB/);
 assert.throws(()=>validateStageAtlas(Buffer.alloc(33),"bad"),/Invalid DTEF atlas/);
 await assert.rejects(resolveStageAtlas({repo,home,stage:"thunderwave-cave"}),/Supply --rom/);
 const atlas=join(home,"invalid.png");await writeFile(atlas,Buffer.alloc(40));
 await assert.rejects(resolveStageAtlas({repo,home,stage:"thunderwave-cave",atlas}),/Invalid DTEF atlas/);
}));
