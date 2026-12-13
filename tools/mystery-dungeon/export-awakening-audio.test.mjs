import test from "node:test";import assert from "node:assert/strict";import {mkdtemp,rm} from "node:fs/promises";import {tmpdir} from "node:os";import {join} from "node:path";import {AWAKENING_AUDIO_IDS,exportAwakeningAudio} from "./export-awakening-audio.mjs";
test("missing local audio never invents tracks or invokes encoder",async()=>{const stage=await mkdtemp(join(tmpdir(),"awakening-audio-"));try{const r=await exportAwakeningAudio({stage,put:()=>{throw Error("unexpected output")}});assert.deepEqual(r.missing,AWAKENING_AUDIO_IDS);assert.deepEqual(r.audio,{});assert.equal(r.wakeMusic,null);}finally{await rm(stage,{recursive:true,force:true});}});

test("post-rescue repair requests only story IDs without inventing missing audio",async()=>{
 const {ACCOUNT_STORY_AUDIO_IDS}=await import("./export-awakening-audio.mjs");
 const stage=await mkdtemp(join(tmpdir(),"story-audio-"));
 try{const r=await exportAwakeningAudio({stage,ids:ACCOUNT_STORY_AUDIO_IDS,put:()=>{throw Error("unexpected output")}});
 assert.deepEqual(r.missing,[103,1,302,303,305,52,14]);assert.deepEqual(r.audioFormats,{});
 }finally{await rm(stage,{recursive:true,force:true});}
});
