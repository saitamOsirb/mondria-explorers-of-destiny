import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {decodeRedGroundBma} from "./extract-red-ground-maps.mjs";
import {renderGroundPixels,encodeGroundPng} from "./ground-background-renderer.mjs";

// The original station is gs178, group 1, sector 0. Read the dialogue
// locally; never copy game text or artwork into the repository.
export function readAwakening(source){
 const script=name=>{
  const block=source.match(new RegExp("static const struct ScriptCommand "+name+"\\[\\]\\s*=\\s*\\{([\\s\\S]*?)\\n\\};"))?.[1];
  if(!block)throw Error("Missing original awakening script "+name);
  return block;
 };
 const station=script("s_gs178_g1_s0_station_sref_script");
 const player=script("s_gs178_g1_s0_lives0_dlg0");
 if(!station.includes("SELECT_MAP(MAP_TINY_WOODS_ENTRY)")||!station.includes("NEXT_DUNGEON(30, SCRIPT_DUNGEON_TINY_WOODS)")||!player.includes("RENAME_ALLY(1)"))
  throw Error("Unexpected original awakening sequence");
 const steps=[];
 let speaker="voice",scene="dark",music=null,arrival=false,firstArrival=false;
 for(const [block,isPlayer] of [[station,false],[player,true]]){
  if(isPlayer){speaker="hero";scene="woods";music=101;}
  for(const line of block.split("\n")){
   if(line.includes("BGM_FADEOUT(60)")&&isPlayer)music=null;
   if(line.includes("BGM_SWITCH(MUS_THERES_TROUBLE)"))music=10;
   if(isPlayer&&line.includes("SELECT_LIVES(-1, 1)")){arrival=true;firstArrival=true;}
   if(line.includes("RENAME_ALLY(1)")){
    if(!steps.length||steps.at(-1).speaker!=="hero")throw Error("Missing hero name prompt");
    steps.at(-1).nameInput=true;continue;
   }
   const direct=line.match(/\b(MSG_ON_BG_AUTO|MSG_NPC|MSG_QUIET)\(([-\d]+),\s*_\("((?:\\.|[^"\\])*)"\)\)/);
   const variant=line.match(/\bVARIANT_DEFAULT\(_\("((?:\\.|[^"\\])*)"\)\)/);
   if(!direct&&!variant)continue;
   if(direct)speaker=direct[1]==="MSG_ON_BG_AUTO"?"narrator":direct[1]==="MSG_QUIET"?"hero":({"-1":"voice",1:"partner",2:"butterfree"}[direct[2]]??"voice");
   else speaker=isPlayer?"partner":"voice";
   const text=JSON.parse('"'+(direct?direct[3]:variant[1])+'"').replaceAll("{CENTER_ALIGN}","").replaceAll("{WAIT_PRESS}","\n\n").trim();
   steps.push({text,speaker,scene,music,butterfree:arrival,arrival:firstArrival});
   firstArrival=false;
  }
 }
 if(steps.filter(s=>s.scene==="dark").length!==10||steps.filter(s=>s.nameInput).length!==1||!steps.some(s=>s.speaker==="butterfree"))
  throw Error("Unexpected awakening message structure");
 return steps;
}
export async function loadAwakening(reference){
 const root=join(reference,"data","map_bg");
 const [source,bpl,bpc,bma]=await Promise.all([
  readFile(join(reference,"src/data/ground/ground_data_d01p01_station.h"),"utf8"),
  ...["D01P01.bpl","D01P01c.bpc","D01P01m.bma"].map(n=>readFile(join(root,n)))
 ]);
 const rendered=renderGroundPixels(bpl,bpc,bma,decodeRedGroundBma(bma));
 // Original camera effect is at (27,23) half-tile coordinates. This is
 // a fixed preview crop, not a simulation of native camera interpolation.
 const width=240,height=160,x=27*8-width/2,y=23*8+4-height/2;
 if(x<0||y<0||x+width>rendered.width||y+height>rendered.height)throw Error("Original woods crop outside map");
 const rgba=Buffer.alloc(width*height*4);
 for(let row=0;row<height;row++){
  const start=((y+row)*rendered.width+x)*4;
  rendered.rgba.copy(rgba,row*width*4,start,start+width*4);
 }
 return {steps:readAwakening(source),png:encodeGroundPng(width,height,rgba),
  fullPng:encodeGroundPng(rendered.width,rendered.height,rendered.rgba),
  art:{fullWidth:rendered.width,fullHeight:rendered.height,width,height,anchorX:x+width/2,anchorY:y+height/2},
  actors:{hero:{x:25*8,y:24*8+4,row:2},partner:{x:29*8,y:24*8+4,row:6},
    butterfree:{x:27*8,y:21*8+4,row:0}},butterfreePath:readButterfreePath(source)};
}
// GS178 sector 1 enters at (9,23), then executes WALK_GRID links 0..7.
export function readButterfreePath(source){
 const block=source.match(/static const struct ScriptCommand s_gs178_g1_s1_lives0_dlg0\[\][\s\S]*?\n\};/)?.[0]??"";
 const ids=[...block.matchAll(/WALK_GRID\(256,\s*(\d+)\)/g)].map(m=>Number(m[1]));
 if(ids.join(",")!=="0,1,2,3,4,5,6,7")throw Error("Unexpected Butterfree path");
 const coords=[{x:9*8,y:23*8+4}];
 for(const id of ids){
  const match=source.match(new RegExp("/\\* link\\s+"+id+" \\*/\\s*\\{\\s*\\{\\s*/\\*x\\*/\\s*(\\d+),\\s*/\\*y\\*/\\s*(\\d+),\\s*/\\*flags\\*/\\s*([^,]+),\\s*([^}]+)\\}"));
  if(!match)throw Error("Missing Butterfree link "+id);
  coords.push({x:Number(match[1])*8+(match[3].includes("CPOS_HALFTILE")?4:0),y:Number(match[2])*8+(match[4].includes("CPOS_HALFTILE")?4:0)});
 }
 return coords;
}
// SpriteCollab uses explicit CopyOf aliases rather than duplicated PNG sheets.
export function resolvePmdAnimation(xml,motion){
 const entries=new Map();
 for(const match of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)){
  const entry=match[1],name=entry.match(/<Name>\s*([A-Za-z0-9_-]+)\s*<\/Name>/)?.[1];
  if(!name||entries.has(name))throw Error("Invalid or duplicate PMD animation name");
  entries.set(name,entry);
 }
 const seen=new Set();let name=motion;
 while(true){
  if(seen.has(name))throw Error("Cyclic PMD animation alias "+motion);seen.add(name);
  const entry=entries.get(name);
  if(!entry){const error=Error("Missing PMD animation "+name);if(name===motion)error.code="ENOENT";throw error;}
  if(!entry.includes("<CopyOf>"))return {name,entry};
  const target=entry.match(/<CopyOf>\s*([A-Za-z0-9_-]+)\s*<\/CopyOf>/)?.[1];
  if(!target)throw Error("Invalid PMD animation alias "+name);
  name=target;
 }
}
export async function loadAwakeningSprite(assets,id,motion="Idle"){
 if(!["Idle","Walk","Attack","Hurt","Faint","Sleep"].includes(motion))throw Error("Unsupported animation "+motion);
 const folder=join(assets,"Sprite",String(id).padStart(4,"0"));
 const xml=await readFile(join(folder,"AnimData.xml"),"utf8");
 const {name:sourceMotion,entry}=resolvePmdAnimation(xml,motion);
 const field=tag=>Number(entry?.match(new RegExp("<"+tag+">(\\d+)</"+tag+">"))?.[1]);
 const width=field("FrameWidth"),height=field("FrameHeight");
 const png=await readFile(join(folder,sourceMotion+"-Anim.png"));
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>256||height>256||png.length<24||png.length>16*1024*1024||png.toString("ascii",12,16)!=="IHDR")throw Error("Invalid local "+motion+" sprite "+id);
 const sheetWidth=png.readUInt32BE(16),sheetHeight=png.readUInt32BE(20);
 if(sheetWidth%width||sheetHeight%height||![1,8].includes(sheetHeight/height))throw Error("Misaligned local Idle sprite "+id);
 const frames=sheetWidth/width;
 let shadowPng=null;
 try{const candidate=await readFile(join(folder,sourceMotion+"-Shadow.png"));if(candidate.length>=24&&candidate.length<=16*1024*1024&&candidate.toString("ascii",12,16)==="IHDR"&&candidate.readUInt32BE(16)===sheetWidth&&candidate.readUInt32BE(20)===sheetHeight)shadowPng=candidate;}catch{/* Optional original shadow anchor sheet. */}
 const durations=[...(entry??"").matchAll(/<Duration>(\d+)<\/Duration>/g)].map(m=>Number(m[1]));
 return {png,shadowPng,hasShadow:Boolean(shadowPng),sourceMotion,width,height,sheetWidth,sheetHeight,durations:durations.length===frames&&durations.every(n=>n>0)?durations:[...Array(frames)].map(()=>8)};
}
