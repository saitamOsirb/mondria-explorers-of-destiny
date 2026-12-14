// Install only the original post-rescue music/SFX. No maps, sprites or saves are touched.
import {readFile,writeFile,mkdtemp,mkdir,copyFile,rename,rm} from "node:fs/promises";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {resolvePmdAudioFolder} from "./local-story-resource-source.mjs";
import {assetMetadata} from "../assets/media-profiles.mjs";
import {ACCOUNT_STORY_AUDIO_IDS,exportAwakeningAudio} from "./export-awakening-audio.mjs";
const here=dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const root=resolve(here,"../../client/public/dungeon/awakening"),manifestPath=join(root,"manifest.json"),quizPath=join(root,"quiz.json");
const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
if(manifest.version!==1||!manifest.files?.["quiz.json"]||(await assetMetadata(quizPath)).sha256!==manifest.files["quiz.json"].sha256)throw Error("Installed quiz manifest does not match. Reimport before repairing audio.");
const quiz=JSON.parse(await readFile(quizPath,"utf8"));quiz.audioFormats??={};
const pending=new Map(),stage=await mkdtemp(join(dirname(root),".story-audio-"));
async function put(name,bytes){const path=join(stage,"new",name);await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);pending.set(name,path);manifest.files[name]=await assetMetadata(path);}
try{
 const ids=[],force=args.includes("--force");
 const required=[...ACCOUNT_STORY_AUDIO_IDS,...(args.includes("--mt-steel")?[120]:[]),...(args.includes("--dream")?[4]:[]),...(args.includes("--thunderwave-cinematics")?[114,455,451,501]:[])];
 for(const id of required){
  const name="audio/"+id+".webm";const old=await assetMetadata(join(root,name)).catch(()=>null);
  if(!force&&old&&old.bytes>32&&old.sha256===manifest.files[name]?.sha256){quiz.audioFormats[id]=[...new Set(["webm",...(quiz.audioFormats[id]??[])])];}
  else {ids.push(id);console.log("Repairing original audio "+id+": "+name);}
 }
 if(ids.length){
  const sound=await exportAwakeningAudio({ids,audio:await resolvePmdAudioFolder(arg("--audio",process.env.MONDRIA_PMD_AUDIO)),webmFolder:arg("--audio-webm",process.env.MONDRIA_PMD_AUDIO_WEBM||join(here,"local-rom-assets/intro-audio-webm")),stage,put,ffmpeg:arg("--ffmpeg","ffmpeg"),legacy:args.includes("--mp3-fallback")});
  if(sound.missing.length){
   console.error(JSON.stringify({missingOriginalIds:sound.missing,checkedSources:sound.checkedSources,searchDepth:2},null,2));
   throw Error("Missing original audio IDs: "+sound.missing.join(", ")+". No exact numbered source was found. Export the missing song from your own GBA ROM (e.g. 120.wav for Mt. Steel), then use --audio <folder>. No replacement music was installed.");
  }
  Object.assign(quiz.audioFormats,sound.audioFormats);
 }
 await put("quiz.json",Buffer.from(JSON.stringify(quiz)));
 const newManifest=join(stage,"manifest.json");await writeFile(newManifest,JSON.stringify(manifest,null,2));pending.set("manifest.json",newManifest);
 const installed=[];
 try{
  for(const [name,source] of pending){
   const dest=join(root,name),backup=join(stage,"backup",name);await mkdir(dirname(dest),{recursive:true});await mkdir(dirname(backup),{recursive:true});
   let existed=true;try{await copyFile(dest,backup);}catch(error){if(error.code!=="ENOENT")throw error;existed=false;}
   await rename(source,dest);installed.push({dest,backup,existed});
  }
 }catch(error){for(const e of installed.reverse()){if(e.existed)await copyFile(e.backup,e.dest);else await rm(e.dest,{force:true});}throw error;}
 console.log("Post-rescue audio verified: "+required.join(", ")+"; "+ids.length+" tracks repaired. Maps, sprites and saves unchanged.");
}finally{await rm(stage,{recursive:true,force:true});}
