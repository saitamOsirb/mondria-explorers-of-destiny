// Publish only audited owner-local media, never original assets to Git.
import {readFile,writeFile,mkdir,rename,rm} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const root=fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/",import.meta.url));
const publicRoot=fileURLToPath(new URL("../../client/public/dungeon/",import.meta.url));
async function install(folder,audit,valid){
 let report;
 try{report=JSON.parse(await readFile(join(root,folder,audit),"utf8"));}catch(e){if(e.code==="ENOENT")return {installed:0,missingAudit:true};throw e;}
 if(report.version!==1||!Array.isArray(report.available))throw Error("Invalid "+audit);
 const names=new Set();
 const assets=[];
 for(const entry of report.available){
  if(!valid(entry)||names.has(entry.name))throw Error("Invalid asset entry "+entry.name);
  names.add(entry.name);
  const data=await readFile(join(root,folder,entry.name));
  if(!data.length||data.length>32*1024*1024)throw Error("Invalid asset size "+entry.name);
  if(entry.name.endsWith(".ogg")&&data.toString("ascii",0,4)!=="OggS"||entry.name.endsWith(".webp")&&(data.toString("ascii",0,4)!=="RIFF"||data.toString("ascii",8,12)!=="WEBP"))throw Error("Invalid media "+entry.name);
  assets.push({name:entry.name,data,sha256:createHash("sha256").update(data).digest("hex")});
 }
 const out=join(publicRoot,folder);
 await mkdir(out,{recursive:true});
 for(const a of assets){
  const target=join(out,a.name),tmp=target+".tmp";
  try{await writeFile(tmp,a.data);await rename(tmp,target);}finally{await rm(tmp,{force:true});}
 }
 await writeFile(join(out,"installed.json"),JSON.stringify({version:1,assets:assets.map(({name,sha256})=>({name,sha256}))}));
 return {installed:assets.length};
}
console.log(JSON.stringify({
 audio:await install("reunion-audio","reunion-audio-audit.json",e=>[103,470,457,450].includes(e.id)&&e.name===e.id+".ogg"),
 portraits:await install("reunion-portraits","reunion-portrait-audit.json",e=>Number.isInteger(e.id)&&e.id>0&&e.id<=386&&["Normal","Happy","Worried","Determined"].includes(e.emotion)&&e.name===e.id+"-"+e.emotion+".webp")
},null,2));
