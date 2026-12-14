#!/usr/bin/env node
/**
 * Private PMD Red Rescue GBA Pokémon actor extractor.
 * Decodes the monster SIRO pose/4bpp fragments and native movement sequence.
 * Uses the same ROM structures as the community PMD decompilation.
 * No ROM-derived assets are committed; output is local and ignored by Git.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, join, relative, isAbsolute, sep, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRom, readRomFromZip } from "./import-red-rescue-gba.mjs";
import { encodeGroundPng } from "./ground-background-renderer.mjs";
const CATALOG = JSON.parse(readFileSync(new URL("./monster-pose-catalog.json", import.meta.url), "utf8"));

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUTPUT = join(REPO, "tools/mystery-dungeon/local-rom-assets/red-actors");
const INSTALL = join(REPO, "client/public/dungeon/actors");
const US_FILES = 0x510018;
const US_MONSTER = 0x357b98;
const RECORD = 0x48;
const DIMENSIONS = [
  [[8,8],[16,16],[32,32],[64,64]],
  [[16,8],[32,8],[32,16],[64,32]],
  [[8,16],[8,32],[16,32],[32,64]],
];
const DEFAULT_DEX = [10,12,25,50,81,133,227,279];
const MAX_IMAGE_BYTES = 128 * 1024 * 1024;

function u8(b,p) {
  if (p < 0 || p >= b.length) throw Error("Unexpected end of GBA data");
  return b[p];
}
function u16(b,p) {
  if (p < 0 || p+2 > b.length) throw Error("Unexpected end of GBA data");
  return b.readUInt16LE(p);
}
function i16(b,p) {
  const n=u16(b,p);return n>=32768?n-65536:n;
}
function u32(b,p) {
  if (p < 0 || p+4 > b.length) throw Error("Unexpected end of GBA data");
  return b.readUInt32LE(p);
}
function pointer(b,p) {
  const v = u32(b,p);
  if (v < 0x08000000 || v >= 0x08000000+b.length)
    throw Error("Invalid GBA pointer at " + p.toString(16));
  return v - 0x08000000;
}
function hasSiro(b,p) {
  if (p < 0 || p+16 > b.length) return false;
  const name=b.toString("ascii",p,p+4);
  return name==="SIRO" || name==="SIR0";
}
function plausibleMonsterFileTable(b,start) {
  if (start < 0 || start+496*8+8 >= b.length || start % 4) return false;
  for(const index of [1,2,3,10,12,25,81,133,252,304]) {
    const p=start+(index-1)*8+4, raw=b.readUInt32LE(p);
    if (raw < 0x08000000 || raw >= 0x08000000+b.length ||
        !hasSiro(b,raw-0x08000000)) return false;
  }
  const pal=b.readUInt32LE(start+496*8+4);
  return pal >= 0x08000000 && pal+14*64 <= 0x08000000+b.length;
}

/** Find the monster archive table by verified SIRO pointers, not US offsets
 * applied to an EU cartridge. Supports region relocation if structure matches.
 */
export function findRedMonsterFiles(b) {
  if (!Buffer.isBuffer(b) || b.length!==33554432) throw Error("Expected 32 MiB ROM");
  if (plausibleMonsterFileTable(b, US_FILES)) return US_FILES;
  // Contiguous pointer table: filter candidates using the first archive SIRO.
  for(let at=0; at<b.length-496*8-8; at+=4) {
    const raw=b.readUInt32LE(at+4);
    if(raw<0x08000000 || raw>=0x08000000+b.length ||
       !hasSiro(b,raw-0x08000000)) continue;
    if(plausibleMonsterFileTable(b,at)) return at;
  }
  throw Error("Unable to locate a verified monster SIRO file table for this ROM");
}

const VERIFY_DEX = Object.freeze([[1,1],[2,2],[3,3],[10,10],
  [12,12],[25,25],[133,133],[252,227],[304,279]]);
function plausibleMonsterData(b,start) {
  if(start<0 || start+424*RECORD > b.length || start%4) return false;
  for(const [index,dex] of VERIFY_DEX) {
    const at=start+index*RECORD;
    if(b.readUInt16LE(at+0x3c)!==dex || b[at+8]>13) return false;
  }
  return true;
}

