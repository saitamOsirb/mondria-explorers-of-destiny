import {indexIntroAudio,indexWebmAudio,INTRO_AUDIO} from "./red-intro-audio.mjs";
import {DUNGEON_CUES} from "./red-tiny-woods-combat.mjs";
import {audioArgs,runConversion} from "../assets/media-profiles.mjs";
import {readFile} from "node:fs/promises";
import {join,resolve} from "node:path";
export const AWAKENING_AUDIO_IDS=[12,101,10,301,302,303,305,450,466,468,469,470,482];
export const ACCOUNT_STORY_AUDIO_IDS=[103,1,302,303,305,52,14,4,7,11,114,120,454,465,468,469,470,486];
export async function exportAwakeningAudio({audio,webmFolder,stage,put,ffmpeg="ffmpeg",legacy=false,includeDungeon=false,ids}){
 const requested=new Set(ids??[...AWAKENING_AUDIO_IDS,...(includeDungeon?[...ACCOUNT_STORY_AUDIO_IDS,...Object.values(DUNGEON_CUES)]:[])]);
 const wav=audio?await indexIntroAudio(audio,{requireIntro:false,ids:requested,depth:2}):new Map();
 const webm=new Map(),checkedSources=[];
 if(audio)checkedSources.push({format:"wav",path:resolve(audio),found:[...wav.keys()]});
 for(const folder of [...new Set([webmFolder,audio].filter(Boolean).map(p=>resolve(p)))]){
  const needed=new Set([...requested].filter(id=>!wav.has(id)&&!webm.has(id)));
  if(!needed.size)break;
  try{
   const found=await indexWebmAudio(folder,{ids:needed,depth:2});
   for(const [id,entry] of found)webm.set(id,entry);
   checkedSources.push({format:"webm",path:folder,found:[...found.keys()]});
  }catch(e){
   if(e.code!=="ENOENT")throw e;
   checkedSources.push({format:"webm",path:folder,missingDirectory:true,found:[]});
  }
 }
 const formats={},missing=[];
 for(const id of requested){
  const source=wav.get(id)??webm.get(id);if(!source){missing.push(id);continue;}
  const kind=[1,4,7,11,12,101,103,10,14,114,120,125].includes(id)?"bgm":"sfx";
  for(const ext of legacy?["webm","mp3"]:["webm"]){
   const output=join(stage,".audio."+ext);
   runConversion(audioArgs(source.path,output,kind,{legacy:ext==="mp3"}),ffmpeg);
   await put("audio/"+id+"."+ext,await readFile(output));(formats[id]??=[]).push(ext);
  }
 }
 return {audioFormats:formats,audio:Object.fromEntries(Object.entries(INTRO_AUDIO).filter(([,id])=>formats[id])),wakeMusic:formats[101]?101:null,troubleMusic:formats[10]?10:null,missing,checkedSources};
}
