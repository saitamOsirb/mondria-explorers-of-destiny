// Compile a stage-specific DTEF sheet from the user's local original resources.
// Never download ROMs, mutate source files or silently substitute other terrain.
import {readFile,readdir,stat} from "node:fs/promises";
import {join,resolve} from "node:path";
import {homedir} from "node:os";
import {STAGE_RUNS,checkRom,findDungeonArchive,renderTileset,encodePng,readRomFromZip} from "./import-red-rescue-gba.mjs";

const PNG_MAGIC=Buffer.from("89504e470d0a1a0a","hex");
export function validateStageAtlas(png,label){
 if(png.length<33||!png.subarray(0,8).equals(PNG_MAGIC)||png.toString("ascii",12,16)!=="IHDR"||png.readUInt32BE(16)!==432||png.readUInt32BE(20)!==192)
  throw Error("Invalid DTEF atlas (expected 432x192): "+label);
 return png;
}
async function readOptional(path){
 try{return await readFile(path);}catch(e){if(["ENOENT","ENOTDIR"].includes(e.code))return null;throw e;}
}
export function compileGbaStageAtlas(raw,id){
 const rom=raw.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(raw):raw;
 checkRom(rom);
 return encodePng(renderTileset(rom,findDungeonArchive(rom),id,0));
}
export function stageAtlasCandidates(repo,stage,id){
 return [
  join(repo,"client/public/dungeon/gba/local-stages",stage,"tileset_0.png"),
  join(repo,"client/public/dungeon/gba/local-tilesets",String(id),"tileset_0.png"),
  join(repo,"tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/dungeon-atlases",String(id),"tileset_0.png")
 ];
}
async function discoverRomCandidates(repo,home){
 const roots=[join(repo,"tools/mystery-dungeon/local-rom-assets"),join(repo,"../public/dungeon"),join(repo,"../ROMs"),join(home,"Downloads"),join(home,"ROMs")];
 const result=[];
 for(const root of roots){
  let entries;try{entries=await readdir(root,{withFileTypes:true});}catch(e){if(["ENOENT","ENOTDIR"].includes(e.code))continue;throw e;}
  for(const e of entries){
   if(!e.isFile()||!/\.(gba|zip)$/i.test(e.name)||!/(red.rescue|rescate.rojo|mystery.dungeon|mistery.dungeon|pmd.red|pmd.?rojo|B24[PE])/i.test(e.name))continue;
   result.push(join(root,e.name));
  }
 }
 return [...new Set(result)].sort();
}
export async function resolveStageAtlas({repo,stage,atlas,rom,home=homedir(),compile=compileGbaStageAtlas}){
 const runs=STAGE_RUNS[stage];
 if(!runs||runs.length!==1)throw Error("A single verified terrain ID is required for "+stage);
 const id=runs[0][0];
 if(atlas){
  const source=resolve(atlas);
  return {png:validateStageAtlas(await readFile(source),source),source,mode:"explicit-atlas",id};
 }
 if(rom){
  const source=resolve(rom);
  return {png:validateStageAtlas(await compile(await readFile(source),id),source),source,mode:"compiled-rom",id};
 }
 for(const source of stageAtlasCandidates(repo,stage,id)){
  const png=await readOptional(source);
  if(png)return {png:validateStageAtlas(png,source),source,mode:"reused-atlas",id};
 }
 const rejected=[];
 for(const source of await discoverRomCandidates(repo,home)){
  try{
   // Avoid reading unrelated, oversized archives into memory.
   const size=(await stat(source)).size;
   if(size<32||size>64*1024*1024)continue;
   const png=validateStageAtlas(await compile(await readFile(source),id),source);
   return {png,source,mode:"compiled-rom",id};
  }catch(e){rejected.push(source+": "+e.message);}
 }
 throw Error("Original terrain "+id+" for "+stage+" could not be compiled. No valid local atlas or Red Rescue Team GBA source. Supply --rom <your .gba/.zip> or MONDRIA_PMD_ROM. Checked: "+stageAtlasCandidates(repo,stage,id).join("; ")+(rejected.length?" | Rejected: "+rejected.join("; "):""));
}