/** Data record lookup identifies palettes and ROM indexes across versions.
 * A monster-index differs from its National Dex ID after Gen 1.
 */
export function findRedMonsterData(b) {
  if(!Buffer.isBuffer(b)||b.length!==33554432)throw Error("Expected 32 MiB ROM");
  if(plausibleMonsterData(b,US_MONSTER))return US_MONSTER;
  // Rare first-dex signature limits checks to a few candidate addresses.
  const needle=Buffer.from([1,0]);
  for(let at=0;at<b.length-424*RECORD;at+=4) {
    if(b.readUInt16LE(at+RECORD+0x3c)!==1)continue;
    if(plausibleMonsterData(b,at))return at;
  }
  throw Error("Cannot verify monster species/palette table in this ROM version");
}

export function selectMonsterRecords(b, table, dexNumbers) {
  const ids=new Set(dexNumbers);
  const found=[];
  for(const spec of CATALOG){
    const at=table+spec.index*RECORD;
    const dex=u16(b,at+0x3c);
    if(!ids.has(dex))continue;
    const paletteId=u8(b,at+8);
    if(paletteId>13)throw Error("Invalid palette ID for monster "+spec.index);
    found.push({dex,index:spec.index,name:spec.name,poses:spec.poses,paletteId});
    ids.delete(dex);
  }
  if(ids.size)throw Error("Pokémon not present in ROM catalog: "+[...ids].join(", "));
  return found;
}

function readPaletteBank(b,offset) {
  if(offset<0||offset+14*64>b.length)throw Error("Palette bank outside ROM");
  return Array.from({length:14},(_,row)=>
    Array.from({length:16},(_,idx)=> {
      const p=offset+row*64+idx*4;
      return [b[p],b[p+1],b[p+2],idx===0?0:255];
    }));
}

function unpackTiles(b,table,id,cache) {
  if(cache.has(id))return cache.get(id);
  if(id<0||id>=4096)throw Error("Bad tile stream index");
  let at=pointer(b,table+id*4), size=0;
  const chunks=[];
  for(let i=0;i<1024;i++,at+=8){
    const src=u32(b,at),length=u32(b,at+4);
    if(!length){
      const combined=Buffer.concat(chunks,size);
      cache.set(id,combined);
      return combined;
    }
    size+=length;
    if(length%32 || size>32768)throw Error("Bad sprite tile chunk");
    if(src===0)chunks.push(Buffer.alloc(length));
    else {
      const p=pointer(b,at);
      if(p+length>b.length)throw Error("Truncated sprite tiles");
      chunks.push(b.subarray(p,p+length));
    }
  }
  throw Error("Unterminated sprite stream");
}

/** Decode one pose's component placements. Bounds are evaluated on demand,
 * so a partial export does not need to inflate hundreds of unused poses.
 */
/** EU B24P stores single-component AX poses consecutively without the
 * per-pose sentinel used by the decompilation's C source. The ROM pose pointer
 * directory determines the boundary. Explicit terminators remain supported.
 * Do not read into another pose or use arbitrary byte scans as boundaries. */
