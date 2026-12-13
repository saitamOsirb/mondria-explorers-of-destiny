import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {wavSongId,wavRange,indexIntroAudio,INTRO_AUDIO} from "./red-intro-audio.mjs";
test("map exact numeric IDs; reject conflicting export labels",()=>{
 assert.equal(wavSongId("12 - 0012.wav"),12);
 assert.equal(wavSongId("0301.WAV"),301);
 assert.equal(wavSongId("301 - 0302.wav"),null);
 assert.equal(wavSongId("unrelated.wav"),null);
});
test("serve large WAV with single byte range without loading it into memory",()=>{
 assert.deepEqual(wavRange("bytes=10-20",100),{start:10,end:20,partial:true});
 assert.deepEqual(wavRange("bytes=-5",100),{start:95,end:99,partial:true});
 assert.deepEqual(wavRange("bytes=10-",100),{start:10,end:99,partial:true});
 assert.equal(wavRange("bytes=100-",100),null);
 assert.equal(wavRange("bytes=0-1,4-5",100),null);
 assert.equal(wavRange("bytes=-0",100),null);
});
test("local WAV index requires every cue, rejects duplicates and ignores unrelated files",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"mondria-intro-audio-"));
 try{
  const wav=Buffer.alloc(44);wav.write("RIFF",0);wav.write("WAVE",8);
  for(const id of Object.values(INTRO_AUDIO))await writeFile(join(dir,id+" - "+String(id).padStart(4,"0")+".wav"),wav);
  await writeFile(join(dir,"900 - 0900.wav"),"unrelated");
  const files=await indexIntroAudio(dir);assert.equal(files.size,5);assert.equal(files.get(12).size,44);
  await writeFile(join(dir,"0012.wav"),wav);
  await assert.rejects(indexIntroAudio(dir),/Duplicate WAV/);
  await rm(join(dir,"0012.wav"));await rm(join(dir,"12 - 0012.wav"));
  await assert.rejects(indexIntroAudio(dir),/Missing original numbered WAVs/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test("WebM local index accepts only selected numbered EBML files",async()=>{
 const {indexWebmAudio}=await import("./red-intro-audio.mjs");
 const dir=await mkdtemp(join(tmpdir(),"mondria-webm-"));
 try{
  const bytes=Buffer.alloc(64);bytes.writeUInt32BE(0x1a45dfa3);
  await writeFile(join(dir,"12.webm"),bytes);await writeFile(join(dir,"999.webm"),bytes);
  const result=await indexWebmAudio(dir);assert.deepEqual([...result.keys()],[12]);
  assert.equal(result.get(12).mime,"audio/webm");
  await writeFile(join(dir,"101.webm"),Buffer.alloc(64));
  await assert.rejects(indexWebmAudio(dir),/Invalid WebM/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test("Mt. Steel song 120 is discoverable as WAV and WebM; explicit requests are isolated",async()=>{
 const {indexWebmAudio}=await import("./red-intro-audio.mjs");
 const dir=await mkdtemp(join(tmpdir(),"mondria-mt-steel-audio-"));
 try{
  const wav=Buffer.alloc(44);wav.write("RIFF",0);wav.write("WAVE",8);
  const webm=Buffer.alloc(64);webm.writeUInt32BE(0x1a45dfa3);
  await writeFile(join(dir,"120 - 0120.wav"),wav);
  await writeFile(join(dir,"120.webm"),webm);
  assert.equal((await indexIntroAudio(dir,{requireIntro:false})).get(120).name,"120 - 0120.wav");
  assert.equal((await indexWebmAudio(dir)).get(120).name,"120.webm");
  await writeFile(join(dir,"999.wav"),wav);
  await writeFile(join(dir,"999.webm"),webm);
  await writeFile(join(dir,"12.wav"),"invalid unrelated file");
  await writeFile(join(dir,"12.webm"),"invalid unrelated file");
  const ids=new Set([120,999]);
  assert.deepEqual([...((await indexIntroAudio(dir,{requireIntro:false,ids})).keys())].sort((a,b)=>a-b),[120,999]);
  assert.deepEqual([...((await indexWebmAudio(dir,{ids})).keys())].sort((a,b)=>a-b),[120,999]);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test("exporter finds nested numeric WAV/WebM sources without guessing titles",async()=>{
 const {indexWebmAudio}=await import("./red-intro-audio.mjs");
 const dir=await mkdtemp(join(tmpdir(),"mondria-nested-audio-"));
 try{
  const wav=Buffer.alloc(44);wav.write("RIFF",0);wav.write("WAVE",8);
  const webm=Buffer.alloc(64);webm.writeUInt32BE(0x1a45dfa3);
  const nested=join(dir,"export","songs");await mkdir(nested,{recursive:true});
  await writeFile(join(nested,"120 - 0120.wav"),wav);
  await writeFile(join(nested,"120 - 0120.webm"),webm);
  await writeFile(join(nested,"120 - 0121.wav"),"invalid");
  await writeFile(join(nested,"Mt Steel.webm"),"invalid");
  await writeFile(join(nested,"12.webm"),"invalid unrelated");
  const ids=new Set([120]);
  assert.equal((await indexIntroAudio(dir,{requireIntro:false,ids})).size,0);
  assert.equal((await indexWebmAudio(dir,{ids,depth:0})).size,0);
  assert.equal((await indexIntroAudio(dir,{requireIntro:false,ids,depth:2})).get(120).path,join(nested,"120 - 0120.wav"));
  assert.equal((await indexWebmAudio(dir,{ids,depth:2})).get(120).path,join(nested,"120 - 0120.webm"));
  await writeFile(join(dir,"0120.webm"),webm);
  await assert.rejects(indexWebmAudio(dir,{ids,depth:2}),/Duplicate WebM/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
