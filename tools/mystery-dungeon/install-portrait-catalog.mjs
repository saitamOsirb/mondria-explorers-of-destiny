// Full owner-local PMDO portrait catalog; never modify the source or awakening package.
import {readdir,readFile,writeFile,mkdir,mkdtemp,rename,rm} from "node:fs/promises";
import {join,resolve,dirname,relative,sep,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";
import {imageArgs,runConversion,assetMetadata} from "../assets/media-profiles.mjs";
import {resolvePmdoActorSource} from "./local-story-resource-source.mjs";
const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,"../..");
const target=join(repo,"client/public/dungeon/portraits");
const numeric=/^\d{4}$/, expression=/^[A-Za-z][A-Za-z0-9_-]*\.png$/i;
async function walk(root,parts=[]){
 const found=[];
 for(const e of (await readdir(join(root,...parts),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(e.isSymbolicLink())continue;
  if(e.isDirectory()&&numeric.test(e.name))found.push(...await walk(root,[...parts,e.name]));
  else if(parts.length&&e.isFile()&&expression.test(e.name))found.push([...parts,e.name].join("/"));
 }
 return found;
}
export async function discoverPortraits(assets){return walk(join(assets,"Portrait"));}
export function validatePortraitPng(data,name){
 if(data.length<24||data.toString("hex",0,8)!=="89504e470d0a1a0a"||data.toString("ascii",12,16)!=="IHDR"||data.readUInt32BE(16)!==40||data.readUInt32BE(20)!==40)throw Error("Expected original 40x40 portrait: "+name);
}
export async function installPortraitCatalog(assets,{destination=target,ffmpeg=process.env.FFMPEG||"ffmpeg",convert=runConversion}={}){
 assets=resolve(assets);destination=resolve(destination);
 const source=join(assets,"Portrait"),rel=relative(source,destination),reverse=relative(destination,source);
 const inside=p=>p===""||(!isAbsolute(p)&&p!==".."&&!p.startsWith(".."+sep));
 if(inside(rel)||inside(reverse))throw Error("Destination must not overlap source portraits");
 const paths=await discoverPortraits(assets);if(!paths.length)throw Error("No portrait PNGs found in "+source);
 const outputs=new Set();
 for(const path of paths){const key=path.replace(/\.png$/i,".webp").toLowerCase();if(outputs.has(key))throw Error("Duplicate portrait output: "+path);outputs.add(key);}
 await mkdir(dirname(destination),{recursive:true});
 const stage=await mkdtemp(join(dirname(destination),".portrait-stage-")),backup=stage+"-backup";
 let backed=false,published=false;
 try{
  const entries=[],species=new Set(),forms=new Set();let bytes=0;
  for(const path of paths){
   const input=join(source,...path.split("/"));validatePortraitPng(await readFile(input),path);
   const name=path.replace(/\.png$/i,".webp"),out=join(stage,...name.split("/"));
   await mkdir(dirname(out),{recursive:true});
   convert(imageArgs(input,out),ffmpeg);
   const data=await readFile(out);
   if(data.toString("ascii",0,4)!=="RIFF"||data.toString("ascii",8,12)!=="WEBP")throw Error("Invalid converted WebP: "+name);
   const meta=await assetMetadata(out);bytes+=meta.bytes;
   const parts=name.split("/");species.add(parts[0]);forms.add(parts.slice(0,-1).join("/"));
   entries.push({path:name,...meta});
  }
  const normal=new Set(entries.filter(e=>e.path.endsWith("/Normal.webp")).map(e=>e.path.slice(0,-12)));
  const report={version:1,source:"owner-local-PMDO",format:"WebP lossless 40x40",species:species.size,forms:forms.size,portraits:entries.length,bytes,missingNormal:[...forms].filter(f=>!normal.has(f)),entries};
  await writeFile(join(stage,"manifest.json"),JSON.stringify(report,null,2)+"\n");
  try{await rename(destination,backup);backed=true;}catch(e){if(e.code!=="ENOENT")throw e;}
  try{await rename(stage,destination);published=true;}catch(e){if(backed){await rename(backup,destination);backed=false;}throw e;}
  if(backed)await rm(backup,{recursive:true,force:true});
  const {entries:_,...summary}=report;return summary;
 }finally{if(!published)await rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),at=args.indexOf("--assets");
 if(at>=0&&!args[at+1])throw Error("Missing --assets path");
 const explicit=at>=0?args[at+1]:args[0]||process.env.MONDRIA_PMD_ASSETS;
 const assets=explicit||await resolvePmdoActorSource(repo,1);
 console.log(JSON.stringify(await installPortraitCatalog(assets),null,2));
}
