// B24P01 owner evidence: navigation-report.json and actor-scripts.json.
// The map at native 10 is a DIFFERENT exterior script header. Early story
// lives on native 9, groups 16/17/18/19 (US reference groups 17/18/19/20).
// These are verified pointers/neighbor ceilings, NOT certified script lengths.
import {isGroundLocalizedTextOpcode,readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {isPostRescueVariant} from "./ground-post-rescue-variants.mjs";
export const BASE_B24P_MAP={nativeMapId:9,headerOffset:4096032};
const ranges=[
 {id:"formation-station",group:16,station:true,start:3723708,end:3724664,steps:[6]},
 {id:"formation-hero",group:16,actor:0,slot:0,start:3724892,end:3750436,steps:[3,4,5]},
 {id:"morning-hero",group:17,actor:0,slot:0,start:3752644,end:3772520,steps:[8,9]},
 {id:"morning-pelipper",group:17,actor:55,slot:0,start:3774368,end:3775016,steps:[9]},
 {id:"mailbox-reminder",group:18,actor:34,slot:2,start:3775124,end:3776076,steps:[10]},
 {id:"letter-hero",group:19,actor:0,slot:0,start:3780000,end:3786084,steps:[10]}
];
// Validate the actual owner ROM map table and placement pointers before
// accessing the scoped ranges. Their ceilings were obtained from adjacent
// records, not a presumed constant regional group shift.
export function validateBaseEvidence(nav){
 const table=nav.scriptMapTable;
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||!table.bindings?.some(b=>b.nativeMapId===BASE_B24P_MAP.nativeMapId&&b.headerOffset===BASE_B24P_MAP.headerOffset))throw Error("B24P early-base binding not verified");
 const map=nav.maps?.find(m=>m.nativeMapId===BASE_B24P_MAP.nativeMapId&&m.headerOffset===BASE_B24P_MAP.headerOffset);
 if(!map)throw Error("Missing early-base map header");
 const starts=new Set([map.headerOffset]);
 for(const g of map.groups)for(const s of g.sectors){
  for(const ref of s.stations??[]){starts.add(ref.scriptOffset);starts.add(ref.refOffset);}
  for(const kind of ["lives","objects","effects","events"])for(const a of s[kind]??[]){
   starts.add(a.offset);for(const at of a.scriptOffsets??[])starts.add(at);
   if(a.ref){starts.add(a.ref.scriptOffset);starts.add(a.ref.refOffset);}
  }
 }
 for(const range of ranges){
  const sector=map.groups.find(g=>g.group===range.group)?.sectors.find(s=>s.sector===0);
  const present=range.station?sector?.stations?.some(s=>s.scriptOffset===range.start&&s.refOffset===range.end):sector?.lives?.some(a=>a.kind===range.actor&&a.scriptOffsets?.[range.slot]===range.start);
  if(!present||!starts.has(range.end)||[...starts].some(at=>Number.isInteger(at)&&at>range.start&&at<range.end))throw Error("Early-base evidence changed: "+range.id);
 }
 return ranges;
}
// Message-only recovery: a complete script may be undecodable due to an
// unrelated opcode/branch. A candidate still needs command alignment, a
// recognized message opcode, and five validated contiguous translations.
// Exact reference matching is a second independent gate. No execution.
export function collectMessageCandidates(rom,start,end){
 if(!Number.isInteger(start)||start<0||start%4||!Number.isInteger(end)||end>rom.length||end<=start||end-start>24*4096)throw Error("Invalid message candidate bounds");
 const blocks=[];let previous=null,invalid=0,ceiling=end,branch=null;
 for(let at=start;at+24<=ceiling;at+=24){
  const op=rom[at],variant=isPostRescueVariant(op,previous);previous=op;
  if([0xcf,0xd6,0xd7,0xd8].includes(op))branch={offset:at,op,variable:op===0xcf?rom.readInt16LE(at+2):rom.readInt32LE(at+8),textType:rom[at+1],speaker:rom.readInt32LE(at+4)};
  else if(!variant&&op!==0xd9)branch=null;
  if(!variant&&!isGroundLocalizedTextOpcode(op))continue;
  const block=readEuropeanMessageBlock(rom,at,rom.length,{conditionalMessage:variant,allowControlOnly:true});
  if(!["validated-five-language-block","validated-five-language-structural-block"].includes(block.status)){invalid++;continue;}
  const p=block.baseOffset;
  if(p>=start&&p<at+24||p<start&&block.endOffset>start||p>=at+24&&p<end&&block.endOffset>end){invalid++;continue;}
  if(p>=at+24&&p<ceiling)ceiling=p;
  blocks.push({...block,offset:at,op,arg:rom.readInt16LE(at+2),branch:branch?{...branch}:null});
 }
 return {blocks,invalid};
}
export function earlyBaseBlocks(rom,nav){
 const byStep={},byScope={},diagnostics=[];
 for(const range of validateBaseEvidence(nav)){
  const result=collectMessageCandidates(rom,range.start,range.end);
  byScope[range.id]=result.blocks;
  for(const step of range.steps)(byStep[step]??=[]).push(...result.blocks);
  diagnostics.push({id:range.id,group:range.group,start:range.start,neighborCeiling:range.end,candidates:result.blocks.length,invalid:result.invalid});
 }
 return {byStep,byScope,diagnostics};
}
