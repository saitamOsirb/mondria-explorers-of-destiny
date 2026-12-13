#!/usr/bin/env node
import { buildGroundSubstationEvidence } from "./ground-substation-evidence.mjs";
import { buildGroundConcurrentCatalogAudit } from "./ground-concurrent-catalog.mjs";
/**
 * Extract local ground MAPS (not monster sprites) from the owner's Red Rescue
 * Team .gba / .zip.  Never commit ROM-derived map artwork or binary assets.
 *
 * Source layout: pret/pmd-red src/map_files_table.c and src/ground_bg.c.
 * Ground definitions: BPL palettes, BPC tile/chunk art, BMA chunk geometry and
 * collision, optional BPA animation graphics.
 */
import { createHash } from "node:crypto";
import { extractGroundNavigation } from "./ground-navigation-reader.mjs";
import { buildGroundActorScriptEvidence } from "./ground-actor-script-reader.mjs";
import { buildGroundActorInteractionEvidence } from "./ground-actor-interaction-reader.mjs";
import { buildGroundFunctionEvidence } from "./ground-function-reader.mjs";
import { buildGroundConversationCatalog } from "./ground-conversation-catalog.mjs";
import { buildGroundStoryEvidence } from "./ground-story-reader.mjs";
import { locateGroundActorTable, annotateGroundActors, buildGroundActorScenarioEvidence } from "./ground-actor-reader.mjs";
import { buildNavigationTiled } from "./ground-navigation-tiled.mjs";
import { bindEuropeanArrivalGraphics, auditArrivalCollisions, locateEuropeanGroundConversion } from "./ground-arrival-collision.mjs";
import { readFileSync } from "node:fs";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import { dirname, join, relative, isAbsolute, sep, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkRom, readRomFromZip } from "./import-red-rescue-gba.mjs";
import { RED_ROM_EU, EU_POKEMON_SQUARE } from "./red-rom-reader.mjs";
import { renderGroundPixels, encodeGroundPng, buildGroundGraphicAtlas, decodeGroundPaletteAnimations } from "./ground-background-renderer.mjs";

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
const PRIVATE=join(ROOT,"tools/mystery-dungeon/local-rom-assets");
const DEFAULT_OUT=join(PRIVATE,"ground-maps");
const TABLE=JSON.parse(readFileSync(new URL("./red-ground-map-catalog.json",import.meta.url),"utf8")).maps;
const KNOWN_NAMES=new Set(TABLE.flatMap(m=>[m.bpl,m.bpc,m.bma,...m.bpa]));
// The exact 677-entry gGroundFiles order is bytewise C strcmp ascending.
const FILE_NAMES=Object.freeze([...KNOWN_NAMES].sort());
const FILE_INDEX=new Map(FILE_NAMES.map((name,index)=>[name,index]));
// Only actual resource sections are compared. EU_POKEMON_SQUARE also has
// descriptive id/name fields which must never be interpreted as file data.
const SQUARE_RESOURCES=Object.freeze({
  bpl:"T00P01",bpc:"T00P01c",bma:"T00P01m"
});
function knownSquareOffsetsMatch(resources) {
  return Object.entries(SQUARE_RESOURCES).every(([kind,name])=>
    resources.get(name)?.payloadOffset===EU_POKEMON_SQUARE[kind].offset);
}
const DEFAULT_IDS=[
  "SQUARE", "POKEMON_SQUARE", "WHISCASH_POND",
  "PELIPPER_POST_OFFICE", "PELIPPER_POST_OFFICE_INSIDE",
  "TEAM_BASE_PIKACHU_BASIC", "TEAM_BASE_INSIDE_PIKACHU_BASIC",
  "TINY_WOODS_ENTRY", "THUNDERWAVE_CAVE_ENTRY"
];

function fail(message){throw new Error(message);}
function readableName(rom,at) {
  if(at<0||at+2>=rom.length)return null;
  const end=rom.indexOf(0,at);
  if(end<at||end>at+12)return null;
  const name=rom.toString("ascii",at,end);
  return KNOWN_NAMES.has(name)?name:null;
}
function pointer(rom,at) {
  if(at<0||at+4>rom.length)return null;
  const p=rom.readUInt32LE(at)-0x08000000;
  return p>=0&&p<rom.length?p:null;
}
function validArchiveRow(rom,at){
  if(at<0||at+8>rom.length)return null;
  const namePos=pointer(rom,at),dataPos=pointer(rom,at+4);
  const name=namePos===null?null:readableName(rom,namePos);
  // Ground BPL/BPC/BMA files are direct data pointers, not SIRO archives.
  if(!name||dataPos===null)return null;
  return {name,nameOffset:namePos,recordOffset:at,
    romOffset:dataPos,payloadOffset:dataPos};
}

/** Ground resources are in a DIFFERENT FileArchive than dungeon textures.
 * The directory is 677 sorted File {namePointer,dataPointer} records, as
 * documented by pret/pmd-red src/ground_files_table.c. The European link
 * layout is not guaranteed to put it near T00P01, so examine all aligned
 * candidate pointers instead of relying on a single string anchor.
 */
export function inspectGroundFileDirectory(rom) {
  checkRom(rom);
  const rows=[];
  const limit=rom.length-8;
  const prefix=new Set([65,66,68,72,83,84,87]); // A B D H S T W
  for(let at=0;at<=limit;at+=4){
    const nameAt=rom.readUInt32LE(at)-0x08000000;
    if(nameAt<0||nameAt+4>=rom.length||
       !prefix.has(rom[nameAt])||
       rom[nameAt+1]<48||rom[nameAt+1]>57)continue;
    const dataAt=rom.readUInt32LE(at+4)-0x08000000;
    if(dataAt<0||dataAt>=rom.length)continue;
    const row=validArchiveRow(rom,at);
    if(row)rows.push(row);
  }
  const groups=[],byOffset=new Map(rows.map(row=>[row.recordOffset,row]));
  for(const row of rows){
    const previous=byOffset.get(row.recordOffset-8);
    // A new sorted run can start after an invalid row OR after an unexpected
    // change in order. The latter must not hide later valid ROM map records.
    if(previous&&previous.name<row.name)continue;
    const run=[row];
    let at=row.recordOffset+8;
    while(byOffset.has(at)){
      const next=byOffset.get(at);
      if(run[run.length-1].name>=next.name)break;
      run.push(next);
      at+=8;
    }
    if(run.length>=3)groups.push(run);
  }
  groups.sort((a,b)=>b.length-a.length);
  const best=groups[0]??[];
  return {rows,groups,best};
}
/** Read authentic pksdir0 archive headers (count + File array pointer).
 * Reference: bit-wmike/pmd-red-Vita port/host_assets.c ReadArchive.
 * Only select a ground table corroborated by independently known resources. */
export function inspectNativeGroundArchives(rom) {
  const magic=Buffer.from("pksdir0\0","ascii"), archives=[];
  for(let at=rom.indexOf(magic);at>=0;at=rom.indexOf(magic,at+1)){
    if(at%4||at+16>rom.length)continue;
    const count=rom.readUInt32LE(at+8),base=pointer(rom,at+12);
    if(count<620||count>5000||base===null||base%4||base+count*8>rom.length)continue;
    const rows=[];
    for(let i=0;i<count;i++){
      const recordOffset=base+i*8;
      const nameOffset=pointer(rom,recordOffset),payloadOffset=pointer(rom,recordOffset+4);
      if(nameOffset===null||payloadOffset===null)break;
      const end=rom.indexOf(0,nameOffset);
      if(end<=nameOffset||end-nameOffset>48)break;
      const name=rom.toString("ascii",nameOffset,end);
      if(!/^[A-Za-z0-9_.-]+$/.test(name))break;
      rows.push({name,nameOffset,recordOffset,payloadOffset,romOffset:payloadOffset,
        source:"verified-native-ground-file-directory"});
    }
    // Regional names need not follow the US catalog ordering. Unique names,
    // a native header, and exact Square payload anchors establish identity.
    if(rows.length!==count||new Set(rows.map(r=>r.name)).size!==count)continue;
    const resources=new Map(rows.filter(r=>KNOWN_NAMES.has(r.name)).map(r=>[r.name,r]));
    if(resources.size<620||!knownSquareOffsetsMatch(resources))continue;
    archives.push({headerOffset:at,base,count,rows,resources,
      unknownNames:rows.filter(r=>!KNOWN_NAMES.has(r.name)).map(r=>r.name)});
  }
  return archives.sort((a,b)=>b.resources.size-a.resources.size);
}
/** Resolve a regional dojo map association only from the ROM's own map
 * table: nine neighbouring map rows must agree with the reference catalog.
 * Each row is seven 32-bit pointers (BPL, BPC, BMA, four BPA slots). */
