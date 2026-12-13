// Owner-local original text; never write ROM assets to tracked paths.
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {isDeepStrictEqual} from "node:util";
import {replayPostRescueReunion} from "./replay-post-rescue-reunion.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
const md5="9837da1fdfe900c52f2109d9718d4e85";
export function buildReunionDialogueBundle(rom,plan,variant){
 if(![0,1].includes(variant)||plan?.scene!=="post-rescue-reunion"||plan.nativeMapId!==183||plan.active!==false)throw Error("Unverified reunion plan");
 const messages=plan.events.filter(e=>e.operation==="native-message");
 if(messages.length!==19)throw Error("Unexpected reunion message count");
 const entries=messages.map(e=>{
  const m=readEuropeanMessageBlock(rom,e.offset,rom.length,{conditionalMessage:e.messageType==="conditional",allowControlOnly:e.status==="validated-five-language-structural-block"});
  if(rom[e.offset]!==e.opcode||m.status!==e.status||m.baseOffset!==e.baseOffset||m.endOffset!==e.endOffset||
    m.translations.length!==5||m.translations.some((t,i)=>["language","offset","byteLength","unknownTokenCount"].some(k=>t[k]!==e.languages[i]?.[k])||t.unknownTokenCount!==0))
   throw Error("Unverified native message "+e.offset);
  return {sequence:e.sequence,phase:e.phase,offset:e.offset,actionId:e.actionId,argumentRaw:e.argumentRaw,
    messageType:e.messageType,languages:m.translations.map(t=>({language:t.language,offset:t.offset,byteLength:t.byteLength,tokens:t.tokens}))};
 });
 return {version:1,scene:plan.scene,nativeMapId:183,group:3,sector:0,active:false,romMd5:md5,variant,
   phases:plan.phases,entries,note:"Local diagnostic tokens; native formatting, waits and runtime substitutions not executed."};
}
/** Local output names shared by the replay and dialogue integration tests.
 * No ROM data is added to the repository. */
