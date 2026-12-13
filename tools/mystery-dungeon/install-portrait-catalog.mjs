// Full PMD portrait catalog; local source or pinned public SpriteCollab checkout.
import {readdir,readFile,writeFile,mkdir,mkdtemp,rename,rm,stat,copyFile,cp} from "node:fs/promises";
import {join,resolve,dirname,relative,sep,isAbsolute} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {imageArgs,runConversion,assetMetadata} from "../assets/media-profiles.mjs";
const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,"../..");
const target=join(repo,"client/public/dungeon/portraits");
export const UPSTREAM=Object.freeze({repository:"https://github.com/PMDCollab/SpriteCollab",revision:"1ba5fbb107f61b1b099915313bea08bbf5a04957",portraits:48392,creditFiles:3734});
const numeric=/^\d{4}$/, expression=/^[A-Za-z][A-Za-z0-9_^-]*\.png$/i;
const isDir=async path=>{try{return (await stat(path)).isDirectory();}catch(e){if(["ENOENT","ENOTDIR"].includes(e.code))return false;throw e;}};
async function portraitRoot(assets){
 for(const path of [join(assets,"Portrait"),join(assets,"portrait")])if(await isDir(path))return path;
 // Also accept a directly selected portrait directory, independent of Sprite.
 if(/^portrait$/i.test(assets.split(/[\\/]/).at(-1))&&await isDir(assets))return assets;
 throw Error("Expected Portrait/ or portrait/ at "+assets);
}
async function walk(root,parts=[]){
 const images=[],credits=[];
 for(const e of (await readdir(join(root,...parts),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(e.isSymbolicLink())continue;
  if(e.isDirectory()&&numeric.test(e.name)){const sub=await walk(root,[...parts,e.name]);images.push(...sub.images);credits.push(...sub.credits);}
  else if(parts.length&&e.isFile()){
   if(expression.test(e.name))images.push([...parts,e.name].join("/"));
   else if(e.name==="credits.txt")credits.push([...parts,e.name].join("/"));
   else if(/\.png$/i.test(e.name))throw Error("Unsupported portrait filename: "+[...parts,e.name].join("/"));
  }
 }
 return {images,credits};
}
export async function discoverPortraits(assets){return (await walk(await portraitRoot(resolve(assets)))).images;}
export function validatePortraitPng(data,name){
 if(data.length<24||data.toString("hex",0,8)!=="89504e470d0a1a0a"||data.toString("ascii",12,16)!=="IHDR"||data.readUInt32BE(16)!==40||data.readUInt32BE(20)!==40)throw Error("Expected original 40x40 portrait: "+name);
}
function command(exe,args,{cwd=repo,quiet=false}={}){
 const result=spawnSync(exe,args,{cwd,encoding:"utf8",stdio:quiet?["ignore","pipe","pipe"]:"inherit",windowsHide:true});
 if(result.error||result.status!==0)throw Error(result.error?.message||result.stderr?.trim()||exe+" "+args[0]+" failed ("+result.status+")");
 return result.stdout?.trim()??"";
}
function git(args,cwd=repo,quiet=false){return command("git",args,{cwd,quiet});}
export async function fetchPortraitSource(){
 const cache=join(here,"reference","spritecollab-portraits-"+UPSTREAM.revision);
 if(await isDir(cache)){
  if(git(["rev-parse","HEAD"],cache,true)!==UPSTREAM.revision||git(["status","--porcelain"],cache,true))throw Error("Cached SpriteCollab source is modified: "+cache);
  return cache;
 }
 await mkdir(dirname(cache),{recursive:true});
 const stage=await mkdtemp(join(dirname(cache),".portrait-source-"));
 try{
  git(["init","--quiet"],stage);git(["remote","add","origin",UPSTREAM.repository+".git"],stage);
  git(["sparse-checkout","init","--cone"],stage);
  git(["sparse-checkout","set","portrait","license_history"],stage);
  git(["fetch","--depth=1","--filter=blob:none","origin",UPSTREAM.revision],stage);
  git(["checkout","--detach","FETCH_HEAD"],stage);
  if(git(["rev-parse","HEAD"],stage,true)!==UPSTREAM.revision)throw Error("Unexpected source revision");
  await rename(stage,cache);return cache;
 }finally{await rm(stage,{recursive:true,force:true});}
}
export async function installPortraitCatalog(assets,{destination=target,ffmpeg=process.env.FFMPEG||"ffmpeg",convert=runConversion,upstream=false,batch=false,progress=false}={}){
 assets=resolve(assets);destination=resolve(destination);
 const source=await portraitRoot(assets),rel=relative(source,destination),reverse=relative(destination,source);
 const inside=p=>p===""||(!isAbsolute(p)&&p!==".."&&!p.startsWith(".."+sep));
 if(inside(rel)||inside(reverse))throw Error("Destination must not overlap source portraits");
 const {images:paths,credits}=await walk(source);if(!paths.length)throw Error("No portrait PNGs found in "+source);
 if(upstream&&(paths.length!==UPSTREAM.portraits||credits.length!==UPSTREAM.creditFiles))throw Error("Incomplete pinned catalog: "+paths.length+" portraits, "+credits.length+" credits files");
 const outputs=new Set();
 for(const path of paths){const key=path.replace(/\.png$/i,".webp").toLowerCase();if(outputs.has(key))throw Error("Duplicate portrait output: "+path);outputs.add(key);}
 await mkdir(dirname(destination),{recursive:true});
 const stage=await mkdtemp(join(dirname(destination),".portrait-stage-")),backup=stage+"-backup";
 let backed=false,published=false;
 try{
  if(batch){
   const list=join(stage,".input-list.json");await writeFile(list,JSON.stringify(paths));
   command(process.env.PYTHON||"python",[join(here,"convert-portrait-catalog.py"),source,stage,list]);
   await rm(list);
  }
  const entries=[],species=new Set(),forms=new Set();let bytes=0;
  for(const path of paths){
   const input=join(source,...path.split("/")),name=path.replace(/\.png$/i,".webp"),out=join(stage,...name.split("/"));
   if(!batch){validatePortraitPng(await readFile(input),path);await mkdir(dirname(out),{recursive:true});convert(imageArgs(input,out),ffmpeg);}
   const data=await readFile(out);
   if(data.toString("ascii",0,4)!=="RIFF"||data.toString("ascii",8,12)!=="WEBP")throw Error("Invalid converted WebP: "+name);
   const meta=await assetMetadata(out);bytes+=meta.bytes;
   const parts=name.split("/");species.add(parts[0]);forms.add(parts.slice(0,-1).join("/"));
   entries.push({path:name,...meta});
   if(progress&&entries.length%1000===0)console.log("Verified "+entries.length+"/"+paths.length+" portraits");
  }
  for(const name of credits){const out=join(stage,...name.split("/"));await mkdir(dirname(out),{recursive:true});await copyFile(join(source,...name.split("/")),out);}
  if(upstream){
   for(const name of ["LICENSE.md","README.md","credit_names.txt","spritebot_credits.txt"])await copyFile(join(assets,name),join(stage,name));
   await cp(join(assets,"license_history"),join(stage,"license_history"),{recursive:true});
   await writeFile(join(stage,"SOURCE.md"),"# Portrait source\n\n"+UPSTREAM.repository+"/tree/"+UPSTREAM.revision+"/portrait\n\nOriginal contributor credits are retained beside each set and in the root credits files. Technical change: PNG converted to lossless WebP at original 40x40 size. See LICENSE.md (CC BY-NC 4.0); underlying Pokémon/official art rights are not granted by the contributor license.\n");
  }
  const normal=new Set(entries.filter(e=>e.path.endsWith("/Normal.webp")).map(e=>e.path.slice(0,-12)));
  const report={version:2,source:upstream?UPSTREAM.repository:"owner-local-PMDO",revision:upstream?UPSTREAM.revision:null,format:"WebP lossless 40x40",species:species.size,forms:forms.size,portraits:entries.length,creditFiles:credits.length,bytes,missingNormal:[...forms].filter(f=>!normal.has(f)),entries};
  await writeFile(join(stage,"manifest.json"),JSON.stringify(report,null,2)+"\n");
  try{await rename(destination,backup);backed=true;}catch(e){if(e.code!=="ENOENT")throw e;}
  try{await rename(stage,destination);published=true;}catch(e){if(backed){await rename(backup,destination);backed=false;}throw e;}
  if(backed)await rm(backup,{recursive:true,force:true});
  const {entries:_,...summary}=report;return summary;
 }finally{if(!published)await rm(stage,{recursive:true,force:true});}
}
function checkPublishBranch(){
 if(git(["branch","--show-current"],repo,true)!=="main")throw Error("Publication requires main");
 const remote=git(["remote","get-url","origin"],repo,true).replace(/\.git$/,"");
 if(!/^(https:\/\/github\.com\/|git@github\.com:)saitamOsirb\/mondria-explorers-of-destiny$/i.test(remote))throw Error("Unexpected origin: "+remote);
 if(git(["diff","--cached","--name-only"],repo,true))throw Error("Index contains other staged changes; commit or unstage them before publication");
 git(["fetch","origin","main"],repo);
 if(git(["rev-parse","HEAD"],repo,true)!==git(["rev-parse","FETCH_HEAD"],repo,true))throw Error("Local main differs from origin/main; update with git pull --ff-only origin main");
}
function publishCatalog(report){
 if(report.revision!==UPSTREAM.revision||report.portraits!==UPSTREAM.portraits||report.creditFiles!==UPSTREAM.creditFiles)throw Error("Only a complete pinned source catalog can be published");
 checkPublishBranch();
 const path="client/public/dungeon/portraits";
 git(["add","-f","--",path]);
 if(!git(["diff","--cached","--name-only"],repo,true)){console.log("Catalog already committed.");return;}
 git(["commit","-m","Add complete optimized SpriteCollab portrait catalog with attribution","--only","--",path]);
 git(["push","origin","main"]);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),at=args.indexOf("--assets"),publish=args.includes("--publish");
 if(at>=0&&(!args[at+1]||args[at+1].startsWith("--")))throw Error("Missing --assets path");
 const explicit=at>=0?args[at+1]:args.find(x=>!x.startsWith("--"))||(!publish?process.env.MONDRIA_PMD_ASSETS:undefined);
 if(publish&&explicit)throw Error("Use the pinned public source for publication; local asset provenance is not verified.");
 if(publish&&args.includes("--ffmpeg"))throw Error("Publication requires the batch encoder with RGBA verification.");
 if(publish)checkPublishBranch();
 const assets=explicit||await fetchPortraitSource();
 const summary=await installPortraitCatalog(assets,{upstream:!explicit,batch:!args.includes("--ffmpeg"),progress:true});
 console.log(JSON.stringify(summary,null,2));
 if(publish)publishCatalog(summary);
}