export function resolveRegionalDojo(rom,native){
  if(!native)return null;
  const index=new Map(native.rows.map(r=>[r.name,r]));
  const readName=(at)=>{
    const p=pointer(rom,at);
    if(p===null)return null;
    const end=rom.indexOf(0,p);
    if(end<=p||end-p>48)return null;
    return rom.toString("ascii",p,end);
  };
  const bases=new Set(),needle=Buffer.from("T00P01\0","ascii");
  for(let p=rom.indexOf(needle);p>=0;p=rom.indexOf(needle,p+1)){
    const ptr=Buffer.alloc(4);ptr.writeUInt32LE(0x08000000+p);
    for(let at=rom.indexOf(ptr);at>=0;at=rom.indexOf(ptr,at+1)){
      if(at%4||at+10*28>rom.length)continue;
      if(!TABLE.slice(0,10).every((m,i)=>i===7||
        [m.bpl,m.bpc,m.bma].every((name,j)=>readName(at+i*28+j*4)===name)))continue;
      bases.add(at);
    }
  }
  if(bases.size!==1)return null;
  const base=[...bases][0],at=base+7*28;
  const names=[0,1,2].map(j=>readName(at+j*4));
  if(names.some(n=>!n||!index.has(n)))return null;
  const bpa=[];
  for(let slot=0;slot<4;slot++){
    const p=at+(3+slot)*4;
    if(rom.readUInt32LE(p)===0)continue;
    const name=readName(p);
    if(!name||!index.has(name)||!name.endsWith(String(slot+1)))return null;
    bpa.push(name);
  }
  return {id:"MAKUHITA_DOJO_INSIDE",bpl:names[0],bpc:names[1],bma:names[2],bpa,
    mapTableOffset:base,associationSource:"verified-native-map-table"};
}
/** Metadata for the remaining regional map, even when native header or
 * full association validation fails. No graphics or ROM bytes are emitted. */
export function inspectRegionalDojoCandidates(rom,segmented) {
  const readName=(at)=>{
    const p=pointer(rom,at);
    if(p===null)return null;
    const end=rom.indexOf(0,p);
    if(end<=p||end-p>48)return null;
    const name=rom.toString("ascii",p,end);
    return /^[A-Za-z0-9_.-]+$/.test(name)?name:null;
  };
  const directoryRows=[];
  const anchor=segmented.resources.get("T01P03");
  if(anchor){
    for(let at=anchor.recordOffset;at<=anchor.recordOffset+320;at+=8){
      const name=readName(at),payloadOffset=pointer(rom,at+4);
      if(name&&payloadOffset!==null)directoryRows.push({name,recordOffset:at,payloadOffset});
    }
  }
  const mapTables=[],seen=new Set();
  const needle=Buffer.from("T00P01\0","ascii");
  for(let p=rom.indexOf(needle);p>=0;p=rom.indexOf(needle,p+1)){
    const ptr=Buffer.alloc(4);ptr.writeUInt32LE(0x08000000+p);
    for(let at=rom.indexOf(ptr);at>=0;at=rom.indexOf(ptr,at+1)){
      if(at%4||at+10*28>rom.length||seen.has(at))continue;
      const rows=TABLE.slice(0,10).map((m,i)=>{
        const names=Array.from({length:7},(_,j)=>readName(at+i*28+j*4));
        return {id:m.id,names,match:[m.bpl,m.bpc,m.bma].every((n,j)=>n===names[j])};
      });
      const matches=rows.filter((r,i)=>i!==7&&r.match).length;
      if(matches>=3){seen.add(at);mapTables.push({offset:at,matches,rows});}
    }
  }
  return {directoryRows,mapTables:mapTables.sort((a,b)=>b.matches-a.matches).slice(0,8)};
}
/** Observed B24P map table: an additional Square palette row precedes
 * the regular town maps; T01P06 is absent. Never alias that absent map
 * to T01P05. Validate all seven pointers in all ten rows and the native
 * archive's exact name set before accepting the regional profile. */
export function resolveEuropeanMapProfile(rom,native,tableOffset=2579676){
  if(!native||rom.toString("ascii",0xac,0xb0)!=="B24P"||
     native.count!==724||tableOffset<0||tableOffset+280>rom.length)return null;
  const index=new Set(native.rows.map(r=>r.name));
  if(["T01P06","T01P06c","T01P06m"].some(n=>index.has(n)))return null;
  const square=TABLE.find(r=>r.id==="POKEMON_SQUARE");
  const extra={...square,id:"POKEMON_SQUARE_EU_T01P00",bpl:"T01P00",
    associationSource:"verified-native-map-table",mapTableOffset:tableOffset+28};
  const expected=[TABLE[0],extra,...TABLE.slice(1,7),...TABLE.slice(8,10)];
  const readName=(at)=>{
    if(rom.readUInt32LE(at)===0)return null;
    const p=pointer(rom,at);
    if(p===null)return undefined;
    const end=rom.indexOf(0,p);
    if(end<=p||end-p>48)return undefined;
    return rom.toString("ascii",p,end);
  };
  const matchesRow=(m,i)=>{
    if(tableOffset+(i+1)*28>rom.length)return false;
    const names=[m.bpl,m.bpc,m.bma,...Array.from({length:4},(_,j)=>
      m.bpa.find(n=>n.endsWith(String(j+1)))??null)];
    return names.every((n,j)=>(n===null||index.has(n))&&readName(tableOffset+i*28+j*4)===n);
  };
  if(!expected.every(matchesRow))return null;
  // B24P native file row 10, confirmed by the owner's ID 9 conversion
  // diagnostic. It shares the basic base geometry but not its palette.
  const basic=TABLE.find(r=>r.id==="TEAM_BASE_PIKACHU_BASIC");
  const baseExtra={...basic,id:"TEAM_BASE_OUTSIDE_EU_B01P00A",bpl:"B01P00A",
    associationSource:"verified-native-map-table",mapTableOffset:tableOffset+10*28};
  const extraMaps=[extra];
  if(basic&&matchesRow(baseExtra,10))extraMaps.push(baseExtra);
  return {tableOffset,excluded:[{id:"MAKUHITA_DOJO_INSIDE",
    reason:"T01P06/T01P06c/T01P06m absent in verified B24P native archive and map table"}],
    extraMaps};
}
export function inspectGroundArchiveDiagnostics(rom) {
  const {rows,groups,best}=inspectGroundFileDirectory(rom);
  const anchors=["A01P01","B01P01A","D01P01","H01P01","S02",
    "T00P01","T01P01","T01P03","W06"];
  const hits=Object.fromEntries(anchors.map(name=>{
    const bytes=Buffer.from(name+"\x00","ascii"),locations=[];
    for(let at=rom.indexOf(bytes);at>=0&&locations.length<10;
        at=rom.indexOf(bytes,at+1))locations.push(at);
    return [name,{stringOccurrences:locations.length,
      exampleOffsets:locations.slice(0,3)}];
  }));
  const verified=best.map(row=>row.name);
  const indexed=scanGroundDirectory(rom,rows);
  const segmented=recoverSegmentedGroundDirectory(rom,groups);
  const native=inspectNativeGroundArchives(rom);
  return {
    gameCode:rom.toString("ascii",0xac,0xb0),
    romMd5:createHash("md5").update(rom).digest("hex"),
    archiveModel:"File{name:ptr,data:ptr}; sorted names; 8-byte records",
    expectedGroundFileCount:KNOWN_NAMES.size,
    regionalDojo:resolveRegionalDojo(rom,native[0]),
    europeanMapProfile:resolveEuropeanMapProfile(rom,native[0]),
    regionalDojoCandidates:inspectRegionalDojoCandidates(rom,segmented),
    nativeGroundArchives:native.map(a=>({headerOffset:a.headerOffset,base:a.base,count:a.count,known:a.resources.size,unknownNames:a.unknownNames})),
    segmentedRecovery:{
      verified:segmented.verified,reason:segmented.reason,
      resourcesRecovered:segmented.resources.size,
      squareOffsetsMatch:segmented.squareOffsetsMatch,
      independentAnchors:segmented.anchors??[],
      segments:segmented.segments,
      gapRecovered:segmented.gapRecovered??[],
    },
    ordinalCandidates:indexed.candidates.slice(0,5).map(candidate=>({
      directoryBase:candidate.base,
      scannedMatchingEntries:candidate.discovered,
      slotsVerified:candidate.valid,
      verifiedAnchorNames:candidate.anchors,
      squareOffsetsMatch:candidate.squareCheck,
      acceptable:candidate.acceptable,
    })),
    structurallyValidEntries:rows.length,groupsAtLeastThree:groups.length,
    largestSortedRun:best.length,
    largestSortedRunOffsets:best.length?[best[0].recordOffset,
      best[best.length-1].recordOffset]:[],
    knownSquareReference:Object.fromEntries(Object.keys(SQUARE_RESOURCES)
      .map(kind=>[kind,EU_POKEMON_SQUARE[kind].offset])),
    candidateSquareEntries:[...segmented.resources.values()]
      .filter(row=>["T00P01","T00P01c","T00P01m"].includes(row.name))
      .map(row=>({name:row.name,romOffset:row.romOffset,
        payloadOffset:row.payloadOffset,recordOffset:row.recordOffset})),
    firstNames:verified.slice(0,6),
    lastNames:verified.slice(-6),
    hasGroundAnchors:anchors.filter(name=>verified.includes(name)),
    nameStringProbes:hits,
    note:"Metadata only: no copyrighted tile graphics, raw ROM bytes, sprites or dialogues."
  };
}
/** Infer a directory base by its actual ordinal within gGroundFiles, not by
 * a contiguous slice that can stop at a malformed/unsupported single entry.
 * B01P01A has ordinal 46, S02 has ordinal 604, T00P01 ordinal 619.
 */
