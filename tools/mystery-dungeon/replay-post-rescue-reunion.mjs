import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {extractGroundNavigation} from "./ground-navigation-reader.mjs";
import {postRescueProbe} from "./probe-post-rescue-scenes.mjs";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {locateGroundStoryVariables} from "./ground-story-variables.mjs";
import {buildGroundFunctionEvidence} from "./ground-function-reader.mjs";
import {annotateConcurrentMessages} from "./ground-concurrent-scene.mjs";
import {isVerifiedConcurrentDebugMarker} from "./ground-concurrent-catalog.mjs";
import {simulateGroundConcurrentScripts} from "./ground-concurrent-script.mjs";
import {buildReunionPresentationPlan} from "./ground-reunion-presentation-plan.mjs";

const md5="9837da1fdfe900c52f2109d9718d4e85";
const expected=[[0,5053680,116],[34,5063756,27],[53,5064404,15],[54,5064764,11]];
const terminals=[0xee,0xef,0xf0,0xf1,0xe9];
export function rereadReunionScript(rom,script,count){
 if(script?.commands?.length!==count)throw Error("unexpected script count");
 const raw=readBoundedStationCommands(rom,{scriptOffset:script.scriptOffset,refOffset:script.scriptOffset+count*24},24,{terminalOpcodes:terminals});
 if(raw.status!=="bounded")throw Error("unverified replay bounds");
 let owner=null;
 return raw.commands.map((c,i)=>{
  const s=script.commands[i];
  if(c.op!==s.opcode||["offset","argByte","argShort","arg1","arg2"].some(k=>c[k]!==s[k]))throw Error("native replay record mismatch");
  if(c.op===0xcf)owner=c.offset;
  else if(![0xd0,0xd1].includes(c.op))owner=null;
  if(!s.message)return c;
  const conditionalMessage=[0xd0,0xd1].includes(c.op)&&owner!==null;
  const m=readEuropeanMessageBlock(rom,c.offset,rom.length,{conditionalMessage,allowControlOnly:c.offset===5056104});
  if(!["validated-five-language-block","validated-five-language-structural-block"].includes(m.status)||m.status!==s.message.status||
   m.translations.length!==5||m.translations.some((t,j)=>["language","offset","byteLength","unknownTokenCount"].some(k=>t[k]!==s.message.languages[j]?.[k])))throw Error("native message mismatch");
  return {...c,backgroundMessage:{status:m.status,baseOffset:m.baseOffset,endOffset:m.endOffset,
   ...(conditionalMessage?{conditionalOwner:owner}:{}),languages:s.message.languages.map(t=>({...t}))}};
 });
}
export function buildReunionPrograms(rom,report){
 const scene=report.scenes.find(s=>s.label==="reunion"&&s.nativeMapId===183);
 const group=scene?.groups.find(g=>g.group===3),sector=group?.sectors[0];
 if(!report.reunionVerified||scene?.status!=="corroborated-reunion-header"||scene.headerOffset!==5065696||
  group?.sectors.length!==1||sector?.sector!==0||sector.stations.length!==1||sector.actors.length!==4||
  sector.stations[0].scriptOffset!==5053428||scene.groundLinks?.references?.length!==6||
  !scene.groundLinks.references.every(x=>x.matchesReference===true))throw Error("unverified reunion scope");
 const station=rereadReunionScript(rom,sector.stations[0],10);
 if(station[0].op!==0x3b||station[0].argByte!==57||station[0].argShort!==4||
  station[1].op!==8||station[1].arg1!==183||station[2].op!==12||station[2].argShort!==-1||
  station[2].argByte!==0||station[3].op!==0x44)throw Error("unexpected station prelude");
 const programs=[{id:"station",category:"map",commands:station.slice(3),scriptScope:{group:3,sector:0}}];
 const actorDirections={},placements=[];
 for(const [kind,offset,count] of expected){
  const a=sector.actors.find(a=>a.kind===kind),slot=a?.slots.find(s=>s.role==="initialization");
  if(slot?.scriptOffset!==offset||slot.status!=="structural-span-candidate")throw Error("unverified actor scope");
  const id="actor:"+kind;
  actorDirections[id]=a.directionRaw;
  placements.push({actionId:id,kind,directionRaw:a.directionRaw,position:{...a.position}});
  programs.push({id,category:"lives",commands:rereadReunionScript(rom,slot,count),scriptScope:{group:3,sector:0}});
 }
 return {programs,actorDirections,placements,linkReferences:scene.groundLinks.references,excludedPrelude:station.slice(0,3).map(c=>({offset:c.offset,opcode:c.op})),active:false};
}
// Add only explicit hypothetical completion samples to the existing engine.
// Never skip a missing function, unsupported opcode, or unknown service.
export function simulateReunionHypothesis(programs,options){
 const groundLinkWalkPhases=options.groundLinkWalkPhases??1;
 if(!Number.isInteger(groundLinkWalkPhases)||groundLinkWalkPhases<1||groundLinkWalkPhases>120)throw new RangeError("groundLinkWalkPhases must be 1..120");
 const sweatWaitPhases=options.sweatWaitPhases??1;
 if(!Number.isInteger(sweatWaitPhases)||sweatWaitPhases<1||sweatWaitPhases>120)throw new RangeError("sweatWaitPhases must be 1..120");
 const presentation={...options.presentation,visualIdleByPhase:Array(4096).fill(true),messageResults:[],motionResults:[],serviceResults:[]};
 const assumptions=[];
 for(let attempt=0;attempt<=512;attempt++){
  const result=simulateGroundConcurrentScripts(programs,{...options,presentation});
  const b=result.boundary;
  if(!b||attempt===512)return {result,assumptions};
  const key={actionId:b.actionId,offset:b.offset,phase:b.phase};
  let sample=null,list=null;
  if(b.reason==="requires-message-runtime"){
   sample={...key,printed:true,textboxOpen:true,closeNotifiedPhase:b.phase+1};list="messageResults";
  }else if(b.reason==="missing-native-service-observation"&&b.opcode===0x3c&&b.serviceId===44&&
    b.actionId==="actor:0"&&[55,66,63].includes(b.itemId)&&[0,1].includes(b.receiptMode)){
   // An explicit offline hypothesis: room in the toolbox, normal receipt
   // completed, no actual grant or persistence. Never assume other services.
   sample={...key,opcode:0x3c,serviceId:44,itemId:b.itemId,receiptMode:b.receiptMode,
    destination:"inventory",result:0,completedPhase:b.phase+1};list="serviceResults";
  }else if(b.reason==="missing-native-motion-observation"){
   const outcome=[0x62,0x6a,0x6b].includes(b.opcode)?"target-reached":[0x91,0x92,0x93,0x95].includes(b.opcode)?"rotation-finished":
    ({112:"height-reached",221:"direction-sprite-idle",222:"sprite-idle"})[b.opcode];
   if(outcome){
    // Sensitivity analysis only: native WALK_LINK completion depends on actual movement.
    // 0xDE waits on the active effect, not just the actor pose.
    // Scope this experiment to a same-phase effect-92 request on the
    // two reunion actors. Never treat a different DE as SWEAT.
    const spriteRequest=result.presentationProjections.filter(p=>p.actionId===b.actionId&&p.kind==="sprite-parameter-request").at(-1);
    const sweat=b.opcode===0xde&&["actor:0","actor:34"].includes(b.actionId)&&
      spriteRequest?.phase===b.phase&&spriteRequest.parameterNative===92;
    const completedPhase=b.phase+(b.opcode===0x6b?groundLinkWalkPhases:sweat?sweatWaitPhases:1);
    if(completedPhase>=4096)return {result,assumptions};
    sample={...key,outcome,completedPhase};list="motionResults";
   }
  }
  if(!sample||b.phase>=4094||presentation[list].some(s=>s.actionId===key.actionId&&s.offset===key.offset&&s.phase===key.phase))return {result,assumptions};
  presentation[list].push(sample);assumptions.push({kind:list,...sample});
 }
 throw Error("unreachable replay budget");
}
export function replayPostRescueReunion(rom,{hypothesis=false,partnerTalkKind,observations={},groundLinkWalkPhases=1,sweatWaitPhases=1}={}){
 if(rom.toString("ascii",0xac,0xb0)!=="B24P"||createHash("md5").update(rom).digest("hex")!==md5)throw Error("requires verified B24P01 ROM");
 const report=postRescueProbe(rom,extractGroundNavigation(rom));
 const scope=buildReunionPrograms(rom,report);
 const variableTable=locateGroundStoryVariables(rom);
 const row=variableTable.rows.find(r=>r.id===40&&r.name==="PARTNER_TALK_KIND"&&r.verification==="exact-native-name-type-length");
 if(!row)throw Error("partner talk variable not corroborated");
 const evidence=buildGroundFunctionEvidence(rom,24,{functions:[]});
 const functions=[],functionDiagnostics=[];
 for(const id of [39,42]){
  const r=evidence.table.rows.find(x=>x.id===id),span=evidence.scripts.find(s=>s.scriptOffset===r?.scriptOffset)?.spanCandidate;
  let status=span?.status??"missing";
  if(evidence.table.status==="verified-native-function-prefix"&&status==="structural-span-candidate"){
   const commands=annotateConcurrentMessages(rom,span.commands);
   if(isVerifiedConcurrentDebugMarker(rom,r,span,commands))commands[0]={...commands[0],referenceDebugMarker:true};
   functions.push({functionId:id,commands});
  }
  functionDiagnostics.push({id,name:r?.name??null,status,commandCount:span?.commands?.length??0});
 }
 const options={maxPhases:4096,maxTotalInstructions:100000,projectAudio:true,functions,variableTable,groundLinkWalkPhases,sweatWaitPhases,
  initialState:partnerTalkKind===undefined?{}:{PARTNER_TALK_KIND:partnerTalkKind},
  presentation:{...observations,actorDirections:scope.actorDirections}};
 const replay=hypothesis?simulateReunionHypothesis(scope.programs,options):{result:simulateGroundConcurrentScripts(scope.programs,options),assumptions:[]};
 return {status:"post-rescue-reunion-replay",active:false,hypothesis,partnerTalkKind:partnerTalkKind??null,
  timingHypothesis:hypothesis?{groundLinkWalkPhases,...(sweatWaitPhases===1?{}:{sweatWaitPhases}),verified:false}:null,
  excludedPrelude:scope.excludedPrelude,programs:scope.programs.map(p=>({id:p.id,commandCount:p.commands.length})),
  functionDiagnostics,...replay,presentationPlan:replay.result.status==="completed"?buildReunionPresentationPlan(scope,replay):null,note:"Post-selection offline subset only. Actors assumed already allocated in placement order. No map/service prelude, renderer, real text, audio, timing validation, or campaign writes. Hypothesis samples are not emulator observations."};
}
async function main(args){
 if(args.length<1||args.length>5||args[1]!==undefined&&args[1]!=="--hypothesis"&&args[1]!=="--observations")throw Error("Usage: replay-post-rescue-reunion.mjs ROM [--hypothesis 0|1 [groundLinkWalkPhases [sweatWaitPhases]] | --observations JSON]");
 const rom=await readFile(resolve(args[0]));
 if(args.length>1&&!args[2])throw Error("missing replay argument");
 let options={};
 if(args[1]==="--hypothesis"){
  if(!["0","1"].includes(args[2]))throw Error("choose hypothetical partner talk kind 0 or 1");
  if(args[3]!==undefined&&!/^(?:[1-9]|[1-9][0-9]|1[01][0-9]|120)$/.test(args[3]))throw Error("groundLinkWalkPhases must be 1..120");
  if(args[4]!==undefined&&!/^(?:[1-9]|[1-9][0-9]|1[01][0-9]|120)$/.test(args[4]))throw Error("sweatWaitPhases must be 1..120");
  options={hypothesis:true,partnerTalkKind:Number(args[2]),groundLinkWalkPhases:Number(args[3]??1),sweatWaitPhases:Number(args[4]??1)};
 }else if(args[1]==="--observations"){
  if(!args[2]||args.length!==3)throw Error("requires exactly one observations JSON");
  const input=JSON.parse((await readFile(resolve(args[2]),"utf8")).replace(/^\uFEFF/,""));
  options={partnerTalkKind:input.partnerTalkKind,observations:input.presentation};
 }
 console.log(JSON.stringify(replayPostRescueReunion(rom,options),null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
