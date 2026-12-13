#!/usr/bin/env node
/** Local asset library; no downloads, source modification or publication. */
import { constants } from "node:fs";
import { copyFile, mkdir, readdir, lstat, realpath, readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { dirname, join, resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { installPmdoLocal } from "./install-pmdo-local.mjs";

export const PMDO_FOLDERS = ["Beam","BG","font","Icon","Item","Object","Particle","Portrait","Sprite","Tile","TileDtef"];
const METADATA = ["added_nodes.txt","custom_transfer.json","spritebot_credits.txt","transfer.json"];
const inside = (root, path) => {
  const rel = relative(root,path);
  return rel === "" || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".."+sep));
};
async function info(path) {
  try { return await lstat(path); } catch(e) { if(e.code==="ENOENT") return null; throw e; }
}
async function hash(path) {
  const h=createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest("hex");
}
async function safeDir(path) {
  const current=await info(path);
  if(current) {
    if(!current.isDirectory() || current.isSymbolicLink()) throw Error("Unsafe directory: "+path);
    return;
  }
  const parent=dirname(path);
  if(parent!==path) await safeDir(parent);
  await mkdir(path);
}
export async function organizePmdo(source, target, {dryRun=false}={}) {
  const original=await realpath(resolve(source));
  if(!(await lstat(original)).isDirectory()) throw Error("Expected a PMDO source directory");
  const destination=resolve(target ?? join(dirname(original),"mistery_dungeon"));
  if(inside(original,destination)||inside(destination,original)) throw Error("Source and destination must be separate");
  // Prevent a junction/symlink in any existing destination ancestor from aliasing the source.
  let ancestor=destination;
  while(!(await info(ancestor))) { const next=dirname(ancestor); if(next===ancestor) break; ancestor=next; }
  const physical=resolve(await realpath(ancestor),relative(ancestor,destination));
  if(inside(original,physical)||inside(physical,original)) throw Error("Destination aliases the source");
  const report={schemaVersion:1,source:original,destination, dryRun, folders:{}, metadata:{}, missing:[], conflicts:[], skipped:[], total:{copied:0,identical:0,planned:0,bytesCopied:0}};
  const allowed=new Set([".png",".webp",".jpg",".jpeg",".gif",".xml",".json",".txt",".csv",".ttf",".otf",".wav",".ogg",".mp3",".flac"]);
  const ensure=async(path)=>{ if(!dryRun) await safeDir(path); else {
    // Dry runs never create directories; still reject existing non-directories/symlinks.
    for(let p=path; inside(destination,p);p=dirname(p)){
      const s=await info(p);if(s&&(!s.isDirectory()||s.isSymbolicLink()))throw Error("Unsafe directory: "+p);
      if(p===destination)break;
    }
  }};
  async function file(src,dst,record) {
    const s=await lstat(src);
    const rel=relative(original,src).split(sep).join("/");
    if(!s.isFile()||s.isSymbolicLink()) {report.skipped.push(rel);return;}
    const suffix=src.slice(src.lastIndexOf(".")).toLowerCase();
    if(!allowed.has(suffix)){report.skipped.push(rel);return;}
    record.files++;record.bytes+=s.size;
    await ensure(dirname(dst));
    const existing=await info(dst);
    if(existing) {
      if(!existing.isFile()||existing.isSymbolicLink()) throw Error("Unsafe destination: "+dst);
      if(existing.size===s.size && await hash(src)===await hash(dst)){report.total.identical++;return;}
      report.conflicts.push(rel);return;
    }
    if(dryRun){report.total.planned++;return;}
    await copyFile(src,dst,constants.COPYFILE_EXCL);
    report.total.copied++;report.total.bytesCopied+=s.size;
  }
  async function directory(src,dst,record) {
    await ensure(dst);
    const entries=await readdir(src,{withFileTypes:true});
    for(const e of entries.sort((a,b)=>a.name.localeCompare(b.name))){
      const from=join(src,e.name), to=join(dst,e.name);
      if(e.isSymbolicLink()) {report.skipped.push(relative(original,from));continue;}
      if(e.isDirectory()) await directory(from,to,record);
      else await file(from,to,record);
    }
  }
  for(const name of PMDO_FOLDERS){
    const src=join(original,name), s=await info(src);
    if(!s){report.missing.push(name);continue;}
    if(!s.isDirectory()||s.isSymbolicLink())throw Error("Unsafe source folder: "+name);
    const record={files:0,bytes:0};report.folders[name]=record;
    await directory(src,join(destination,"pmdo",name),record);
  }
  if(!Object.keys(report.folders).length)throw Error("No recognized PMDO resource folders");
  for(const name of METADATA){
    const src=join(original,name);if(!(await info(src))){report.missing.push(name);continue;}
    const record={files:0,bytes:0};report.metadata[name]=record;
    await file(src,join(destination,"pmdo","metadata",name),record);
  }
  for(const path of ["gba/maps","gba/events","gba/audio","runtime/story","runtime/missions","manifests"]){
    await ensure(join(destination,path));
  }
  // Keep the inventory and contributor contacts outside client/public.
  if(!dryRun){
    const out=join(destination,"manifests","inventory.json");
    const existing=await info(out);
    if(existing&&(!existing.isFile()||existing.isSymbolicLink()))throw Error("Unsafe inventory file");
    const temp=join(dirname(out),"inventory."+process.pid+".json");
    await writeFile(temp,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
    await rename(temp,out);
  }
  return report;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    let source,target,dryRun=false,ground=false;
    const args=process.argv.slice(2);
    for(let i=0;i<args.length;i++){
      const arg=args[i];
      if(arg==="--source"||arg==="--target"){
        const value=args[++i];if(!value||value.startsWith("--"))throw Error("Missing path for "+arg);
        if(arg==="--source")source=value;else target=value;
      }else if(arg==="--dry-run")dryRun=true;
      else if(arg==="--install-ground")ground=true;
      else throw Error("Unknown argument: "+arg);
    }
    if(!source)throw Error("Usage: pnpm dungeon:resources --source <PMDO folder> [--target <library>] [--dry-run] [--install-ground]");
    if(dryRun&&ground)throw Error("Dry run cannot install ground maps");
    const report=await organizePmdo(source,target,{dryRun});
    console.log(JSON.stringify(report,null,2));
    if(report.conflicts.length){console.error("Conflicting files preserved; resolve them before installing.");process.exitCode=1;}
    else if(ground){
      const result=installPmdoLocal(report.destination,undefined,{upgrade:true});
      console.log(JSON.stringify(result,null,2));
    }
  }catch(error){console.error(String(error));process.exitCode=1;}
}