export function decodeRedPose(b,posesTable,tilesTable,poseIndex,paletteId,
                              cache=new Map(),nextPoseStart=null) {
  const start=pointer(b,posesTable+poseIndex*4);
  if(nextPoseStart!==null &&
      (!Number.isInteger(nextPoseStart)||nextPoseStart<=start))
    throw Error("Invalid pose boundary for #"+poseIndex);
  const parts=[],streams=[];
  const finish=()=>{
    const bytes=Buffer.concat(streams);
    for(const part of parts) {
      if(part.tile*32+part.width*part.height/2>bytes.length)
        throw Error("Pose #"+poseIndex+" references tiles outside fragments");
    }
    return {parts,bytes};
  };
  for(let i=0;i<128;i++){
    const p=start+i*10;
    if(nextPoseStart!==null && p+10>nextPoseStart) {
      if(p!==nextPoseStart)
        throw Error("Unaligned pose boundary #"+poseIndex+
          " at 0x"+p.toString(16));
      return finish();
    }
    const stream=i16(b,p);
    if(stream===-1&&u16(b,p+2)===0xffff) return finish();
    if(stream < -1)throw Error("Invalid pose sprite index #"+poseIndex);
    if(stream>=0)streams.push(unpackTiles(b,tilesTable,stream,cache));
    const a=u16(b,p+4),v=u16(b,p+6),w=u16(b,p+8);
    const shape=DIMENSIONS[(a>>>14)&3]?.[(v>>>14)&3];
    if(!shape || ((a>>>13)&1))throw Error("Unsupported GBA OAM shape");
    const palette=((v>>>10)&1)? (w>>>12)&15 : paletteId;
    if(palette<0||palette>=14)throw Error("Invalid pose palette ID");
    parts.push({
      x:(v&511)-256, y:(a&1023)-512,
      width:shape[0],height:shape[1],tile:w&1023,
      palette,flipX:!!(v&0x1000),flipY:!!(v&0x2000),
      depth:(u8(b,p+3)<<24)>>24,order:parts.length,
    });
  }
  throw Error("Unterminated pose #"+poseIndex+" at 0x"+
    start.toString(16)+"; no verified next-pose boundary");
}
/** Read all declared pose pointers once and assign each pose its nearest
 * *greater* pointer as exclusive end, allowing shared/duplicate pointers. */
export function indexRedPoseBounds(b,posesTable,poseCount) {
  if(!Number.isInteger(poseCount)||poseCount<1||poseCount>1024)
    throw Error("Invalid monster pose count");
  const addresses=Array.from({length:poseCount},
    (_,i)=>pointer(b,posesTable+i*4));
  const ascending=[...new Set(addresses)].sort((a,b)=>a-b);
  const ends=new Map(ascending.map((at,i)=>
    [at,ascending[i+1]??null]));
  return {addresses,ends};
}

export function decodeRedWalk(b,archive,poseCount,paletteOffset,paletteId,group=0) {
  if(!hasSiro(b,archive))throw Error("Monster archive has no SIRO signature");
  const root=pointer(b,archive+4);
  const posesTable=pointer(b,root);
  const animations=pointer(b,root+4);
  const animationCount=u32(b,root+8);
  const tilesTable=pointer(b,root+12);
  if(!animationCount||animationCount>128 || poseCount>1024)
    throw Error("Invalid sprite animation header");
  if(!Number.isInteger(group)||group<0||group>=animationCount)throw Error('Missing AX animation group '+group);
  const walkGroup=pointer(b,animations+group*4);
  const directions=[];
  for(let dir=0;dir<8;dir++) {
    let p=pointer(b,walkGroup+dir*4);
    const sequence=[];
    for(let i=0;i<1024;i++,p+=12) {
      const ticks=u8(b,p);
      if(!ticks)break;
      const pose=i16(b,p+2);
      if(pose<0||pose>=poseCount)throw Error("Animation references invalid pose");
      sequence.push({pose,ticks,x:i16(b,p+4),y:i16(b,p+6),
        shadowX:i16(b,p+8),shadowY:i16(b,p+10),flags:u8(b,p+1)});
    }
    if(!sequence.length||sequence.length>120)throw Error("Empty or oversized movement animation");
    directions.push(sequence);
  }
  const cache=new Map(),poses=new Map();
  const poseBounds=indexRedPoseBounds(b,posesTable,poseCount);
  let minX=0,minY=0,maxX=1,maxY=1;
  for(const sequence of directions)for(const frame of sequence) {
    if(!poses.has(frame.pose)) {
      poses.set(frame.pose,decodeRedPose(b,posesTable,tilesTable,
        frame.pose,paletteId,cache,
        poseBounds.ends.get(poseBounds.addresses[frame.pose])??null));
    }
    for(const part of poses.get(frame.pose).parts) {
      minX=Math.min(minX,part.x+frame.x);
      minY=Math.min(minY,part.y+frame.y);
      maxX=Math.max(maxX,part.x+frame.x+part.width);
      maxY=Math.max(maxY,part.y+frame.y+part.height);
    }
  }
  const width=Math.max(8,maxX-minX+32),height=Math.max(8,maxY-minY+32);
  if(width>512||height>512)throw Error("Actor size exceeds 512 px");
  return {directions,poses,colors:readPaletteBank(b,paletteOffset),
    minX,minY,width,height,animationCount};
}

