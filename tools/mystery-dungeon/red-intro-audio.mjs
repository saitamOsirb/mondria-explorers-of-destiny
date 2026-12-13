import {readdir,open} from "node:fs/promises";
import {createReadStream} from "node:fs";
import {join,resolve} from "node:path";

// pret/pmd-red include/constants/bg_music.h, src/music_util.c,
// src/sound_names.c and data/scripts/personality_test.inc.
// Game song IDs, not the ordinal in an arbitrary export.
export const INTRO_AUDIO = Object.freeze({
  music:12,navigate:301,confirm:302,back:303,text:305,
});
const IDS=new Set(Object.values(INTRO_AUDIO));
import {DUNGEON_CUES} from "./red-tiny-woods-combat.mjs";
export const SCENE_AUDIO_IDS=new Set([...IDS,1,10,14,101,103,120,125,450,457,463,465,466,468,469,470,482,503,505,...Object.values(DUNGEON_CUES)]);
function numberedSongId(name,extension){
  const match=/^(\d{1,4})(?:\s*-\s*(\d{1,4}))?\.(wav|webm)$/i.exec(name);
  if(!match||match[3].toLowerCase()!==extension)return null;
  const id=Number(match[1]);
  return match[2]!==undefined&&Number(match[2])!==id?null:id;
}
export const wavSongId=name=>numberedSongId(name,"wav");
// Bounded traversal of an explicitly selected local source only. Do not follow
// symlinks or search unrelated directories on the owner machine.
async function* numberedAudioFiles(folder,depth){
  if(!Number.isInteger(depth)||depth<0||depth>3)throw Error("Invalid audio search depth");
  const queue=[{root:resolve(folder),level:0}];let visited=0;
  while(queue.length){
    const {root,level}=queue.shift();
    if(++visited>128)throw Error("Audio source contains too many directories; select a more specific --audio folder");
    for(const entry of await readdir(root,{withFileTypes:true})){
      const path=join(root,entry.name);
      if(entry.isFile())yield {name:entry.name,path};
      else if(level<depth&&entry.isDirectory()&&!entry.isSymbolicLink())queue.push({root:path,level:level+1});
    }
  }
}
export async function indexIntroAudio(folder,{requireIntro=true,ids=SCENE_AUDIO_IDS,depth=0}={}){
  const root=resolve(folder);
  const files=new Map();
  for await(const entry of numberedAudioFiles(root,depth)){
    const id=wavSongId(entry.name);
    if(!ids.has(id))continue;
    if(files.has(id))throw Error("Duplicate WAV for original song "+id);
    const path=entry.path,handle=await open(path,"r");
    try{
      const header=Buffer.alloc(12);
      const {bytesRead}=await handle.read(header,0,12,0);
      const {size}=await handle.stat();
      if(bytesRead!==12||size<44||header.toString("ascii",0,4)!=="RIFF"||header.toString("ascii",8,12)!=="WAVE")
        throw Error("Invalid RIFF/WAVE: "+entry.name);
      files.set(id,{path,size,name:entry.name});
    }finally{await handle.close();}
  }
  const missing=[...IDS].filter(id=>!files.has(id));
  if(requireIntro&&missing.length)throw Error("Missing original numbered WAVs: "+missing.join(", ")+" in "+root);
  return files;
}
export function wavRange(header,size){
  if(header===undefined)return {start:0,end:size-1,partial:false};
  if(typeof header!=="string")return null;
  const m=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!m||(!m[1]&&!m[2]))return null;
  const n=Number(m[1]),last=Number(m[2]);
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(last))return null;
  const start=m[1]?n:Math.max(0,size-last);
  const end=m[1]?(m[2]?Math.min(last,size-1):size-1):size-1;
  return start>=size||start>end?null:{start,end,partial:true};
}
export function serveIntroWav(req,res,file){
  const range=wavRange(req.headers.range,file.size);
  if(!range){res.writeHead(416,{"Content-Range":"bytes */"+file.size}).end();return;}
  const headers={"Content-Type":file.mime??"audio/wav","Accept-Ranges":"bytes",
    "Content-Length":range.end-range.start+1,"Cache-Control":"private, no-store"};
  if(range.partial)headers["Content-Range"]="bytes "+range.start+"-"+range.end+"/"+file.size;
  const stream=createReadStream(file.path,{start:range.start,end:range.end});
  stream.once("open",()=>{if(res.destroyed){stream.destroy();return;}res.writeHead(range.partial?206:200,headers);stream.pipe(res);});
  stream.on("error",()=>{if(!res.headersSent)res.writeHead(404).end();else res.destroy();});
  res.on("close",()=>stream.destroy());
}

export async function indexWebmAudio(folder,{ids=SCENE_AUDIO_IDS,depth=0}={}){
 const root=resolve(folder),files=new Map();
 for await(const entry of numberedAudioFiles(root,depth)){
  const id=numberedSongId(entry.name,"webm");if(!ids.has(id))continue;
  if(files.has(id))throw Error("Duplicate WebM "+id);
  const path=join(root,entry.name),handle=await open(path,"r");
  try{const header=Buffer.alloc(4);const {bytesRead}=await handle.read(header,0,4,0);const {size}=await handle.stat();
   if(bytesRead!==4||header.toString("hex")!=="1a45dfa3"||size<32)throw Error("Invalid WebM "+entry.name);
   files.set(id,{path,size,name:entry.name,mime:"audio/webm"});
  }finally{await handle.close();}
 }
 return files;
}