export function findGroundDirectoryCandidates(rom,rows) {
  const votes=new Map();
  for(const row of rows){
    const slot=FILE_INDEX.get(row.name);
    if(slot===undefined)continue;
    const base=row.recordOffset-slot*8;
    if(base<0||base%4||base+FILE_NAMES.length*8>rom.length)continue;
    votes.set(base,(votes.get(base)??0)+1);
  }
  return [...votes.entries()].sort((a,b)=>b[1]-a[1])
    .slice(0,20).map(([base,discovered])=>({base,discovered}));
}
/** Ground FileArchive records refer DIRECTLY to palette, background tile,
 * or BMA data. They should not be processed through monster SIRO indirection.
 * Validate the name and both pointers before exposing any binary range. */
export function readGroundDirectorySlot(rom,base,index) {
  const at=base+index*8;
  if(at<0||at+8>rom.length)return null;
  const nameAt=pointer(rom,at),dataAt=pointer(rom,at+4);
  if(nameAt===null||dataAt===null)return null;
  const expected=FILE_NAMES[index];
  if(readableName(rom,nameAt)!==expected)return null;
  return {name:expected,nameOffset:nameAt,recordOffset:at,
    romOffset:dataAt,payloadOffset:dataAt,source:"verified-ordinal-ground-directory"};
}
/** Each map file contains a name and direct pointer in a sorted 8-byte
 * File entry. The EU B24P01 ROM has several contiguous runs, but the original
 * 677-entry decomp catalog does NOT have the same ordinal layout at every
 * run (A, B-S, T and W each vote for a different apparent base).
 * A single assumed base is therefore not evidence of missing ROM assets.
 *
 * Collect only contiguous, independently verified alphabetical runs located
 * within the small physical window of the largest authentic ground table.
 * Corroborate with the three known Square offsets from the exact EU ROM
 * before exposing them as renderable map resources.
 */
export function recoverSegmentedGroundDirectory(rom,groups) {
  const anchor=groups.find(group=>group.length>=100);
  if(!anchor)return {verified:false,reason:"no-long-ground-file-run",
    resources:new Map(),segments:[],squareOffsetsMatch:false};
  const start=anchor[0].recordOffset;
  const candidates=groups.filter(group=>
    group.length>=3 &&
    group[0].recordOffset>=start-8192 &&
    group[group.length-1].recordOffset<=start+8192)
    .sort((a,b)=>a[0].recordOffset-b[0].recordOffset);
  const resources=new Map(),segments=[];
  let lastName=null,lastOffset=-1;
  for(const group of candidates) {
    const first=group[0],last=group[group.length-1];
    // A second code/data pointer table or a conflicting name is NOT a
    // continuation of the same archive. Never override an accepted name.
    if(lastName!==null&&(first.name<=lastName||
      first.recordOffset<=lastOffset))continue;
    if(group.some(row=>resources.has(row.name)||
       row.payloadOffset!==row.romOffset))continue;
    for(const row of group)resources.set(row.name,{
      ...row,source:"verified-segmented-ground-file-directory"
    });
    segments.push({
      start:first.recordOffset,end:last.recordOffset,
      count:group.length,first:first.name,last:last.name
    });
    lastName=last.name;lastOffset=last.recordOffset;
  }
  // A regional table can contain unrelated records between known runs.
  // Recover a missing name only within a bounded gap, on the same record
  // alignment, in lexical order, and with an unambiguous direct pointer.
  // Do not search outside the independently anchored table.
  const gapRecovered=[];
  for(let k=1;k<segments.length;k++){
    const left=segments[k-1],right=segments[k];
    const gap=right.start-left.end;
    if(gap<=8||gap>512||gap%8)continue;
    const rows=[];
    for(let at=left.end+8;at<right.start;at+=8){
      const row=validArchiveRow(rom,at);
      if(row&&row.name>left.last&&row.name<right.first&&!resources.has(row.name))
        rows.push(row);
    }
    if(rows.some((row,j)=>j>0&&row.name<=rows[j-1].name))continue;
    for(const row of rows){
      resources.set(row.name,{...row,source:"verified-segmented-ground-gap"});
      gapRecovered.push(row.name);
    }
  }
  const exactEU=rom.toString("ascii",0xac,0xb0)==="B24P" &&
    createHash("md5").update(rom).digest("hex")===RED_ROM_EU.md5;
  const squareOffsetsMatch=knownSquareOffsetsMatch(resources);
  const required=["A01P01","B01P01A","D01P01","H01P01",
    "S02","T00P01","T00P01c","T00P01m",
    "T01P01","T01P03","W06"];
  const anchors=required.filter(name=>resources.has(name));
  const verified=resources.size>=620&&anchors.length>=9&&
    (!exactEU||squareOffsetsMatch);
  const reason=verified?"verified":
    resources.size<620?"too-few-valid-map-records":
    anchors.length<9?"missing-independent-map-anchors":
    "known-European-Square-offsets-do-not-match";
  return {verified,reason,resources,segments,anchors,squareOffsetsMatch,
    candidatesExamined:candidates.length,gapRecovered};
}
function scanGroundDirectory(rom,rows) {
  const candidates=findGroundDirectoryCandidates(rom,rows);
  const exactEU=rom.toString("ascii",0xac,0xb0)==="B24P" &&
    createHash("md5").update(rom).digest("hex")===RED_ROM_EU.md5;
  const required=["A01P01","B01P01A","D01P01","H01P01","S02",
    "T00P01","T00P01c","T00P01m","T01P01","T01P03","W06"];
  const checked=candidates.map(({base,discovered})=>{
    const entries=FILE_NAMES.map((name,i)=>readGroundDirectorySlot(rom,base,i));
    const present=new Map(entries.filter(Boolean).map(row=>[row.name,row]));
    const squareCheck=knownSquareOffsetsMatch(present);
    const anchors=required.filter(name=>present.has(name));
    return {base,discovered,valid:present.size,anchors,
      squareCheck,entries:present,acceptable:present.size>=650 &&
        anchors.length>=9 && (!exactEU||squareCheck)};
  }).sort((a,b)=>b.valid-a.valid);
  return {candidates:checked,exactEU};
}
/** Index the full resource directory by known name/ordinal, explicitly
 * requiring the three independently verified European Square payloads.
 * A gap in a sequential string walk can no longer hide valid later maps. */
