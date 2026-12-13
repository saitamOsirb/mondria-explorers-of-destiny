// Local extraction from existing numbered source files, not a new ROM decoder.
import {mkdir,writeFile,rm} from "node:fs/promises";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {indexIntroAudio,indexWebmAudio} from "./red-intro-audio.mjs";
import {audioArgs,runConversion,assetMetadata} from "../assets/media-profiles.mjs";
export const REUNION_AUDIO_IDS=[103,470,457,450];
const here=fileURLToPath(new URL("./",import.meta.url));
export async function exportReunionAudio({audio=process.env.MONDRIA_PMD_AUDIO,webmFolder=process.env.MONDRIA_PMD_AUDIO_WEBM,ffmpeg=process.env.FFMPEG||"ffmpeg"}={}){
 const wav=audio?await indexIntroAudio(audio,{requireIntro:false}):new Map();
 const webm=new Map();
 for(const folder of [webmFolder,join(here,"local-rom-assets/intro-audio-webm"),resolve(here,"../../client/public/dungeon/awakening/audio")].filter(Boolean)){
  try{for(const [id,file] of await indexWebmAudio(folder))if(!webm.has(id))webm.set(id,file);}
  catch(e){if(e.code!=="ENOENT"||folder===webmFolder)throw e;}
 }
 const out=join(here,"local-rom-assets/ground-maps/navigation/reunion-audio");
 await mkdir(out,{recursive:true});
 const available=[],missing=[];
 for(const id of REUNION_AUDIO_IDS){
  const source=wav.get(id)??webm.get(id),name=id+".ogg",target=join(out,name);
  if(!source){await rm(target,{force:true});missing.push(id);continue;}
  const temp=join(out,id+".tmp.ogg");
  try{
   runConversion(audioArgs(source.path,temp,id===103?"bgm":"sfx"),ffmpeg);
   const metadata=await assetMetadata(temp);
   const {rename}=await import("node:fs/promises");await rename(temp,target);
   available.push({id,name,source:source.name,format:"ogg/opus",...metadata});
  }finally{await rm(temp,{force:true});}
 }
 const report={version:1,scene:"post-rescue-reunion",active:false,available,missing,
  note:"ID-based local source conversion; no native waveform or loop-point verification."};
 await writeFile(join(out,"reunion-audio-audit.json"),JSON.stringify(report,null,2)+"\n");
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length>3)throw Error("Usage: node export-reunion-audio.mjs [numbered WAV folder]");
 console.log(JSON.stringify(await exportReunionAudio({audio:process.argv[2]||process.env.MONDRIA_PMD_AUDIO}),null,2));
}
