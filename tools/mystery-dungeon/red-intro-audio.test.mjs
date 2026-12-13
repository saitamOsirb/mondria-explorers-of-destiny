import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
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
