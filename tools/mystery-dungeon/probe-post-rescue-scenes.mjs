import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {extractGroundNavigation,decodeGroundScriptHeader} from "./ground-navigation-reader.mjs";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {inspectActorScriptSpan,buildGroundActorScriptEvidence} from "./ground-actor-script-reader.mjs";
import {isGroundLocalizedTextOpcode,readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {recoverB24PSubstation} from "./ground-substation-recovery.mjs";

import {discoverPostRescueReunion} from "./ground-post-rescue-discovery.mjs";

import {inspectPostRescueVariants,isPostRescueVariant} from "./ground-post-rescue-variants.mjs";

import {buildRecordIndex} from "./ground-cue-evidence.mjs";
import {verifyObservedReunion,auditPostRescueGroup} from "./ground-post-rescue-audit.mjs";

import {discoverBaseStoryGroups} from "./ground-post-rescue-base-mapping.mjs";
import {auditPostRescueLinks} from "./ground-post-rescue-links.mjs";

const MD5="9837da1fdfe900c52f2109d9718d4e85";
// Existing account-ground-story.ts cites reference GS178 g3, GS9
// g17/18/20 and GS12 g2/3. B24P base aliases are independently verified;
// the reunion binding was observed in the owner ROM and is revalidated below.
export const POST_RESCUE_TARGETS=[
 {label:"reunion",referenceMap:178,nativeMaps:[183],groups:[3]},
 {label:"base-exterior",referenceMap:9,nativeMaps:[10],groups:[17,18,20]},
 {label:"base-interior",referenceMap:12,nativeMaps:[13],groups:[2,3]},
];
export function summarizeCommands(rom,commands,{allowStructural=false}={}){
 return commands.map((c,i)=>{
  const variant=isPostRescueVariant(c.op,commands[i-1]?.op);
  const message=isGroundLocalizedTextOpcode(c.op)||variant?
   readEuropeanMessageBlock(rom,c.offset,rom.length,{conditionalMessage:variant,allowControlOnly:variant||allowStructural}):null;
  return {offset:c.offset,opcode:c.op,argByte:c.argByte,argShort:c.argShort,arg1:c.arg1,arg2:c.arg2,
   ...(message?{message:{status:message.status,languages:(message.translations??[]).map(t=>({language:t.language,offset:t.offset,byteLength:t.byteLength,unknownTokenCount:t.unknownTokenCount??null}))}}:{})};
 });
}
export function postRescueProbe(rom,nav,{selectedTargets=POST_RESCUE_TARGETS,scanReunion=true}={}){
 if(nav.scriptMapTable?.profile!=="B24P-split-town-and-base"||nav.scriptMapTable.commandStride!==24||
    !Number.isInteger(nav.scriptMapTable.offset))throw Error("Unverified B24P navigation profile");
 const table=nav.scriptMapTable;
 const scenes=[];
 const reunionDiscovery=scanReunion?discoverPostRescueReunion(rom,table):{status:"not-requested",candidates:[],active:false};
 const reunionVerified=scanReunion&&verifyObservedReunion(reunionDiscovery);
 const targets=selectedTargets.map(t=>({...t,nativeMaps:[...t.nativeMaps]}));
 // Include each matching alias as diagnostic evidence, never certify it.
 for(const c of reunionDiscovery.candidates){
  let target=targets.find(t=>t.label==="reunion"&&t.groups.includes(c.group));
  if(!target){target={label:"reunion",referenceMap:178,nativeMaps:[],groups:[c.group]};targets.push(target);}
  for(const id of c.nativeMapIds)if(!target.nativeMaps.includes(id))target.nativeMaps.push(id);
 }
 for(const target of targets)for(const nativeMapId of target.nativeMaps){
  const row={label:target.label,referenceMap:target.referenceMap,nativeMapId,groups:[],active:false};
  scenes.push(row);
  const binding=table.bindings.find(b=>b.nativeMapId===nativeMapId);
  const at=table.offset+nativeMapId*4;
  if(at<0||at+4>rom.length){row.status="out-of-range";continue;}
  const offset=rom.readUInt32LE(at)-0x08000000;
  if(offset<0||offset%4||offset+12>rom.length){row.status="invalid-pointer";continue;}
  row.headerOffset=offset;
  if(target.label==="reunion"&&nativeMapId===183&&!reunionVerified){row.status="reunion-binding-not-corroborated";continue;}
  if(binding&&binding.headerOffset!==offset){row.status="binding-mismatch";continue;}
  try{
   const header=decodeGroundScriptHeader(rom,offset,24);
   const map={...header,id:"native-"+nativeMapId};
   const evidence=buildGroundActorScriptEvidence(rom,[map],24);
   const bounds=buildRecordIndex(header);
   const scripts=new Map(evidence.scripts.map(s=>[s.scriptOffset,s]));
   row.status=binding?"verified-header-reference":target.label==="reunion"&&nativeMapId===183&&reunionVerified?"corroborated-reunion-header":"candidate-header-only";
   const groupIds=new Set(target.groups);
   if(target.label==="base-exterior"){
    row.referenceGroupDiscovery=discoverBaseStoryGroups(header);
    // V5 placement-only matching was insufficient. Inspect adjacent native groups
    // explicitly as diagnostics, without declaring any regional mapping.
    for(const g of header.groups)if(g.group>=15&&g.group<=21)groupIds.add(g.group);
    for(const match of row.referenceGroupDiscovery)for(const c of match.candidates)groupIds.add(c.group);
   }
   for(const groupId of groupIds){
    const group=header.groups.find(g=>g.group===groupId);
    const result={group:groupId,status:group?"structural-group":"missing-group",sectors:[]};
    row.groups.push(result);
    for(const sector of group?.sectors??[]){
     const stations=(sector.stations??[]).map(ref=>{
      let decoded=readBoundedStationCommands(rom,ref,24);
      if(decoded.status!=="bounded"){
       const recovered=recoverB24PSubstation(rom,ref,{map:nativeMapId,group:groupId,sector:sector.sector,header:offset,stride:24});
       decoded=recovered??inspectActorScriptSpan(rom,ref.scriptOffset,{offset:ref.refOffset,kinds:["station-ref"]},24);
      }
      return {scriptOffset:ref.scriptOffset,refOffset:ref.refOffset,type:ref.type,status:decoded.status,
       recovery:decoded.recovery??null,commands:summarizeCommands(rom,decoded.commands??[])};
     });
     const actors=(sector.lives??[]).map(actor=>({kind:actor.kind,offset:actor.offset,
      position:actor.position,directionRaw:actor.directionRaw,slots:(actor.actorScripts??[]).map(slot=>{
       const script=scripts.get(slot.scriptOffset);
       let candidate=script?.status==="bounded"?script:script?.spanCandidate;
       let variantDiagnostic=null;
       if(candidate&&candidate.status!=="bounded"&&candidate.status!=="structural-span-candidate"){
        const extra=inspectPostRescueVariants(rom,slot.scriptOffset,candidate.boundary);
        if(extra.status==="structural-span-candidate")candidate=extra;
        else variantDiagnostic={reason:extra.reason,offset:extra.offset};
       }
       return {role:slot.role,scriptOffset:slot.scriptOffset,status:candidate?.status??slot.status,defaultRoutine:slot.defaultRoutine??null,
        boundary:candidate?.boundary??null,recovery:candidate?.recovery??null,variantDiagnostic,
        commands:summarizeCommands(rom,candidate?.commands??[],{allowStructural:candidate?.recovery==="post-rescue-conditional-text-boundary"})};
      })}));
     const placements=items=>(items??[]).map(a=>({kind:a.kind,offset:a.offset,position:a.position,
      directionRaw:a.directionRaw,scriptOffsets:a.scriptOffsets,active:false,
      slots:(a.scriptOffsets??[]).map((scriptOffset,i)=>{
       const role=items===sector.effects?"effect":["initialization","movement","conversation","reply"][i];
       if(scriptOffset==null)return {role,scriptOffset:null,status:"no-direct-script",commands:[]};
       let span=inspectActorScriptSpan(rom,scriptOffset,bounds.get(scriptOffset),24);
       if(span.status!=="structural-span-candidate"){
        const extra=inspectPostRescueVariants(rom,scriptOffset,bounds.get(scriptOffset));
        if(extra.status==="structural-span-candidate")span=extra;
       }
       return {role,scriptOffset,status:span.status,boundary:span.boundary??null,
        recovery:span.recovery??null,commands:summarizeCommands(rom,span.commands??[])};
      })}));
     result.sectors.push({sector:sector.sector,stations,actors,
      objects:placements(sector.objects),effects:placements(sector.effects)});
    }
    result.audit=auditPostRescueGroup(result);
   }
   row.groundLinks=auditPostRescueLinks(header,row);
  }catch(error){row.status="unreadable-header";row.error=String(error.message??error);}
 }
 return {schemaVersion:1,status:"post-rescue-static-probe",active:false,gameCode:"B24P",romMd5:MD5,scenes,reunionDiscovery,reunionVerified,
  note:"No original text, ROM bytes, images or script execution. Candidate regional mappings and neighboring span bounds must be corroborated before scene activation. Commands and placements are not proof of reachable choreography."};
}
export async function main(args){
 if(args.length!==1)throw Error('Usage: node tools/mystery-dungeon/probe-post-rescue-scenes.mjs "D:\\pmd.gba"');
 const rom=await readFile(resolve(args[0]));
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==MD5)
  throw Error("This probe requires the verified B24P01 ROM from the local story audit");
 console.log(JSON.stringify(postRescueProbe(rom,extractGroundNavigation(rom)),null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main(process.argv.slice(2)).catch(e=>{console.error("Post-rescue probe failed: "+e.message);process.exitCode=1;});