function paintPose(rgba,sheetWidth,x0,y0,actor,frame) {
  const pose=actor.poses.get(frame.pose);
  // Native sequence offsets are signed, not independent actor positions.
  const xshift=x0-actor.minX+16+frame.x;
  const yshift=y0-actor.minY+16+frame.y;
  const parts=[...pose.parts].sort((a,b)=>
    a.depth===b.depth?a.order-b.order:b.depth-a.depth);
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];
    const pal=actor.colors[p.palette];
    for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++) {
      const sx=p.flipX?p.width-1-x:x, sy=p.flipY?p.height-1-y:y;
      const tile=p.tile+Math.floor(sy/8)*(p.width/8)+Math.floor(sx/8);
      const offset=tile*32+(sy%8)*4+Math.floor((sx%8)/2);
      const byte=pose.bytes[offset];
      if(byte===undefined)throw Error("4bpp tile read out of bounds");
      const index=(sx&1)?byte>>4:byte&15;
      if(index===0)continue;
      const dx=Math.floor(xshift+p.x+x),dy=Math.floor(yshift+p.y+y);
      if(dx<x0||dy<y0||dx>=x0+actor.width||dy>=y0+actor.height)continue;
      const pos=(dy*sheetWidth+dx)*4,color=pal[index];
      rgba[pos]=color[0];rgba[pos+1]=color[1];rgba[pos+2]=color[2];rgba[pos+3]=255;
    }
  }
}

/** Client-compatible sheets: 8 direction rows, N identical frame columns.
 * Native direction timelines can differ; raw per-direction ticks are included
 * separately so timing is never silently claimed exact.
 */

/** Metadata-only SIRO/AX pose probe for European cartridges. No ROM bytes
 * or art are exported; only pointer offsets and pose terminator positions. */
export function inspectRedActorPointers(rom, nationalDex = 10) {
  const gameCode=checkRom(rom);
  const files=findRedMonsterFiles(rom),data=findRedMonsterData(rom);
  const [pokemon]=selectMonsterRecords(rom,data,[nationalDex]);
  const archive=pointer(rom,files+(pokemon.index-1)*8+4);
  const root=pointer(rom,archive+4);
  const posesTable=pointer(rom,root);
  const animations=pointer(rom,root+4);
  const animationCount=u32(rom,root+8);
  const sprites=pointer(rom,root+12);
  if(animationCount<1||animationCount>128)throw Error("Invalid animation header");
  const walkingGroup=pointer(rom,animations);
  const referenced=[];
  const seen=new Set();
  for(let dir=0;dir<8;dir++){
    const at=pointer(rom,walkingGroup+dir*4);
    for(let i=0;i<128;i++){
      const cursor=at+i*12;
      const ticks=u8(rom,cursor);
      if(!ticks)break;
      const pose=i16(rom,cursor+2);
      if(pose<0||pose>=pokemon.poses)
        throw Error("Invalid Walk pose index in direction "+dir);
      if(!seen.has(pose)){seen.add(pose);referenced.push(pose);}
    }
  }
  const poseBounds=indexRedPoseBounds(rom,posesTable,pokemon.poses);
  const inspectPose=(index)=>{
    const address=poseBounds.addresses[index];
    const nextPoseStart=poseBounds.ends.get(address)??null;
    let terminator=null,nearby=null;
    const head=[];
    for(let i=0;i<128;i++){
      const pos=address+i*10;
      if(pos+10>rom.length)break;
      const sprite=i16(rom,pos),marker=u16(rom,pos+2);
      if(i<6)head.push({at:pos,sprite,marker,flags1:u16(rom,pos+4)});
      if(sprite===-1&&marker===65535){terminator=i;break;}
    }
    if(terminator===null) {
      for(let offset=0;offset<1024&&address+offset+4<=rom.length;offset++){
        if(i16(rom,address+offset)===-1&&u16(rom,address+offset+2)===65535){
          nearby=offset;break;
        }
      }
    }
    return {index,address,nextPoseStart,poseSpanBytes:nextPoseStart===null?null:nextPoseStart-address,
      boundedByNextPose:nextPoseStart!==null,
      terminatorAtStride10:terminator,
      nearbyTerminatorByteOffset:nearby,firstRecords:head};
  };
  const sampled=referenced.slice(0,24).map(inspectPose);
  const invalid=sampled.filter(p=>p.terminatorAtStride10===null);
  return {gameCode,romMd5:createHash("md5").update(rom).digest("hex"),
    species:nationalDex,internalIndex:pokemon.index,poseCount:pokemon.poses,
    fileTable:files,monsterData:data,archive,root,posesTable,animations,
    animationCount,sprites,walkingGroup,referencedPoseCount:referenced.length,
    sampledPoseCount:sampled.length,invalidPoses:invalid,
    firstValidPose:sampled.find(p=>p.terminatorAtStride10!==null)??null,
    status:invalid.every(p=>p.boundedByNextPose &&
      p.poseSpanBytes>0 && p.poseSpanBytes%10===0)
      ?"pose-boundaries-verified-from-directory"
      :(invalid.length?"requires-layout-investigation":"pose-terminators-found"),
    note:"Metadata only. Does not extract imagery or alter the ROM."};
}