export function findRedGroundArchive(rom) {
  const diagnostic=inspectGroundFileDirectory(rom);
  const segmented=recoverSegmentedGroundDirectory(rom,diagnostic.groups);
  const {candidates}=scanGroundDirectory(rom,diagnostic.rows);
  const best=candidates.find(x=>x.acceptable);
  const native=inspectNativeGroundArchives(rom)[0];
  const recovered=native?new Map(native.rows.map(r=>[r.name,r])):best?.entries??(segmented.verified?segmented.resources:null);
  if(recovered){
    const dojo=resolveRegionalDojo(rom,native);
    if(dojo){
      for(const name of [dojo.bpl,dojo.bpc,dojo.bma,...dojo.bpa]){
        const row=native.rows.find(r=>r.name===name);
        if(row&&!recovered.has(name))recovered.set(name,row);
      }
    }
    const entries=[...recovered.values()];
    const offsets=[...new Set((native?.rows??entries).map(x=>x.payloadOffset))].sort((a,b)=>a-b);
    const bounds=new Map(offsets.map((offset,i)=>
      [offset,offsets[i+1]??rom.length]));
    return new Map(entries.map(row=>[row.name,{...row,
      length:bounds.get(row.payloadOffset)-row.payloadOffset}]));
  }
  if(rom.toString("ascii",0xac,0xb0)==="B24P" &&
      createHash("md5").update(rom).digest("hex")===RED_ROM_EU.md5) {
    return new Map(Object.entries(SQUARE_RESOURCES).map(([kind,name])=>{
      const {offset,length}=EU_POKEMON_SQUARE[kind];
      return [name,{name,nameOffset:null,recordOffset:null,romOffset:offset,
        payloadOffset:offset,length,source:"verified-european-offset"}];
    }));
  }
  fail("Ground FileArchive is not verified; run --diagnose for metadata");
}
/** Strictly parse BMA map geometry; 2x2 and 3x3 chunks, 1-2 bg layers.
 * Each NRL command describes pairs of 12-bit chunk IDs, delta-XOR per row.
 * This is the ROM's map, NOT a procedural replacement.
 */
export function decodeRedGroundBma(bytes) {
  if(!Buffer.isBuffer(bytes)||bytes.length<12)fail("Truncated BMA");
  const width=bytes[0],height=bytes[1],tileW=bytes[2],tileH=bytes[3];
  const columns=bytes[4],rows=bytes[5],layers=bytes.readUInt16LE(6);
  const hasData=bytes.readUInt16LE(8),collisions=bytes.readUInt16LE(10);
  if(![2,3].includes(tileW)||tileW!==tileH||!columns||!rows||
     columns>64||rows>64||layers<1||layers>2||
     width<1||height<1||width>columns*tileW||height>rows*tileH||
     width<=(columns-1)*tileW||height<=(rows-1)*tileH||
     hasData>2||collisions>2)
    fail(`Unsupported BMA chunk geometry/layer header: ${width}x${height} tiles, ${tileW}x${tileH} chunks, ${columns}x${rows} grid, layers=${layers}, data=${hasData}, collision=${collisions}`);
  let cursor=12;
  const readByte=()=>{if(cursor>=bytes.length)fail("Truncated BMA NRL stream");return bytes[cursor++];};
  const maps=[];
  for(let layer=0;layer<layers;layer++) {
    const matrix=[];
    for(let y=0;y<rows;y++){
      const row=[],previous=matrix[y-1];
      while(row.length<columns){
        const op=readByte();
        const pairs=op>=0xc0?op-0xbf:op>=0x80?op-0x7f:op+1;
        if(row.length+pairs*2>columns+(columns%2))fail("BMA chunk NRL row overflow");
        const repeated=op>=0x80&&op<0xc0;
        let value=repeated?readByte()|(readByte()<<8)|(readByte()<<16):0;
        for(let i=0;i<pairs;i++){
          if(op>=0xc0)value=readByte()|(readByte()<<8)|(readByte()<<16);
          const pair0=(op>=0x80?value&0xfff:0);
          const pair1=(op>=0x80?(value>>>12)&0xfff:0);
          const col=row.length;
          row.push(pair0^(previous?.[col]??0),pair1^(previous?.[col+1]??0));
        }
      }
      matrix.push(row);
    }
    maps.push(matrix.map(row=>row.slice(0,columns)));
  }
  // PMD Red src/ground_map.c, sub_80A5204: when hasDataLayer > 0,
  // one byte-valued tile grid precedes collision. NRL runs are row bounded,
  // and decoded deltas are XORed against the preceding row. Unlike the
  // 12-bit chunk grid, each command here describes individual bytes.
  const dataRows=[];
  const dataOffset=cursor;
  if(hasData>0){
    for(let y=0;y<height;y++){
      const row=[],previous=dataRows[y-1];
      while(row.length<width){
        const op=readByte();
        const count=op<0x80?op+1:op<0xc0?op-0x7f:op-0xbf;
        if(row.length+count>width)fail("BMA data NRL row overflow");
        const repeated=op>=0x80&&op<0xc0?readByte():0;
        for(let i=0;i<count;i++){
          const delta=op>=0xc0?readByte():repeated;
          row.push(delta^(previous?.[row.length]??0));
        }
      }
      dataRows.push(row);
    }
  }
  const collisionOffset=cursor;
  const collisionRows=[];
  {
    for(let layer=0;layer<collisions;layer++){
      const matrix=[];
      for(let y=0;y<height;y++){
        const row=[],prev=matrix[y-1];
        while(row.length<width){
          const op=readByte(),count=op<0x80?op+1:op-0x7f;
          if(row.length+count>width)fail("BMA collision row overflow");
          const bit=op>=0x80?1:0;
          for(let i=0;i<count;i++){
            const x=row.length;row.push(bit^(prev?.[x]??0));
          }
        }
        matrix.push(row);
      }
      collisionRows.push(matrix);
    }
  }
  return {widthTiles:width,heightTiles:height,
    chunkWidth:tileW,chunkHeight:tileH,widthChunks:columns,
    heightChunks:rows,numLayers:layers,hasDataLayer:hasData,
    declaredCollisionLayers:collisions,
    chunkLayers:maps,dataLayer:hasData>0?dataRows:null,
    dataLayerOffset:hasData>0?dataOffset:null,dataLayerBytes:collisionOffset-dataOffset,
    collisionOffset,collisionLayers:collisionRows,
    bytesConsumed:cursor,remainingBytes:bytes.length-cursor};
}

