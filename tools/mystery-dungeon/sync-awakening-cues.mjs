// Add locally available, source-identified cues without re-encoding the game art.
// The installed quiz and manifest are updated together. No original ROM is copied.
import {readFile,writeFile,mkdir,mkdtemp,rename,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {exportAwakeningAudio} from "./export-awakening-audio.mjs";
import {AWAKENING_CUES,supportsAwakeningTimeline} from "../../client/public/dungeon-runtime/awakening-timeline.mjs";
const root=fileURLToPath(new URL("../../client/public/dungeon/awakening/",import.meta.url));
const args=process.argv.slice(2);
if(args.length>1)throw Error("Usage: npm run gba:awakening:cues -- <numbered WAV folder>");
const audio=args[0]?resolve(args[0]):process.env.MONDRIA_PMD_AUDIO;
const webmFolder=process.env.MONDRIA_PMD_AUDIO_WEBM??fileURLToPath(new URL("./local-rom-assets/intro-audio-webm/",import.meta.url));
const manifestPath=join(root,"manifest.json"),quizPath=join(root,"quiz.json");
const oldManifest=await readFile(manifestPath),oldQuiz=await readFile(quizPath);
const manifest=JSON.parse(oldManifest),quiz=JSON.parse(oldQuiz);
const metadata=data=>({bytes:data.length,sha256:createHash("sha256").update(data).digest("hex")});
const matches=(data,meta)=>meta?.bytes===data.length&&meta?.sha256===metadata(data).sha256;
if(manifest.version!==1||!matches(oldQuiz,manifest.files?.["quiz.json"])||!supportsAwakeningTimeline(quiz))throw Error("Installed awakening package differs from its manifest or uses a different script layout.");
const stage=await mkdtemp(join(root,".cues-"));
const converted=new Map(),changes=[],installed=[];
async function stageChange(name,data,original){
 const file=join(stage,"changes",name);await mkdir(join(file,".."),{recursive:true});
 await writeFile(file,data,{flag:"wx"});changes.push({name,file,original});
}
try{
 const report=await exportAwakeningAudio({audio,webmFolder,stage,ids:AWAKENING_CUES,ffmpeg:process.env.FFMPEG||"ffmpeg",put:async(name,data)=>converted.set(name,data)});
 for(const [name,data] of converted){
  const dest=join(root,name);let existing=null;
  try{existing=await readFile(dest);}catch(error){if(error.code!=="ENOENT")throw error;}
  if(existing&&!matches(existing,manifest.files[name]))throw Error("Local file differs from manifest: "+name);
  if(!existing){await stageChange(name,data,null);manifest.files[name]=metadata(data);}
  const id=Number(name.match(/^audio\/(\d+)\.webm$/)[1]);
  quiz.audioFormats[id]=[...new Set([...(quiz.audioFormats[id]??[]),"webm"])];
 }
 const nextQuiz=Buffer.from(JSON.stringify(quiz));manifest.files["quiz.json"]=metadata(nextQuiz);
 await stageChange("quiz.json",nextQuiz,oldQuiz);
 await stageChange("manifest.json",Buffer.from(JSON.stringify(manifest,null,2)),oldManifest);
 for(const e of changes){const dest=join(root,e.name);await mkdir(join(dest,".."),{recursive:true});await rename(e.file,dest);installed.push(e);}
 console.log(JSON.stringify({installed:changes.filter(e=>e.name.startsWith("audio/")).map(e=>e.name),available:AWAKENING_CUES.filter(id=>quiz.audioFormats[id]?.length),missingSource:report.missing,note:"Original source IDs; waveform, duration and cue synchronization still require ROM comparison."},null,2));
}catch(error){
 for(const e of installed.reverse()){const dest=join(root,e.name);if(e.original)await writeFile(dest,e.original);else await rm(dest,{force:true});}
 throw error;
}finally{await rm(stage,{recursive:true,force:true});}