export function encodeRedActorSheet(actor,motion) {
  const count=motion==="Idle"?1:Math.max(...actor.directions.map(d=>d.length));
  const width=actor.width*count,height=actor.height*8;
  if(width>8192||height>8192||width*height*4>MAX_IMAGE_BYTES)
    throw Error("Actor output too large; limit species or animation");
  const pixels=Buffer.alloc(width*height*4);
  for(let direction=0;direction<8;direction++){
    const seq=actor.directions[direction];
    for(let frame=0;frame<count;frame++){
      const entry=seq[Math.min(frame,seq.length-1)];
      paintPose(pixels,width,frame*actor.width,direction*actor.height,actor,entry);
    }
  }
  const durations=motion==="Idle"?[60]:Array.from({length:count},(_,i)=>
    actor.directions[0][Math.min(i,actor.directions[0].length-1)].ticks);
  return {png:encodeGroundPng(width,height,pixels),
    sheet:motion+"-Anim.png",frameWidth:actor.width,frameHeight:actor.height,
    frames:count,directions:8,durations};
}

// In-memory projection for local installers. No PMDO folder or disk export
// is required. Idle is the first native Walk pose, not a decoded Idle script.
// GroundLives animation table gUnknown_8117F64 and ground_sprite.c sub_80A6EFC.
export const RED_GROUND_ANIMATION_GROUPS=Object.freeze({6:5,38:13,39:14});
export function createRedStoryActorReader(rom){
 checkRom(rom);
 const files=findRedMonsterFiles(rom),data=findRedMonsterData(rom),palette=pointer(rom,files+496*8+4);
 return (nationalDex,command)=>{
  const group=RED_GROUND_ANIMATION_GROUPS[command];
  if(group===undefined)throw Error("Unsupported ground animation "+command);
  const [p]=selectMonsterRecords(rom,data,[nationalDex]);
  const actor=decodeRedWalk(rom,pointer(rom,files+(p.index-1)*8+4),p.poses,palette,p.paletteId,group);
  const sheet=encodeRedActorSheet(actor,"Story");
  return {png:sheet.png,meta:{width:sheet.frameWidth,height:sheet.frameHeight,sheetWidth:sheet.frameWidth*sheet.frames,sheetHeight:sheet.frameHeight*8,durations:sheet.durations,directionDurations:actor.directions.map(d=>d.map(f=>f.ticks)),anchorX:16-actor.minX,anchorY:16-actor.minY,source:"local-gba",command,group}};
 };
}
export function readRedActorSheets(rom, nationalDex, {nativeIdle=false}={}) {
  checkRom(rom);
  const files=findRedMonsterFiles(rom),data=findRedMonsterData(rom);
  const [pokemon]=selectMonsterRecords(rom,data,[nationalDex]);
  const palette=pointer(rom,files+496*8+4);
  const archive=pointer(rom,files+(pokemon.index-1)*8+4);
  const actor=decodeRedWalk(rom,archive,pokemon.poses,palette,pokemon.paletteId);
  const convert=(motion,source=actor,freeze=false)=>{
    const sheet=encodeRedActorSheet(source,freeze?"Idle":motion);
    return {png:sheet.png,meta:{width:sheet.frameWidth,height:sheet.frameHeight,
      sheetWidth:sheet.frameWidth*sheet.frames,sheetHeight:sheet.frameHeight*sheet.directions,
      durations:sheet.durations,hasShadow:false,...(nativeIdle?{anchorX:16-source.minX,anchorY:16-source.minY,directionDurations:freeze?Array.from({length:8},()=>[60]):source.directions.map(d=>d.map(f=>f.ticks))}:{})}};
  };
  // GroundLives sub_80A9750 SELECT_ANIMATION(2), normal stationary actor.
  // These are monster indices, not national dex numbers. For this story
  // roster only: Butterfree/Magnemite/Pelipper and Skitty use group 7
  // if present in the explicit native table; ordinary starters use 0.
  const loop7=new Set([12,15,22,41,42,49,72,73,74,81,82,91,92,93,109,110,116,117,118,119,130,133,137,142,144,145,146,150,151,165,166,169,170,171,187,188,189,190,191,193,198,230,232,236,248,251,255,258,271,275,276,292,294,303,304,309,316,317,332,343,344,345,346,355,358,362,363,364,365,368,369,374,376,377,378,379,381,383,386,390,395,396,397,398,402,403,406,408,409,410,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,412,413,414,415,416,417,418,419]);
  const still7=new Set([50,51,53,58,59,98,99,134,135,161,162,164,252,277,286,287,323,326,338,339,354,359,360,391,401]);
  if(nativeIdle&&pokemon.index===65)throw Error("State-dependent native idle for monster index 65 requires script state");
  const group=loop7.has(pokemon.index)||still7.has(pokemon.index)?7:0;
  const idleSource=nativeIdle&&group===7?decodeRedWalk(rom,archive,pokemon.poses,palette,pokemon.paletteId,7):actor;
  return {species:nationalDex,monsterIndex:pokemon.index,idleGroup:nativeIdle?group:0,idleLoop:nativeIdle&&loop7.has(pokemon.index),idle:convert(nativeIdle&&loop7.has(pokemon.index)?"Story":"Idle",idleSource,!nativeIdle||!loop7.has(pokemon.index)),walk:convert("Walk")};
}

