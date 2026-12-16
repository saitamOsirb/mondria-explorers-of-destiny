// Local GBA map export: use the existing BPL/BPC/BMA decoder, never ship ROM art.
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {decodeRedGroundBma} from "./extract-red-ground-maps.mjs";
import {renderGroundPixels,encodeGroundPng} from "./ground-background-renderer.mjs";
const SPECIES={25:"PIKACHU",52:"MEOWTH",133:"EEVEE",300:"SKITTY",7:"SQUIRTLE",158:"TOTODILE",258:"MUDKIP",54:"PSYDUCK",4:"CHARMANDER",255:"TORCHIC",155:"CYNDAQUIL",104:"CUBONE",66:"MACHOP",1:"BULBASAUR",152:"CHIKORITA",252:"TREECKO"};
export function accountStoryMapEntries(catalog){
 return Object.entries(SPECIES).flatMap(([species,name])=>["outside","inside"].map(kind=>{
  const id="TEAM_BASE_"+(kind==="inside"?"INSIDE_":"")+name+"_BASIC";
  const map=catalog.maps.find(entry=>entry.id===id);
  if(!map)throw Error("Missing original map catalog entry "+id);
  return {species:Number(species),kind,map};
 }));
}
// The BPC declares animated tile counts by slot, not by array order.
// Load each catalogued BPA into its numbered slot for every map exporter.
export async function readGroundAnimationSlots(map,root,read=readFile){
 const animations=[];
 for(const name of map.bpa){
  const slot=Number(name.at(-1))-1;
  if(!Number.isInteger(slot)||slot<0||slot>3||animations[slot]!==undefined)throw Error("Invalid or duplicate BPA slot "+name);
  const path=join(root,name+".bpa");
  try{animations[slot]=await read(path);}
  catch(error){throw Error("Missing or unreadable BPA "+name+" (slot "+(slot+1)+"): "+path,{cause:error});}
 }
 return animations;
}
export async function exportAccountStoryMaps(reference,putImage){
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 const root=join(reference,"data","map_bg"),missing=[];
 for(const {species,kind,map} of accountStoryMapEntries(catalog)){
  try{
   const [bpl,bpc,bma]=await Promise.all([[map.bpl,"bpl"],[map.bpc,"bpc"],[map.bma,"bma"]].map(([name,ext])=>readFile(join(root,name+"."+ext))));
   const animations=await readGroundAnimationSlots(map,root);
   const rendered=renderGroundPixels(bpl,bpc,bma,decodeRedGroundBma(bma),animations);
   // Original station coordinates must fit; refuse corrupt/partial exports.
   const minW=kind==="inside"?360:420,minH=kind==="inside"?356:388;
   if(rendered.width<minW||rendered.height<minH)throw Error("Unexpected map dimensions");
   await putImage("story-base/"+species+"-"+kind+".webp",encodeGroundPng(rendered.width,rendered.height,rendered.rgba));
  }catch(error){missing.push({id:map.id,message:String(error?.message??error)});}
 }
 missing.push(...await exportAccountDestinationMaps(reference,putImage));
 return missing;
}
export const ACCOUNT_DESTINATION_MAPS=[
 ["THUNDERWAVE_CAVE_ENTRY","thunderwave-entry"],
 ["THUNDERWAVE_CAVE_END","thunderwave-end"],
 ["MT_STEEL_ENTRY","mt-steel-entry"],
 ["MT_STEEL_END","mt-steel-end"]
];
export async function exportAccountDestinationMaps(reference,putImage,entries=ACCOUNT_DESTINATION_MAPS){
 const catalog=JSON.parse(await readFile(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8"));
 const root=join(reference,"data","map_bg"),missing=[];
 for(const [id,name] of entries){
  try{
   const map=catalog.maps.find(entry=>entry.id===id);
   if(!map)throw Error("Missing original map catalog entry "+id);
   const [bpl,bpc,bma]=await Promise.all([[map.bpl,"bpl"],[map.bpc,"bpc"],[map.bma,"bma"]].map(([n,ext])=>readFile(join(root,n+"."+ext))));
   const animations=await readGroundAnimationSlots(map,root);
   const rendered=renderGroundPixels(bpl,bpc,bma,decodeRedGroundBma(bma),animations);
   if(rendered.width<240||rendered.height<160)throw Error("Unexpected map dimensions");
   // GS1 g9 uses the original 120x90-cell square, including x=97.
   if(id==="POKEMON_SQUARE"&&(rendered.width!==960||rendered.height!==720))throw Error("Unexpected Pokémon Square dimensions: "+rendered.width+"x"+rendered.height);
   await putImage("story-maps/"+name+".webp",encodeGroundPng(rendered.width,rendered.height,rendered.rgba));
  }catch(error){missing.push({id,message:String(error?.message??error)});}
 }
 return missing;
}
