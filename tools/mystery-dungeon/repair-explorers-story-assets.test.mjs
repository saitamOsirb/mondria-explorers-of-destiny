import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,copyFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";

// Run the actual repair entry point, with fixture-only asset sources. No ROM,
// network, FFmpeg or live installation needed for the verified-assets path.
test("repair verifies installed actors before initializing rollback bookkeeping",async()=>{
 const root=await mkdtemp(join(tmpdir(),"pmd-story-repair-"));
 try{
  const tools=join(root,"tools","mystery-dungeon"),profiles=join(root,"tools","assets");
  const assets=join(root,"client","public","dungeon","awakening");
  for(const dir of [tools,profiles,join(assets,"awakening-sprite"),join(assets,"story-base")])await mkdir(dir,{recursive:true});
  await copyFile(new URL("./repair-explorers-story-assets.mjs",import.meta.url),join(tools,"repair.mjs"));
  await writeFile(join(tools,"red-account-story-maps.mjs"),'export async function exportAccountStoryMaps(reference,image){await image("story-base/fixture.webp",Buffer.alloc(0));return [];}');
  await writeFile(join(tools,"local-story-resource-source.mjs"),'export async function resolvePmdoActorSource(){throw Error("Verified actors should not be reimported");}');
  await writeFile(join(tools,"red-awakening.mjs"),'export async function loadAwakeningSprite(){throw Error("Unexpected sprite import");}');
  await writeFile(join(profiles,"media-profiles.mjs"),`
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
export async function assetMetadata(path){const data=await readFile(path);return {bytes:data.length,sha256:createHash("sha256").update(data).digest("hex")};}
export function imageArgs(){throw Error("Unexpected conversion");}
export function assertTextureSize(){throw Error("Unexpected texture validation");}
export function runConversion(){throw Error("Unexpected encoding");}
`);
  const files={};
  async function put(name,data){
   await writeFile(join(assets,name),data);
   files[name]={bytes:Buffer.byteLength(data),sha256:createHash("sha256").update(data).digest("hex")};
  }
  await put("quiz.json",JSON.stringify({wakeSprites:{279:{width:16},81:{width:16}}}));
  for(const name of ["awakening-sprite/279.webp","awakening-sprite/81.webp","story-base/fixture.webp"])await put(name,"fixture");
  await writeFile(join(assets,"manifest.json"),JSON.stringify({version:1,files}));
  const result=spawnSync(process.execPath,[join(tools,"repair.mjs")],{encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Repaired base maps/);
  const quiz=JSON.parse(await readFile(join(assets,"quiz.json"),"utf8"));
  assert.deepEqual(quiz.storyMapMissing,[]);
  const manifest=JSON.parse(await readFile(join(assets,"manifest.json"),"utf8"));
  assert.deepEqual(manifest.files["awakening-sprite/81.webp"],files["awakening-sprite/81.webp"]);
 }finally{await rm(root,{recursive:true,force:true});}
});