export function compactCollisionRectangles(matrix,tileSize=8){
  if(!matrix?.length||!matrix[0]?.length)return [];
  const width=matrix[0].length,output=[],active=new Map();
  for(let y=0;y<matrix.length;y++){
    if(matrix[y].length!==width)fail("Collision row widths differ");
    const next=new Map();
    for(let x=0;x<width;){
      if(matrix[y][x]===0){x++;continue;}
      const start=x++;
      while(x<width&&matrix[y][x]!==0)x++;
      const key=start+":"+x;
      const rect=active.get(key);
      next.set(key,rect?{...rect,height:rect.height+tileSize}:
        {x:start*tileSize,y:y*tileSize,width:(x-start)*tileSize,height:tileSize});
    }
    for(const [key,rect] of active)if(!next.has(key))output.push(rect);
    active.clear();for(const [key,v] of next)active.set(key,v);
  }
  return output.concat([...active.values()]);
}

/** Chunk-ID visualisation, not replacement/guess for the original map art. */
export function buildGroundTiled(bma) {
  const maxId=Math.max(0,...bma.chunkLayers.flat(2));
  if(maxId>4095)fail("BMA chunk identifier exceeds 12-bit format");
  const cols=16,rows=Math.ceil((maxId+1)/cols);
  const pixels=Buffer.alloc(cols*8*rows*8*4);
  for(let id=0;id<=maxId;id++){
    const sx=(id%cols)*8,sy=Math.floor(id/cols)*8;
    const color=[(id*67+29)&255,(id*131+61)&255,(id*197+47)&255];
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const p=((sy+y)*cols*8+(sx+x))*4;
      pixels[p]=color[0];pixels[p+1]=color[1];pixels[p+2]=color[2];pixels[p+3]=255;
    }
  }
  const layers=bma.chunkLayers.map((matrix,index)=>{
    const data=Array(bma.widthTiles*bma.heightTiles).fill(0);
    for(let cy=0;cy<bma.heightChunks;cy++)for(let cx=0;cx<bma.widthChunks;cx++){
      const gid=matrix[cy][cx]+1;
      for(let y=0;y<bma.chunkHeight;y++)for(let x=0;x<bma.chunkWidth;x++){
        const tx=cx*bma.chunkWidth+x,ty=cy*bma.chunkHeight+y;
        if(tx<bma.widthTiles&&ty<bma.heightTiles)data[ty*bma.widthTiles+tx]=gid;
      }
    }
    return {id:index+1,name:"BMA capa "+(index+1)+" (IDs, no arte)",
      type:"tilelayer",width:bma.widthTiles,height:bma.heightTiles,
      x:0,y:0,opacity:1,visible:index===0,data};
  });
  let id=layers.length;
  for(const [index,matrix] of bma.collisionLayers.entries()) {
    const objects=compactCollisionRectangles(matrix).map((rect,i)=>({
      id:i+1,rotation:0,visible:true,name:"Bloqueado",...rect}));
    layers.push({id:++id,name:"Colisiones ROM "+(index+1),
      type:"objectgroup",draworder:"topdown",x:0,y:0,
      opacity:0.45,visible:true,objects});
  }
  const map={
    type:"map",orientation:"orthogonal",renderorder:"right-down",
    tiledversion:"1.11.2",version:"1.10",infinite:false,
    width:bma.widthTiles,height:bma.heightTiles,tilewidth:8,tileheight:8,
    layers,nextlayerid:id+1,nextobjectid:Math.max(1,
      ...layers.filter(l=>l.type==="objectgroup")
        .flatMap(l=>l.objects.map(o=>o.id+1))),
    tilesets:[{firstgid:1,name:"BMA ID reference swatches (NOT actual game art)",
      image:"chunk-id-preview.png",imagewidth:cols*8,imageheight:rows*8,
      columns:cols,tilecount:maxId+1,tilewidth:8,tileheight:8,
      spacing:0,margin:0}],
    properties:[
      {name:"romGeometry",type:"bool",value:true},
      {name:"artReconstructed",type:"bool",value:false},
      {name:"note",type:"string",value:"Colour swatches identify original BMA chunk IDs; not the pixel art."},
    ]
  };
  return {map,atlas:encodeGroundPng(cols*8,rows*8,pixels)};
}
/** Keep the true BMA matrices in layout.json; the main editable map uses
 * real 8x8 tiles and preserves ROM collision objects. Tiled layers are
 * ordered bottom to top, with collision overlays hidden by default. */