export async function extractRedActors(rom,options={}) {
  checkRom(rom);
  const files=findRedMonsterFiles(rom),data=findRedMonsterData(rom);
  const requested=options.species==="all"
    ? [...new Set(CATALOG.map(p=>u16(rom,data+p.index*RECORD+0x3c))
      .filter(dex=>dex>=1&&dex<=386))]
    : options.species??DEFAULT_DEX;
  if(!Array.isArray(requested)||!requested.length||requested.length>423||
      requested.some(id=>!Number.isInteger(id)||id<1||id>493))
    throw Error("Invalid National Pokédex selection");
  const selected=selectMonsterRecords(rom,data,requested);
  const destination=options.install?INSTALL:resolve(options.out??OUTPUT);
  const privateRoot=resolve(REPO,"tools/mystery-dungeon/local-rom-assets");
  const privateRel=relative(privateRoot,destination);
  if(!options.install &&
      (privateRel==="" || privateRel===".." ||
       privateRel.startsWith(".."+sep) || isAbsolute(privateRel)))
    throw Error("Refusing to write extracted actor art outside the private output directory");
  if(options.install && destination!==INSTALL)throw Error("Unsafe actor installation path");
  const palette=pointer(rom,files+496*8+4);
  const results=[];
  for(const [index,pokemon] of selected.entries()) {
    process.stdout.write("GBA sprite "+(index+1)+"/"+selected.length+
      ": "+pokemon.name+" (Dex "+pokemon.dex+")\n");
    const archive=pointer(rom,files+(pokemon.index-1)*8+4);
    const actor=decodeRedWalk(rom,archive,pokemon.poses,palette,pokemon.paletteId);
    const folder=join(destination,String(pokemon.dex).padStart(4,"0"));
    try{await stat(join(folder,"manifest.json"));if(!options.replace)
      throw Error("Actor already installed: "+pokemon.dex+"; use --replace");
    }catch(e){if(e.code!=="ENOENT")throw e}
    const walk=encodeRedActorSheet(actor,"Walk");
    const idle=encodeRedActorSheet(actor,"Idle");
    const manifest={schemaVersion:1,species:pokemon.dex,animations:{
      Walk:{sheet:walk.sheet,frameWidth:walk.frameWidth,frameHeight:walk.frameHeight,
        frames:walk.frames,directions:8,durations:walk.durations},
      Idle:{sheet:idle.sheet,frameWidth:idle.frameWidth,frameHeight:idle.frameHeight,
        frames:1,directions:8,durations:idle.durations}
    }};
    await mkdir(folder,{recursive:true});
    for(const item of [walk,idle])await writeFile(join(folder,item.sheet),item.png,{
      flag:options.replace?"w":"wx"});
    await writeFile(join(folder,"native-animations.json"),JSON.stringify({
      source:"Red Rescue Team GBA",monsterIndex:pokemon.index,
      dex:pokemon.dex,name:pokemon.name,poseCount:pokemon.poses,
      animationCount:actor.animationCount,
      nativeWalkDirections:actor.directions,
      notes:"Only Walk (native animation 0) and Idle (first Walk frame) are exported; other native animation IDs remain unmapped. Frame durations in sheet are approximated from direction 0; per-direction true ticks are here."
    },null,2),{flag:options.replace?"w":"wx"});
    await writeFile(join(folder,"manifest.json"),JSON.stringify(manifest,null,2)+"\n",{
      flag:options.replace?"w":"wx"});
    results.push({species:pokemon.dex,name:pokemon.name,monsterIndex:pokemon.index,
      frames:walk.frames,directions:8,path:folder});
  }
  return {source:rom.toString("ascii",0xac,0xb0),
    md5:createHash("md5").update(rom).digest("hex"),
    fileTable:files,monsterData:data,exported:results,installed:!!options.install};
}
export function parseRedActorArgs(argv){
  const options={rom:"",install:false,replace:false,diagnose:false,out:OUTPUT,species:DEFAULT_DEX};
  for(let i=0;i<argv.length;i++){
    const v=argv[i];
    if(v==="--rom"||v==="--out"||v==="--species"){
      if(!argv[i+1]||argv[i+1].startsWith("--"))throw Error("Missing value for "+v);
      const input=argv[++i];
      if(v==="--rom")options.rom=input;
      else if(v==="--out")options.out=input;
      else options.species=input.split(",").map(Number);
    }else if(v==="--diagnose")options.diagnose=true;
    else if(v==="--install")options.install=true;
    else if(v==="--all")options.species="all";
    else if(v==="--replace")options.replace=true;
    else if(v==="--help")options.help=true;
    else throw Error("Unknown actor option "+v);
  }
  if(!options.rom&&!options.help)throw Error("Missing --rom path");
  return options;
}
async function main(argv){
  const options=parseRedActorArgs(argv);
  if(options.help){
    console.log('Usage: node tools/mystery-dungeon/extract-red-actors.mjs --rom "C:\\ROMs\\Red.gba" [--species 10,12,25,133,279 | --all] [--install] [--replace] [--diagnose]');
    return;
  }
  const source=await readFile(resolve(options.rom));
  const rom=source.subarray(0,2).toString("ascii")==="PK"?readRomFromZip(source):source;
  if(options.diagnose){
    if(options.install||options.replace)
      throw Error("--diagnose is read-only; do not combine with --install/--replace");
    const requested=options.species==="all"?10:options.species[0];
    console.log(JSON.stringify(inspectRedActorPointers(rom,requested),null,2));
    return;
  }
  const result=await extractRedActors(rom,options);
  console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(error=>{
    console.error("GBA actor extraction failed: "+error.message);process.exitCode=1;
  });
