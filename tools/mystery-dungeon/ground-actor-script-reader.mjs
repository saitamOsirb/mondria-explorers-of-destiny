import { readBoundedStationCommands } from "./ground-arrival-reader.mjs";
import { isGroundLocalizedTextOpcode, readEuropeanMessageBlock } from "./ground-localized-text-reader.mjs";

// Reference: pret/pmd-red 69fd3c11cb8d90fc727984344ef5f3e90226f2c8,
// src/ground_lives.c GroundLives_Add. Direct pointers are ScriptCommand*,
// not ScriptRef*. A null pointer does not mean the actor cannot interact.
const SLOT_DEFINITIONS=[
  ["initialization",null],["movement","LIVES_MOVE_NORMAL"],
  ["conversation","INCOMPLETE_TALK"],["reply","LIVES_REPLY_NORMAL"]
];
// A neighboring verified record is a ceiling, not proof of array length.
// Never guess a length from the first RET (branches may follow it).
const ACTOR_TERMINALS=[0xe9,0xeb,0xee,0xef,0xf0,0xf1];
export function inspectActorScriptSpan(rom,offset,boundary,stride){
  if(!boundary)return {status:"no-next-known-record",commands:[]};
  function inspect(end){
    const decoded=readBoundedStationCommands(rom,{scriptOffset:offset,refOffset:end},stride,
      {terminalOpcodes:ACTOR_TERMINALS});
    if(decoded.status!=="bounded")return decoded;
    const commands=decoded.commands.map(c=>({...c,pointerWords:Array.from({length:(stride-12)/4},
      (_,i)=>rom.readUInt32LE(c.offset+12+i*4))}));
    if(commands.some(c=>{
      if(stride===24&&isGroundLocalizedTextOpcode(c.op))
        return readEuropeanMessageBlock(rom,c.offset).status!=="validated-five-language-block";
      return c.pointerWords.some(v=>v!==0&&(v<0x08000000||v-0x08000000>=rom.length));
    }))return {status:"invalid-pointer-word-in-span",commands:[]};
    return {status:"structural-span-candidate",commands};
  }
  const original=inspect(boundary.offset);
  if(original.status==="structural-span-candidate")return {...original,boundary};
  // Strings are stored after commands in B24P. Recover a tighter ceiling
  // only from a validated, local, forward text block. Do not stop at RET.
  if(stride===24&&Number.isInteger(offset)&&offset>=0&&offset%4===0){
    let textStart=boundary.offset;
    const max=Math.min(boundary.offset,rom.length,offset+24*4096);
    for(let at=offset;at+24<=Math.min(max,textStart);at+=24){
      const op=rom[at];
      if(op>0xf6)break;
      if(!isGroundLocalizedTextOpcode(op))continue;
      const block=readEuropeanMessageBlock(rom,at,boundary.offset);
      if(block.status!=="validated-five-language-block")continue;
      if(block.baseOffset>=at+24&&block.baseOffset<textStart&&(block.baseOffset-offset)%24===0)
        textStart=block.baseOffset;
    }
    if(textStart<boundary.offset){
      const recovered=inspect(textStart);
      if(recovered.status==="structural-span-candidate"&&
        recovered.commands.filter(c=>isGroundLocalizedTextOpcode(c.op)).every(c=>{
          const b=readEuropeanMessageBlock(rom,c.offset,boundary.offset);
          return b.status==="validated-five-language-block"&&b.baseOffset>=textStart;
        }))return {...recovered,boundary:{offset:textStart,kinds:["validated-localized-text-start"]},
          enclosingBoundary:boundary,recovery:"localized-text-boundary"};
    }
  }
  return {...original,boundary};
}
export function buildGroundActorScriptEvidence(rom,maps,stride){
  const refs=new Map(),scripts=new Map(),unlinkedSectors=[];
  const validStride=[16,24].includes(stride);
  const recordStarts=new Map();
  function addStart(offset,kind){
    if(!Number.isInteger(offset)||offset<0||offset>=rom.length)return;
    if(!recordStarts.has(offset))recordStarts.set(offset,new Set());
    recordStarts.get(offset).add(kind);
  }
  function addRef(ref){
    if(!Number.isInteger(ref?.scriptOffset)||!Number.isInteger(ref?.refOffset))return;
    addStart(ref.scriptOffset,"script-ref-target");addStart(ref.refOffset,"script-ref-record");
    if(!refs.has(ref.scriptOffset))refs.set(ref.scriptOffset,new Set());
    refs.get(ref.scriptOffset).add(ref.refOffset);
  }
  for(const m of maps){
    addStart(m.headerOffset,"map-header");
    for(const g of m.groups)for(const s of g.sectors){
      for(const ref of s.stations??[])addRef(ref);
      for(const kind of ["lives","objects","effects","events"])for(const entity of s[kind]??[]){
        addStart(entity.offset,kind+"-record");
        for(const offset of entity.scriptOffsets??[])addStart(offset,kind+"-script-target");
        if(kind==="events")addRef(entity.ref);
      }
    }
  }
  const ordered=[...recordStarts.keys()].sort((a,b)=>a-b);
  const nextRecords=new Map(ordered.slice(0,-1).map((offset,i)=>[offset,{
    offset:ordered[i+1],kinds:[...recordStarts.get(ordered[i+1])].sort()
  }]));
  const roles=Object.fromEntries(SLOT_DEFINITIONS.map(([role])=>[role,{direct:0,defaultRoutine:0,absent:0,invalid:0}]));
  let placements=0,withDirect=0,withConversation=0,unlinked=0,unlinkedWithDirect=0;
  function inspect(offset){
    if(scripts.has(offset))return scripts.get(offset);
    const boundaries=[...(refs.get(offset)??[])].sort((a,b)=>a-b);
    const entry={scriptOffset:offset,status:"unverified-script-bound",referenceBoundaries:boundaries,
      firstCommand:null,commands:[],spanCandidate:null,uses:[]};
    if(!validStride)entry.status="unverified-command-format";
    else if(!Number.isInteger(offset)||offset<0||offset%4!==0||offset+stride>rom.length)entry.status="invalid-script-pointer";
    else {
      const raw=rom.subarray(offset,offset+stride);
      // Only the first fixed-size record can be inspected without a bound.
      entry.firstCommand={offset,opcode:raw[0],argByte:raw[1],argShort:raw.readInt16LE(2),
        arg1:raw.readInt32LE(4),arg2:raw.readInt32LE(8),rawHex:raw.toString("hex")};
      if(boundaries.length===1){
        const decoded=readBoundedStationCommands(rom,{scriptOffset:offset,refOffset:boundaries[0]},stride);
        entry.status=decoded.status;entry.commands=decoded.commands;
      }else if(boundaries.length>1)entry.status="ambiguous-script-bound";
      else entry.spanCandidate=inspectActorScriptSpan(rom,offset,nextRecords.get(offset),stride);
    }
    scripts.set(offset,entry);return entry;
  }
  for(const m of maps)for(const g of m.groups)for(const s of g.sectors){
    const missing=[];
    for(const live of s.lives??[]){
      placements++;
      const identity={map:m.id,headerOffset:m.headerOffset,group:g.group,sector:s.sector,actorId:live.kind,sourceOffset:live.offset};
      const slots=SLOT_DEFINITIONS.map(([role,defaultRoutine],slot)=>{
        const offset=live.scriptOffsets?.[slot];
        const item={slot,role,scriptOffset:offset??null,defaultRoutine:null,status:"missing-slot-record",active:false};
        if(offset===null){
          item.status=defaultRoutine?"reference-default-routine":"no-explicit-initialization";
          item.defaultRoutine=defaultRoutine;
          roles[role][defaultRoutine?"defaultRoutine":"absent"]++;
        }else if(Number.isInteger(offset)&&offset>=0){
          const script=inspect(offset);
          item.status=script.status==="invalid-script-pointer"?"invalid-script-pointer":"direct-script-reference";
          item.scriptStatus=script.status;
          roles[role][item.status==="direct-script-reference"?"direct":"invalid"]++;
          script.uses.push({...identity,slot,role});
        }else roles[role].invalid++;
        return item;
      });
      const direct=slots.some(q=>q.status==="direct-script-reference");
      if(direct)withDirect++;
      if(slots[2].status==="direct-script-reference")withConversation++;
      live.actorScripts=slots;
      if(live.actorScenario?.selectionSiteCount===0){
        unlinked++;if(direct)unlinkedWithDirect++;
        missing.push({...identity,actor:live.actor??null,position:live.position??null,slots,active:false});
      }
    }
    if(missing.length)unlinkedSectors.push({map:m.id,headerOffset:m.headerOffset,group:g.group,sector:s.sector,
      stationCount:(s.stations??[]).length,placements:missing,active:false});
  }
  const entries=[...scripts.values()].sort((a,b)=>a.scriptOffset-b.scriptOffset);
  const spanStatuses={};
  for(const entry of entries)if(entry.spanCandidate){
    const status=entry.spanCandidate.status;
    spanStatuses[status]=(spanStatuses[status]??0)+1;
  }
  return {status:"static-actor-script-evidence",stride:validStride?stride:null,roles,scripts:entries,unlinkedSectors,spanStatuses,
    summary:{actorScriptPlacements:placements,actorScriptSlots:placements*4,actorPlacementsWithDirectScript:withDirect,
      actorPlacementsWithConversationScript:withConversation,actorUniqueScriptPointers:entries.length,
      actorBoundedScriptPointers:entries.filter(s=>s.status==="bounded").length,
      actorStructuralSpanCandidates:spanStatuses["structural-span-candidate"]??0,
      actorTextBoundSpanCandidates:entries.filter(s=>s.spanCandidate?.recovery==="localized-text-boundary").length,
      actorUnlinkedPlacements:unlinked,actorUnlinkedPlacementsWithDirectScript:unlinkedWithDirect,
      actorUnlinkedSectors:unlinkedSectors.length},
    note:"Slot roles and fallback names are reference-derived. Direct pointers are not ScriptRefs; only exact independently known unique ScriptRef boundaries permit bounded decoding. Neighbor-record spans are separate unverified structural candidates, never promoted to bounded scripts. Validated B24P localized text blocks can provide tighter candidate ceilings. No reachability, defaults or actor activation is evaluated."};
}
