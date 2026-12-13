// Reference: pret/pmd-red@69fd3c11, ground_data_b01p01a_station.h,
// GS9 g17/18/19/20 and include/data_script.h. Match structural signatures,
// not US group numbers, map IDs or coordinates. No runtime effects.
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {extractGroundNavigation,decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {inspectActorScriptSpan} from "./ground-actor-script-reader.mjs";
import {postRescueProbe} from "./probe-post-rescue-scenes.mjs";

const MD5="9837da1fdfe900c52f2109d9718d4e85";
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const signatures=[
 {name:"team-formation",referenceGroup:17,ops:[0x3b,8,12,0x44,0x22,0xe3,0x3b,0x48,0x23,0x26,0x2d,0x2d,0xdb,0x30,0xdb,0x25,0xef],
  prefix:[0x3b,8,12,0x44,0x22,0xe3]},
 {name:"first-morning",referenceGroup:18,ops:[0xab,0xa6,0xa6,0xa6,0xa6,8,12,0x44,0x22,0xe3,0x10,0xea,0xef],
  prefix:[0xab,0xa6,0xa6,0xa6,0xa6,8,12,0x44,0x22,0xe3]},
 {name:"first-rescue-request",referenceGroup:20,ops:[12,0xe3,0xaf,0xa9,4,0xef],
  prefix:[12,0xe3,0xaf,0xa9,4]}
];
const withoutDebug=commands=>commands.filter(c=>c.op!==0xf6);
const normalized=commands=>withoutDebug(commands).filter(c=>c.op!==0x39);
const basic=c=>({offset:c.offset,opcode:c.op,argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2});
function operandsMatch(name,c){
 if(name==="team-formation")return c[0]?.argByte===0x39&&c[0]?.argShort===4&&c[2]?.argShort===-1&&c[2]?.argByte===0&&
  c[4]?.argByte===1&&c[4]?.argShort===30&&c[5]?.argShort===3;
 if(name==="first-morning")return c[0]?.argShort===0&&c[0]?.arg1===-1&&c[6]?.argShort===-1&&[255,-1].includes(c[6]?.argByte)&&
  c[8]?.argByte===1&&c[8]?.argShort===30&&c[9]?.argShort===3;
 return c[0]?.argShort===-1&&c[0]?.argByte===0&&c[1]?.argShort===3&&c[2]?.argByte===1&&
  c[3]?.arg1===3&&c[3]?.arg2===6&&c[4]?.argShort===30&&c[4]?.arg1===1;
}
export function classifyBaseStoryStation(commands,{complete=true}={}){
 const c=normalized(commands),ops=c.map(x=>x.op);
 return signatures.flatMap(s=>{
  const prefix=same(ops.slice(0,s.prefix.length),s.prefix);
  if(!prefix||!operandsMatch(s.name,c))return [];
  return [{name:s.name,referenceGroup:s.referenceGroup,
   status:complete&&same(ops,s.ops)?"full-station-signature-candidate":"station-prefix-candidate",
   active:false}];
 });
}
function readStation(rom,ref){
 const direct=readBoundedStationCommands(rom,ref,24);
 if(direct.status==="bounded")return direct;
 const recovered=inspectActorScriptSpan(rom,ref.scriptOffset,{offset:ref.refOffset,kinds:["station-ref"]},24);
 if(recovered.status==="structural-span-candidate")return recovered;
 // A bounded prefix is diagnostic only. Never infer a terminal from it.
 const start=ref.scriptOffset,end=ref.refOffset;
 const commands=[];
 if(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&start%4===0&&end>start&&end<=rom.length){
  for(let at=start;at+24<=Math.min(end,start+24*12);at+=24){
   const op=rom[at];if(op>0xf6)break;
   commands.push({offset:at,op,argByte:rom[at+1],argShort:rom.readInt16LE(at+2),arg1:rom.readInt32LE(at+4),arg2:rom.readInt32LE(at+8)});
  }
 }
 return {status:"unresolved-station-bound",commands,reason:recovered.status};
}
export function discoverBaseStoryStations(rom,table,{decode=decodeGroundScriptHeader,read=readStation}={}){
 if(table?.profile!=="B24P-split-town-and-base"||table.commandStride!==24||!Array.isArray(table.bindings))
  throw Error("Unverified base navigation profile");
 const headers=new Map();
 for(const b of table.bindings.filter(b=>["TEAM_BASE_OUTSIDE","TEAM_BASE_OUTSIDE_EU_VARIANT"].includes(b.id))){
  const at=table.offset+b.nativeMapId*4;
  if(!Number.isInteger(at)||at<0||at+4>rom.length||rom.readUInt32LE(at)!==0x08000000+b.headerOffset)
   throw Error("Base table binding mismatch");
  if(!headers.has(b.headerOffset))headers.set(b.headerOffset,[]);
  headers.get(b.headerOffset).push(b.nativeMapId);
 }
 const inventory=[],candidates=[],unreadable=[];
 for(const [headerOffset,nativeMapIds] of headers){
  let header;
  try{header=decode(rom,headerOffset,24);}catch(e){unreadable.push({headerOffset,nativeMapIds,error:String(e.message??e)});continue;}
  for(const g of header.groups)for(const s of g.sectors){
   for(const ref of s.stations??[]){
    const result=read(rom,ref),complete=["bounded","structural-span-candidate"].includes(result.status);
    const identity={headerOffset,nativeMapIds,group:g.group,sector:s.sector,stationOffset:ref.scriptOffset,stationType:ref.type};
    const commands=result.commands??[];
    inventory.push({...identity,status:result.status,commandCount:commands.length,opcodes:withoutDebug(commands).map(c=>c.op),active:false});
    if(s.sector!==0||ref.type!==7)continue;
    for(const match of classifyBaseStoryStation(commands,{complete})){
     const calls=commands.filter(c=>c.op===0xea).map(c=>({group:c.argShort,sector:c.argByte,offset:c.offset}));
     candidates.push({...identity,...match,stationStatus:result.status,commands:commands.map(basic),
      selectedMapIds:commands.filter(c=>c.op===8).map(c=>c.arg1),
      calls,sectors:g.sectors.map(sec=>({sector:sec.sector,actors:(sec.lives??[]).map(a=>({kind:a.kind,directionRaw:a.directionRaw,position:a.position,scriptOffsets:a.scriptOffsets})),
       effects:(sec.effects??[]).map(a=>({kind:a.kind,position:a.position,scriptOffsets:a.scriptOffsets}))})),active:false});
    }
   }
  }
 }
 const targets=[];
 function add(c,group){
  const nativeMapId=c.nativeMapIds.includes(c.selectedMapIds?.[0])?c.selectedMapIds[0]:c.nativeMapIds[0];
  if(!Number.isInteger(group)||group<0)return;
  let t=targets.find(t=>t.nativeMaps[0]===nativeMapId);
  if(!t){t={label:"base-story-candidate",referenceMap:9,nativeMaps:[nativeMapId],groups:[]};targets.push(t);}
  if(!t.groups.includes(group))t.groups.push(group);
 }
 for(const c of candidates){add(c,c.group);for(const call of c.calls)add(c,call.group);}
 return {status:"base-story-station-evidence",active:false,uniqueHeaders:headers.size,
  scannedStations:inventory.length,unreadable,candidates,inventory,targets,
  note:"Full and prefix signatures are candidates, not reachability or regional mapping certification."};
}
export function inspectBaseStory(rom,nav){
 const discovery=discoverBaseStoryStations(rom,nav.scriptMapTable);
 const probe=postRescueProbe(rom,nav,{selectedTargets:discovery.targets,scanReunion:false});
 const formations=discovery.candidates.filter(c=>c.name==="team-formation").map(c=>{
  const scene=probe.scenes.find(s=>s.headerOffset===c.headerOffset),g=scene?.groups.find(g=>g.group===c.group);
  const slots=(g?.sectors??[]).flatMap(s=>s.actors.flatMap(a=>a.slots.map(slot=>({sector:s.sector,kind:a.kind,role:slot.role,scriptOffset:slot.scriptOffset,status:slot.status,commands:slot.commands}))));
  return {headerOffset:c.headerOffset,group:c.group,decisionSites:slots.flatMap(s=>s.commands.filter(q=>[0xd8,0xd9,0x3e,0x0d,0xb0,0xa9].includes(q.opcode)).map(q=>({sector:s.sector,kind:s.kind,...q}))),
   unresolvedDirectSlots:slots.filter(s=>s.scriptOffset!==null&&!s.commands.length).map(({commands,...s})=>s),active:false};
 });
 return {version:1,scene:"base-story-reconstruction",active:false,romMd5:MD5,discovery,scenes:probe.scenes,formations,
  note:"Structural report only; no game text, images, ROM bytes, execution or campaign writes."};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error("Usage: node inspect-base-story-scenes.mjs <B24P ROM>");
 const rom=await readFile(process.argv[2]);
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)throw Error("Expected verified B24P ROM");
 console.log(JSON.stringify(inspectBaseStory(rom,extractGroundNavigation(rom)),null,2));
}
