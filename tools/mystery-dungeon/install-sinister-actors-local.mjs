// Install only PMD story actors needed by the next chapter. Preserve saves,
// native maps and audio. Reuse the pinned and hash-checked acquisition path.
import {join,dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {ensureSource,REVISION,FILES} from "./install-wigglytuff-local.mjs";
import {loadAwakeningSprite} from "./red-awakening.mjs";
export const SPECIES=[10,23,94,279,308];
const license=FILES.find(f=>f[0]==="LICENSE.md");
const paths=id=>{
 const dir=String(id).padStart(4,"0");
 return ["AnimData.xml","Idle-Anim.png","Idle-Shadow.png","Walk-Anim.png","Walk-Shadow.png","credits.txt"].map(name=>["sprite/"+dir+"/"+name,"Sprite/"+dir+"/"+name]);
};
export function verifyActorFiles(files){
 const expected=[...SPECIES.flatMap(paths),license.slice(0,2)];
 if(!Array.isArray(files)||files.length!==expected.length)throw Error("Incomplete story actor manifest");
 const byPath=new Map(files.map(row=>[row[0],row]));
 for(const [source,target] of expected){
  const row=byPath.get(source);
  if(!row||row.length!==3||row[1]!==target||!/^[a-f0-9]{40}$/.test(row[2]))throw Error("Invalid pinned sprite: "+source);
  if(source==="LICENSE.md"&&row[2]!==license[2])throw Error("Unexpected license");
 }
 return files;
}
export async function discoverActorFiles(download=fetch){
 const files=[];
 for(const id of SPECIES){
  const dir=String(id).padStart(4,"0");
  const response=await download("https://api.github.com/repos/PMDCollab/SpriteCollab/contents/sprite/"+dir+"?ref="+REVISION,{headers:{Accept:"application/vnd.github+json"},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("Pinned PMD "+dir+": HTTP "+response.status);
  const rows=await response.json();if(!Array.isArray(rows))throw Error("Invalid listing "+dir);
  for(const [source,target] of paths(id)){
   const row=rows.find(x=>x.type==="file"&&x.path===source);
   if(!row||row.size<1||row.size>2*1024*1024)throw Error("Missing or oversized story resource: "+source);
   files.push([source,target,row.sha]);
  }
 }
 return verifyActorFiles([...files,license]);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const here=dirname(fileURLToPath(import.meta.url)),root=join(here,"local-rom-assets","spritecollab-sinister-story-"+REVISION.slice(0,8));
 let files;
 try{
  const saved=JSON.parse(await readFile(join(root,"SOURCE.json"),"utf8"));
  if(saved.revision!==REVISION)throw Error("Unexpected SpriteCollab revision");
  files=verifyActorFiles(saved.files);
 }catch(error){if(error.code!=="ENOENT")throw error;files=await discoverActorFiles();}
 await ensureSource(root,{files,check:async path=>{
  for(const id of SPECIES)for(const motion of ["Idle","Walk"]){
   const sheet=await loadAwakeningSprite(path,id,motion);
   if(!sheet.width||!sheet.height||!sheet.durations?.length||sheet.sheetWidth!==sheet.width*sheet.durations.length||![1,8].includes(sheet.sheetHeight/sheet.height)||!sheet.hasShadow)throw Error("Invalid PMD "+id+" "+motion);
  }
 }});
 const result=spawnSync(process.execPath,[join(here,"repair-explorers-story-assets.mjs"),"--repair-story-actors","--species",SPECIES.join(","),"--assets",root],{stdio:"inherit"});
 if(result.error||result.status!==0)throw Error("Story actor installation failed");
 console.log("Verified local PMD story actors "+SPECIES.join(",")+".");
}
