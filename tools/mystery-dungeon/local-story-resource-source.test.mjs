import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {resolvePmdoActorSource,resolvePmdAudioFolder} from "./local-story-resource-source.mjs";
test("discovers documented sibling library even when an old explicit folder is incomplete",async()=>{
 const root=await mkdtemp(join(tmpdir(),"pmd-sources-"));
 try{
  const repo=join(root,"mondria-chronicles"),bad=join(root,"pmdo-recursos-completo"),good=join(root,"public","dungeon","mistery_dungeon","pmdo");
  const actor=join(good,"Sprite","0081");
  await mkdir(repo,{recursive:true});await mkdir(bad,{recursive:true});await mkdir(actor,{recursive:true});
  await writeFile(join(actor,"AnimData.xml"),"<AnimData/>");await writeFile(join(actor,"Idle-Anim.png"),"fixture");
  assert.equal(await resolvePmdoActorSource(repo,81,bad),good);
  await assert.rejects(resolvePmdoActorSource(repo,279,bad),/Original PMD actor 279 unavailable/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test("uses the numbered audio folder in Downloads and validates explicit paths",async()=>{
 const home=await mkdtemp(join(tmpdir(),"pmd-audio-"));
 try{
  assert.equal(await resolvePmdAudioFolder(undefined,home),undefined);
  const folder=join(home,"Downloads","mistery_dungeon_song");
  await mkdir(folder,{recursive:true});
  assert.equal(await resolvePmdAudioFolder(undefined,home),folder);
  assert.equal(await resolvePmdAudioFolder(folder,home),folder);
  await assert.rejects(resolvePmdAudioFolder(join(home,"missing"),home),/Audio source directory unavailable/);
 }finally{await rm(home,{recursive:true,force:true});}
});