export function buildOriginalGroundTiled(layout,graphics,reference=buildGroundTiled(layout).map) {
  const graphicLayers=[...graphics.layers].reverse().map((l,i)=>({
    id:i+1,name:"ROM graphics BMA "+(l.sourceLayer+1),type:"tilelayer",
    width:layout.widthTiles,height:layout.heightTiles,x:0,y:0,opacity:1,visible:true,data:l.data,
    properties:[{name:"bmaLayerIndex",type:"int",value:l.sourceLayer}]
  }));
  let objectId=1,layerId=graphicLayers.length;
  const collisionLayers=reference.layers.filter(l=>l.type==="objectgroup").map(l=>({
    ...l,id:++layerId,visible:false,objects:l.objects.map(o=>({...o,id:objectId++}))
  }));
  return {...reference,layers:[...graphicLayers,...collisionLayers],
    tilesets:[{firstgid:1,source:"tileset-original.tsj"}],
    nextlayerid:layerId+1,nextobjectid:objectId,
    properties:[
      {name:"romGeometry",type:"bool",value:true},
      {name:"artReconstructed",type:"bool",value:true},
      {name:"atlasPixelEquivalent",type:"bool",value:graphics.pixelEquivalent},
      {name:"note",type:"string",value:"Original palette-resolved tiles; first-frame equivalence verified. BPL palette animation and runtime priority not yet certified."}
    ]};
}
export function buildGroundCollisionPreview(bma) {
  const matrix=bma.collisionLayers[0];
  if(!matrix)return null;
  const width=bma.widthTiles,height=bma.heightTiles;
  const rgba=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const on=matrix[y][x]!==0;
    const c=on?[44,58,73]:[175,216,173],at=(y*width+x)*4;
    rgba[at]=c[0];rgba[at+1]=c[1];rgba[at+2]=c[2];rgba[at+3]=255;
  }
  return encodeGroundPng(width,height,rgba);
}
export function getResource(rom,index,name,type) {
  const entry=index.get(name);
  if(!entry)fail("Missing ground resource "+name);
  if(!Number.isInteger(entry.length)||entry.length<1||
     !Number.isInteger(entry.payloadOffset)||entry.payloadOffset<0||
     entry.payloadOffset+entry.length>rom.length)
    fail("Invalid ROM range for "+name);
  const limit=2*1024*1024;
  let bytes=rom.subarray(entry.payloadOffset,entry.payloadOffset+Math.min(entry.length,limit));
  // Last directory pointer is bounded by ROM EOF, not the end of the file.
  // For a BMA with no extra data stream, the decoder knows its exact end.
  if(entry.length>limit){
    if(type!=="bma")fail("Oversized unresolved ground resource "+name);
    const layout=decodeRedGroundBma(bytes);
    if(layout.hasDataLayer!==0)fail("Oversized BMA has undecoded extra data: "+name);
    bytes=bytes.subarray(0,layout.bytesConsumed);
    return {bytes,meta:{...entry,length:bytes.length,archiveUpperBound:entry.length}};
  }
  return {bytes,meta:entry};
}
function enforcePrivate(out) {
  const target=resolve(out),rel=relative(PRIVATE,target);
  if(!rel||rel===".."||rel.startsWith(".."+sep)||isAbsolute(rel))
    fail("Ground map output must stay inside the git-ignored local-rom-assets directory");
  return target;
}
async function writePrivate(path,contents,replace) {
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,contents,{flag:replace?"w":"wx"});
}
export async function exportGroundMap(rom,index,record,output,{replace=false}={}) {
  const dest=join(output,record.id.toLowerCase());
  try{
    await stat(join(dest,"map.tmj"));
    if(!replace)fail("Existing map "+record.id+"; rerun with --replace");
  }catch(e){if(e.code!=="ENOENT")throw e;}
  const names=[["bpl",record.bpl],["bpc",record.bpc],["bma",record.bma],
    ...record.bpa.map((name,i)=>["bpa"+(i+1),name])];
  const found=Object.fromEntries(names.map(([type,name])=>
    [type,{name,...getResource(rom,index,name,type)}]));
  const layout=decodeRedGroundBma(found.bma.bytes);
  const tiled=buildGroundTiled(layout);
  // Only emit a pixel-faithful image if the existing verified 4bpp renderer
  // can decode the resources; never substitute the swatch layer as art.
  let mapArt=null,artStatus="not-decoded",artError=null,bpcEncoding=null,bpcBytesConsumed=null;
  let graphicAssets=null,graphicError=null,originalTiled=null;
  {
    try {
      const real=renderGroundPixels(found.bpl.bytes,found.bpc.bytes,found.bma.bytes,layout,
        Array.from({length:4},(_,slot)=>{
          const name=record.bpa.find(name=>name.endsWith(String(slot+1)));
          return name?Object.values(found).find(resource=>resource.name===name)?.bytes:undefined;
        }),{packedEuropean:rom.toString("ascii",0xac,0xb0)==="B24P"});
      bpcEncoding=real.bpcEncoding;
      bpcBytesConsumed=real.bpcBytesConsumed;
      if(real.width===layout.widthTiles*8&&real.height===layout.heightTiles*8){
        mapArt=encodeGroundPng(real.width,real.height,real.rgba);
        artStatus="rendered-from-original-BPL-BPC-BMA";
        try{
          graphicAssets=buildGroundGraphicAtlas(real,layout);
          originalTiled=buildOriginalGroundTiled(layout,graphicAssets,tiled.map);
        }catch(e){graphicAssets=null;originalTiled=null;graphicError=e.message;}
      }
    }catch(e){artStatus="BPC graphics require further decoding";artError=e.message;}
  }
  let paletteAnimations=null,paletteAnimationError=null;
  try{paletteAnimations=decodeGroundPaletteAnimations(found.bpl.bytes);}
  catch(e){paletteAnimationError=e.message;}
  const metadata={
    schemaVersion:1,source:"private-owner-GBA-ROM",id:record.id,
    associationSource:record.associationSource??"reference-map-catalog",
    mapTableOffset:record.mapTableOffset??null,
    resources:Object.fromEntries(Object.entries(found).map(([kind,r])=>
      [kind,{name:r.name,romOffset:r.meta.payloadOffset,byteLength:r.bytes.length,sha256:createHash("sha256").update(r.bytes).digest("hex")}])),
    dimensions:[layout.widthTiles,layout.heightTiles],
    chunkSize:[layout.chunkWidth,layout.chunkHeight],
    chunkLayers:layout.numLayers,
    collisionLayers:layout.collisionLayers.length,
    collisionDeclared:layout.declaredCollisionLayers,
    extraDataLayer:layout.hasDataLayer,
    bmaBytesConsumed:layout.bytesConsumed,
    bmaBytesRemaining:layout.remainingBytes,
    artStatus,artError,bpcEncoding,bpcBytesConsumed,
    editableGraphics:!!originalTiled,graphicError,
    paletteAnimationError,paletteAnimationCount:paletteAnimations?.animations.length??0,
    atlasPixelEquivalent:graphicAssets?.pixelEquivalent??false,
    atlasTiles:graphicAssets?.tileset.tilecount??0,
    bpaAnimatedTiles:graphicAssets?.animations.tiles.filter(a=>a.animated&&a.frameTileIds.length>1).length??0,
    note:"map.tmj uses real tiles when editableGraphics is true. map-chunk-ids.tmj is the geometry-only reference. Exits/NPC/events not decoded.",
  };
  for(const [type,r] of Object.entries(found))
    await writePrivate(join(dest,type+".bin"),r.bytes,replace);
  await writePrivate(join(dest,"map.tmj"),JSON.stringify(originalTiled??tiled.map,null,2)+"\n",replace);
  await writePrivate(join(dest,"map-chunk-ids.tmj"),JSON.stringify(tiled.map,null,2)+"\n",replace);
  if(graphicAssets){
    await writePrivate(join(dest,"tileset-original.png"),graphicAssets.atlas,replace);
    await writePrivate(join(dest,"tileset-indices.4bpp"),graphicAssets.tileIndices,replace);
    await writePrivate(join(dest,"tileset-original.tsj"),JSON.stringify(graphicAssets.tileset,null,2)+"\n",replace);
    await writePrivate(join(dest,"palettes.json"),JSON.stringify(graphicAssets.palettes,null,2)+"\n",replace);
    await writePrivate(join(dest,"animations.json"),JSON.stringify(graphicAssets.animations,null,2)+"\n",replace);
    for(const layer of graphicAssets.layerImages)
      await writePrivate(join(dest,"layer-"+String(layer.sourceLayer+1).padStart(2,"0")+".png"),layer.png,replace);
  }
  if(paletteAnimations)await writePrivate(join(dest,"palette-animations.json"),JSON.stringify(paletteAnimations,null,2)+"\n",replace);
  await writePrivate(join(dest,"chunk-id-preview.png"),tiled.atlas,replace);
  await writePrivate(join(dest,"layout.json"),JSON.stringify({
    ...metadata,chunkLayers:layout.chunkLayers,
    collisions:layout.collisionLayers.map(layer=>layer.map(row=>row.join("")))
  },null,2)+"\n",replace);
  if(mapArt)await writePrivate(join(dest,"map-original.png"),mapArt,replace);
  const mask=buildGroundCollisionPreview(layout);
  if(mask)await writePrivate(join(dest,"collision-preview.png"),mask,replace);
  return {id:record.id,status:"exported",...metadata,output:dest,
    preview:mapArt?"map-original.png":mask?"collision-preview.png":"chunk-id-preview.png"};
}
function gallery(results) {
  const html=s=>String(s).replace(/[&<>"']/g,ch=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[ch]);
  const cards=results.map(r=>{
    if(r.status!=="exported")return '<article><h2>'+html(r.id)+
      '</h2><p>NO EXPORTADO: '+html(r.reason)+'</p></article>';
    const image=r.id.toLowerCase()+"/"+r.preview;
    return '<article><img loading="lazy" src="'+html(image)+
      '" alt="Previsualización geométrica" /><h2>'+html(r.id)+
      '</h2><p>'+html(r.dimensions.join(" × ")+" tiles")+" · "+
      html(r.artStatus)+' · '+(r.editableGraphics?"Tiled gráfico verificado":"Tiled geométrico")+'</p><small>'+
      (r.artStatus.startsWith("rendered")?"Imagen original comprobada":
        "Vista de colisiones o identificadores, NO arte original")+
      '</small><p><a href="'+html(r.id.toLowerCase())+'/map.tmj">Abrir archivo Tiled</a></p></article>';
  }).join("\n");
  return '<!doctype html><html lang="es"><head><meta charset="utf-8">'+
  '<title>Mapas GBA locales · Mondria</title><meta name="viewport" content="width=device-width">'+
  '<style>body{background:#131d28;color:#f0f4ef;font:15px system-ui;padding:22px}'+
  '.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}'+
  'article{border:1px solid #455463;background:#243343;border-radius:10px;padding:12px}'+
  'img{width:100%;height:155px;object-fit:contain;image-rendering:pixelated;background:#101824}'+
  'h2{font-size:17px}small{opacity:.8}a{color:#b7e1e8}</style></head><body>'+
  '<h1>Mapas de Mystery Dungeon Red Rescue — tu ROM</h1>'+
  '<p>Las vistas de colisión y los colores de chunk son datos de geometría;'+
  ' no equivalen a fondos renderizados. No incluye sprites ni NPCs.</p>'+
  '<div class="gallery">'+cards+'</div></body></html>';
}
export function parseGroundArgs(argv) {
  const o={rom:"",all:false,selection:null,out:DEFAULT_OUT,replace:false,diagnose:false,navigation:false};
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a==="--rom"||a==="--out"||a==="--map"){
      const value=argv[++i];
      if(!value||value.startsWith("--"))fail("Missing argument for "+a);
      if(a==="--rom")o.rom=value;
      else if(a==="--out")o.out=value;
      else o.selection=value.toUpperCase().split(/[,;\s]+/).map(x=>x.trim()).filter(Boolean);
    }else if(a==="--diagnose")o.diagnose=true;
    else if(a==="--navigation")o.navigation=true;
    else if(a==="--all")o.all=true;
    else if(a==="--replace")o.replace=true;
    else if(a==="--help")o.help=true;
    else fail("Unknown option "+a);
  }
  if(!o.help&&!o.rom)fail("Pass --rom \"D:\\pmd.gba\"");
  if(o.all&&o.selection)fail("Choose either --map or --all");
  if(o.navigation&&(o.all||o.selection||o.diagnose))fail("Choose --navigation independently of map extraction or diagnostics");
  return o;
}
export async function importRedGroundMaps(rom,options={}) {
  checkRom(rom);
  const output=enforcePrivate(options.out??DEFAULT_OUT);
  const archive=findRedGroundArchive(rom);
  if(archive.size<650) {
    process.stderr.write("WARNING: Only "+archive.size+
      " ground resources indexed. Running with partial fallback; "+
      "use --diagnose and share its metadata if maps are missing.\n");
  }
  const native=inspectNativeGroundArchives(rom)[0];
  const profile=resolveEuropeanMapProfile(rom,native);
  const excluded=profile?.excluded??[];
  const catalog=[...TABLE,...(profile?.extraMaps??[])];
  const identifiers=options.all?catalog.filter(m=>!excluded.some(e=>e.id===m.id)).map(x=>x.id):
    options.selection??DEFAULT_IDS;
  const regionalDojo=identifiers.includes("MAKUHITA_DOJO_INSIDE")?
    resolveRegionalDojo(rom,native):null;
  const selected=identifiers.map(id=>{
    const spec=catalog.find(row=>row.id===id);
    if(!spec)fail("Unknown original map ID: "+id);
    const exclusion=excluded.find(e=>e.id===id);
    return exclusion?{...spec,regionalExclusion:exclusion.reason}:id===regionalDojo?.id?regionalDojo:spec;
  });
  if(archive.size<650&&selected.some(record=>
      !archive.has(record.bpl)||!archive.has(record.bpc)||!archive.has(record.bma))) {
    const diagnosis=inspectGroundArchiveDiagnostics(rom);
    await writePrivate(join(output,"archive-diagnostic.json"),
      JSON.stringify(diagnosis,null,2)+"\n",true);
    fail("Only "+archive.size+" ground resources identified; expected 677. "+
      "No point attempting "+selected.length+" maps. "+
      "Run pnpm gba:maps --rom <ROM> --diagnose and share "+
      "tools/mystery-dungeon/local-rom-assets/ground-maps/archive-diagnostic.json "+
      "(metadata only).");
  }
  const results=[];
  for(const [i,record] of selected.entries()){
    process.stdout.write("Map "+(i+1)+"/"+selected.length+": "+record.id+"\n");
    if(record.regionalExclusion){
      results.push({id:record.id,status:"not-present-in-region",reason:record.regionalExclusion});
      process.stdout.write("  Not present in this region: "+record.regionalExclusion+"\n");
      continue;
    }
    try{
      const result=await exportGroundMap(rom,archive,record,output,
        {replace:!!options.replace});
      results.push(result);
    }catch(e){
      results.push({id:record.id,status:"not-exported",reason:e.message});
      process.stderr.write("  Not exported: "+e.message+"\n");
    }
  }
  const report={
    schemaVersion:1,type:"private-red-rescue-ground-map-import",
    gameCode:rom.toString("ascii",0xac,0xb0),
    romMd5:createHash("md5").update(rom).digest("hex"),
    mapDefinitions:TABLE.length,regionalMapDefinitions:catalog.length-excluded.length,
    excludedRegionalMaps:excluded,regionalExtraMaps:profile?.extraMaps.map(m=>m.id)??[],
    availableArchiveResources:archive.size,nativeArchiveResources:native?.count??null,
    archiveStatus:archive.size===(native?.count??677)?"complete-directory":archive.size>=650?"verified-with-gaps":"partial-directory",
    requested:selected.length,exported:results.filter(x=>x.status==="exported").length,
    failures:results.filter(x=>x.status==="not-exported").length,
    unavailable:results.filter(x=>x.status==="not-present-in-region").length,
    rendered:results.filter(x=>x.artStatus==="rendered-from-original-BPL-BPC-BMA").length,
    editable:results.filter(x=>x.editableGraphics).length,
    graphicFailures:results.filter(x=>x.status==="exported"&&!x.editableGraphics).length,
    paletteAnimationFailures:results.filter(x=>x.paletteAnimationError).length,results,
    note:"Original BMA geometry and collisions where decoded. BPC visual reconstruction is independent. No sprites or map transitions are inferred."
  };
  // A targeted import must not replace the full-catalog gallery/report.
  const reportName=options.all?"report.json":"report-selection.json";
  const galleryName=options.all?"gallery.html":"gallery-selection.html";
  await writePrivate(join(output,reportName),JSON.stringify(report,null,2)+"\n",true);
  await writePrivate(join(output,galleryName),gallery(results),true);
  return {output,archiveResources:archive.size,requested:selected.length,
    exported:report.exported,failures:report.failures,rendered:report.rendered,
    editable:report.editable,graphicFailures:report.graphicFailures,
    paletteAnimationFailures:report.paletteAnimationFailures,
    unavailable:report.unavailable,excludedRegionalMaps:excluded,regionalExtraMaps:report.regionalExtraMaps,
    gallery:join(output,galleryName),report:join(output,reportName)};
}
export async function importGroundNavigation(rom,options={}){
  checkRom(rom);
  const output=enforcePrivate(options.out??DEFAULT_OUT);
  const data=extractGroundNavigation(rom);
  const actors=annotateGroundActors(data.maps,locateGroundActorTable(rom));
  const scenarios=buildGroundActorScenarioEvidence(data.maps,data.arrivals?.stations??[]);
  const actorScripts=buildGroundActorScriptEvidence(rom,data.maps,data.scriptMapTable?.commandStride);
  const interactions=buildGroundActorInteractionEvidence(rom,actorScripts);
  const functions=buildGroundFunctionEvidence(rom,data.scriptMapTable?.commandStride,interactions);
  const conversations=buildGroundConversationCatalog(data.maps,actorScripts,interactions,functions);
  const story=buildGroundStoryEvidence(rom,data.maps,actorScripts,interactions,functions,actorScripts.stride);
  if(story.eventDivide?.semanticAudit){
    const audit=story.eventDivide.semanticAudit;
    audit.substationEvidence=buildGroundSubstationEvidence(rom,data.maps,data.scriptMapTable,audit.rescueJobFlow);
  }
  Object.assign(data.summary,actors.summary,scenarios.summary,actorScripts.summary,interactions.summary,functions.summary,conversations.summary,story.summary);
  // Read the original archive, not exported graphics or hand-edited Tiled.
  // Archive failures leave evidence intact and all graph bindings unknown.
  let bindings=new Map(),archive,graphicBindingError=null,conversion=null;
  const bindingDiagnostics=new Map();
  try{
    const native=inspectNativeGroundArchives(rom)[0];
    const profile=resolveEuropeanMapProfile(rom,native);
    if(profile){
      archive=findRedGroundArchive(rom);
      conversion=locateEuropeanGroundConversion(rom);
      bindings=bindEuropeanArrivalGraphics(rom,profile,data.scriptMapTable,TABLE,archive,conversion,bindingDiagnostics);
    }
  }catch(e){graphicBindingError=String(e.message??e);}
  if(story.eventDivide?.semanticAudit){
    const audit=story.eventDivide.semanticAudit;
    audit.concurrentCatalog=buildGroundConcurrentCatalogAudit(rom,functions,audit.substationEvidence,{
      scriptMapTable:data.scriptMapTable,conversion
    });
  }
  const collision=auditArrivalCollisions(data.arrivals.edges,bindings,
    name=>decodeRedGroundBma(getResource(rom,archive,name,"bma").bytes));
  data.arrivals.edges=collision.edges;
  Object.assign(data.arrivals.summary,collision.summary);
  Object.assign(data.summary,collision.summary);
  data.arrivals.collisionAudit={note:collision.note,graphicBindingError,conversion,bindingDiagnostics:[...bindingDiagnostics.values()]};
  const report={...data,gameCode:rom.toString("ascii",0xac,0xb0),
    romMd5:createHash("md5").update(rom).digest("hex")};
  const dest=join(output,"navigation");
  await writePrivate(join(dest,"actor-catalog.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...actors},null,2)+"\n",true);
  await writePrivate(join(dest,"actor-scenarios.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...scenarios},null,2)+"\n",true);
  await writePrivate(join(dest,"actor-scripts.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...actorScripts},null,2)+"\n",true);
  await writePrivate(join(dest,"actor-interactions.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...interactions},null,2)+"\n",true);
  await writePrivate(join(dest,"actor-functions.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...functions},null,2)+"\n",true);
  await writePrivate(join(dest,"actor-conversations.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...conversations},null,2)+"\n",true);
  await writePrivate(join(dest,"ground-story.json"),JSON.stringify({
    schemaVersion:1,romMd5:report.romMd5,gameCode:report.gameCode,...story},null,2)+"\n",true);
  // Separate generated inspection maps; never overwrite the original map.tmj.
  const tiledDir=join(dest,"tiled-generated");
  const overlayManifest={schemaVersion:1,source:"private-owner-GBA-ROM",
    romMd5:report.romMd5,gameCode:report.gameCode,maps:[],skipped:[],
    note:"Generated inspection maps. Group and sector visibility is disabled by default. No runtime activation."};
  const byHeader=new Map(report.maps.map(m=>[m.headerOffset,m]));
  const layouts=new Map();
  for(const b of report.scriptMapTable?.bindings??[]){
    const binding=bindings.get(b.nativeMapId),m=byHeader.get(b.headerOffset);
    if(!binding||!m){
      overlayManifest.skipped.push({nativeMapId:b.nativeMapId,scriptMap:b.id,
        reason:!m?"missing-script-header":bindingDiagnostics.get(b.nativeMapId)?.status??"unverified-binding",
        diagnostic:bindingDiagnostics.get(b.nativeMapId)??null});
      continue;
    }
    try{
      if(!layouts.has(binding.bma)){
        const resource=getResource(rom,archive,binding.bma,"bma");
        layouts.set(binding.bma,{layout:decodeRedGroundBma(resource.bytes),
          sha256:createHash("sha256").update(resource.bytes).digest("hex")});
      }
      const {layout,sha256}=layouts.get(binding.bma);
      const graphicDir=join(output,binding.graphicMap.toLowerCase());
      let image=null;
      // Only attach a preexisting reference PNG when its local metadata
      // matches the native BMA resource and dimensions. No art is invented.
      try{
        const meta=JSON.parse(await readFile(join(graphicDir,"layout.json"),"utf8"));
        if(meta.id===binding.graphicMap&&meta.resources?.bma?.sha256===sha256&&
          meta.dimensions?.[0]===layout.widthTiles&&meta.dimensions?.[1]===layout.heightTiles&&
          meta.artStatus==="rendered-from-original-BPL-BPC-BMA"){
          await stat(join(graphicDir,"map-original.png"));
          image=relative(tiledDir,join(graphicDir,"map-original.png")).split(sep).join("/");
        }
      }catch{}
      const overlay=buildNavigationTiled(m,binding,layout,{image,edges:report.arrivals.edges});
      const name=String(b.nativeMapId).padStart(3,"0")+"-"+binding.graphicMap.toLowerCase();
      await writePrivate(join(tiledDir,name+".tmj"),JSON.stringify(overlay.map,null,2)+"\n",true);
      await writePrivate(join(tiledDir,name+".unplaced.json"),JSON.stringify(overlay.unplaced,null,2)+"\n",true);
      overlayManifest.maps.push({nativeMapId:b.nativeMapId,scriptMap:m.id,graphicMap:binding.graphicMap,
        file:name+".tmj",unplacedFile:name+".unplaced.json",hasReferenceImage:!!image,
        counts:overlay.counts,unplaced:overlay.unplaced.length});
    }catch(e){overlayManifest.skipped.push({nativeMapId:b.nativeMapId,reason:String(e.message??e)});}
  }
  await writePrivate(join(tiledDir,"manifest.json"),JSON.stringify(overlayManifest,null,2)+"\n",true);
  report.summary.tiledNavigationMaps=overlayManifest.maps.length;
  report.summary.tiledNavigationSkipped=overlayManifest.skipped.length;
  report.summary.tiledNavigationWithReferenceImage=overlayManifest.maps.filter(m=>m.hasReferenceImage).length;
  report.tiledNavigation={manifest:join(tiledDir,"manifest.json"),...overlayManifest};
  await writePrivate(join(dest,"navigation-report.json"),JSON.stringify(report,null,2)+"\n",true);
  for(const map of report.maps)
    await writePrivate(join(dest,map.id.toLowerCase()+".json"),JSON.stringify(map,null,2)+"\n",true);
  await writePrivate(join(dest,"arrival-evidence.json"),JSON.stringify({
    schemaVersion:report.schemaVersion,romMd5:report.romMd5,gameCode:report.gameCode,
    ...report.arrivals},null,2)+"\n",true);
  return {output:dest,...report.summary,scriptMapTable:report.scriptMapTable,
    anchors:report.anchors,tiledManifest:join(tiledDir,"manifest.json"),report:join(dest,"navigation-report.json"),
    actorCatalog:join(dest,"actor-catalog.json"),actorScenarios:join(dest,"actor-scenarios.json"),actorScripts:join(dest,"actor-scripts.json"),actorInteractions:join(dest,"actor-interactions.json"),actorFunctions:join(dest,"actor-functions.json"),actorConversations:join(dest,"actor-conversations.json"),groundStory:join(dest,"ground-story.json"),arrivalEvidence:join(dest,"arrival-evidence.json")};
}
async function main(args){
  const options=parseGroundArgs(args);
  if(options.help){
    console.log("Usage: pnpm gba:maps --rom \"D:\\pmd.gba\" [--map \"POKEMON_SQUARE PELIPPER_POST_OFFICE\" | --all] [--replace] [--diagnose | --navigation]");
    return;
  }
  const bytes=await readFile(resolve(options.rom));
  const rom=bytes.subarray(0,2).toString("ascii")==="PK"
    ?readRomFromZip(bytes):bytes;
  if(options.navigation){
    const result=await importGroundNavigation(rom,options);
    console.log(JSON.stringify(result,null,2));
    if(!result.verifiedHeaders)process.exitCode=1;
    return;
  }
  if(options.diagnose) {
    console.log(JSON.stringify(inspectGroundArchiveDiagnostics(rom),null,2));
    return;
  }
  const result=await importRedGroundMaps(rom,options);
  console.log(JSON.stringify(result,null,2));
  if(result.exported===0&&result.failures>0&&result.archiveResources>3)process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{
    console.error("GBA map extraction failed: "+e.message);process.exitCode=1;
  });