export function reunionDialogueArtifacts(replay,bundle,{sweatWaitPhases=1}={}){
 if(![1,20].includes(sweatWaitPhases)||(replay?.timingHypothesis?.sweatWaitPhases??1)!==sweatWaitPhases)
  throw Error("Mismatched reunion timing profile");
 const variant=bundle?.variant,plan=replay?.presentationPlan;
 if(![0,1].includes(variant)||replay?.partnerTalkKind!==variant||
    replay.result?.status!=="completed"||replay.timingHypothesis?.groundLinkWalkPhases!==48||
    replay.timingHypothesis?.verified!==false||!plan||plan.active!==false||
    plan.timingVerified!==false||plan.phases!==bundle.phases||bundle.active!==false)
  throw Error("Mismatched reunion artifacts");
 const events=plan.events.filter(e=>e.operation==="native-message");
 if(events.length!==19||bundle.entries.length!==events.length||
    events.some((e,i)=>["sequence","phase","offset","actionId","argumentRaw","messageType"].some(k=>e[k]!==bundle.entries[i]?.[k])))
  throw Error("Dialogue does not match replay contract");
 return [
  {name:"post-rescue-replay-v4-variant-"+variant+".json",value:replay},
  {name:"post-rescue-presentation-v4-variant-"+variant+".json",value:plan},
  {name:"reunion-dialogue-v"+variant+".json",value:bundle}
 ];
}
// QA candidate may shift the schedule, never change the script, actors or
// resource identities. Compare the complete presentation payloads.
export function assertReunionQaTiming(baseline,candidate){
 const a=baseline?.presentationPlan,b=candidate?.presentationPlan;
 if(baseline?.result?.status!=="completed"||candidate?.result?.status!=="completed"||
  baseline.partnerTalkKind!==candidate.partnerTalkKind||
  baseline.timingHypothesis?.groundLinkWalkPhases!==48||candidate.timingHypothesis?.groundLinkWalkPhases!==48||
  (baseline.timingHypothesis?.sweatWaitPhases??1)!==1||candidate.timingHypothesis?.sweatWaitPhases!==20||
  baseline.timingHypothesis?.verified!==false||candidate.timingHypothesis?.verified!==false||
  !a||!b||a.active!==false||b.active!==false||a.timingVerified!==false||b.timingVerified!==false||
  a.phases!==589||b.phases!==608||a.events.length!==300||b.events.length!==300||
  baseline.result.instructions!==183||candidate.result.instructions!==183)
  throw Error("Unexpected reunion QA timing contract");
 for(const r of [baseline.result,candidate.result]){
  if(r.boundary!==null||r.coordinator.pending.length||r.coordinator.contexts.length||
   r.coordinator.conditional.length||r.coordinator.dirty||r.narrativeState.writes.length||
   r.trace.some(t=>t.kind==="unlock"&&t.discarded.length))
   throw Error("Unresolved reunion QA execution");
 }
 const strip=({phase,completedPhase,...event})=>event;
 if(!isDeepStrictEqual(a.placements,b.placements)||!isDeepStrictEqual(a.events.map(strip),b.events.map(strip)))
  throw Error("QA timing changed non-temporal presentation");
 const waits=b.events.filter(e=>e.operation==="sprite-idle-wait");
 if(waits.length!==2||!["actor:0","actor:34"].every(id=>waits.some(e=>e.actionId===id&&e.phase===144&&e.completedPhase===164)))
  throw Error("Unaligned sweat wait");
 return true;
}
export async function exportReunionDialogue(rom,{qaTiming=false}={}){
 if(typeof qaTiming!=="boolean")throw Error("Invalid QA timing selection");
 const sweatWaitPhases=qaTiming?20:1;
 const out=fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/"+(qaTiming?"reunion-qa-20/":""),import.meta.url));
 const variants=[0,1].map(variant=>{
  const options={hypothesis:true,partnerTalkKind:variant,groundLinkWalkPhases:48};
  const baseline=replayPostRescueReunion(rom,options);
  const replay=qaTiming?replayPostRescueReunion(rom,{...options,sweatWaitPhases}):baseline;
  if(qaTiming)assertReunionQaTiming(baseline,replay);
  if(replay.result.status!=="completed"||!replay.presentationPlan)throw Error("Incomplete reunion replay");
  return {replay,bundle:buildReunionDialogueBundle(rom,replay.presentationPlan,variant)};
 });
 // Validate both variants before writing anything. The replay, presentation
 // contract and dialogue bundle must come from the same execution.
 const artifacts=variants.flatMap(({replay,bundle})=>reunionDialogueArtifacts(replay,bundle,{sweatWaitPhases}));
 await mkdir(out,{recursive:true});
 for(const {name,value} of artifacts)await writeFile(join(out,name),JSON.stringify(value,null,2)+"\n");
 const bundles=variants.map(v=>v.bundle);
 const report={version:1,scene:"post-rescue-reunion",active:false,romMd5:md5,
  timingProfile:{groundLinkWalkPhases:48,sweatWaitPhases,verified:false},
  artifacts:artifacts.map(a=>a.name),
  variants:bundles.map(b=>({variant:b.variant,messages:b.entries.length,translations:b.entries.reduce((n,e)=>n+e.languages.length,0),
    offsets:b.entries.map(e=>e.offset),
    placeholders:Object.fromEntries([...new Set(b.entries.flatMap(e=>e.languages.flatMap(t=>t.tokens.filter(k=>k.kind==="placeholder").map(k=>k.raw))))].sort().map(raw=>[raw,b.entries.reduce((n,e)=>n+e.languages.reduce((m,t)=>m+t.tokens.filter(k=>k.kind==="placeholder"&&k.raw===raw).length,0),0)])),
    tokenKinds:[...new Set(b.entries.flatMap(e=>e.languages.flatMap(t=>t.tokens.map(k=>k.kind))))].sort()})),
  note:"Counts, offsets and placeholder identifiers only; no original game text in audit."};
 await writeFile(join(out,"reunion-dialogue-audit.json"),JSON.stringify(report,null,2)+"\n");
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length<3||process.argv.length>4||process.argv.length===4&&process.argv[3]!=="--qa-timing")throw Error("Usage: node export-reunion-dialogue.mjs <B24P ROM> [--qa-timing]");
 console.log(JSON.stringify(await exportReunionDialogue(await readFile(process.argv[2]),{qaTiming:process.argv[3]==="--qa-timing"}),null,2));
}
