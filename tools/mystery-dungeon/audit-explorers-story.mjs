import { readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

// Mondria's campaign IDs are not native regional IDs. The mapping is solely
// to the reference enum labels emitted by buildGroundScenarioIndex.
export const CAMPAIGN = [
  ["tiny-woods","TINY_WOODS"], ["thunderwave-cave","THUNDERWAVE_CAVE"],
  ["mt-steel","MT_STEEL"], ["sinister-woods","SINISTER_WOODS"],
  ["silent-chasm","SILENT_CHASM"], ["mt-thunder","MT_THUNDER"],
  ["mt-thunder-peak","MT_THUNDER_PEAK"], ["great-canyon","GREAT_CANYON"],
  ["lapis-cave","LAPIS_CAVE"], ["mt-blaze","MT_BLAZE"],
  ["mt-blaze-peak","MT_BLAZE_PEAK"], ["frosty-forest","FROSTY_FOREST"],
  ["frosty-grotto","FROSTY_GROTTO"], ["mt-freeze","MT_FREEZE"],
  ["mt-freeze-peak","MT_FREEZE_PEAK"], ["magma-cavern","MAGMA_CAVERN"],
  ["magma-cavern-pit","MAGMA_CAVERN_PIT"], ["sky-tower","SKY_TOWER"],
  ["sky-tower-summit","SKY_TOWER_SUMMIT"],
] .map(([id,label])=>({id,referenceName:"SCRIPT_DUNGEON_"+label}));

export const CRITERIA = [
  "original-map", "verified-script", "actors-and-positions", "animation-and-movement",
  "portraits-and-expressions", "camera", "visual-effects", "music-and-sfx",
  "cinematic-transitions", "persistent-resume", "automated-tests", "visual-playthrough",
];
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const array=v=>Array.isArray(v)?v:[];
const integer=v=>Number.isSafeInteger(v)&&v>=0;
function assert(ok,message){if(!ok)throw new Error(message);}
function identity(v){return object(v)&&v.schemaVersion===1&&
  ["B24E","B24P"].includes(v.gameCode)&&typeof v.romMd5==="string"&&/^[0-9a-f]{32}$/i.test(v.romMd5);}
function countBy(list,key){
  const out=new Map();
  for(const item of list){const value=key(item);if(typeof value==="string")out.set(value,(out.get(value)??0)+1);}
  return Object.fromEntries([...out].sort(([a],[b])=>a.localeCompare(b)));
}
function site(s){
  return {scope:typeof s.scope==="string"?s.scope:null,
    scriptOffset:integer(s.scriptOffset)?s.scriptOffset:null,
    commandOffset:integer(s.commandOffset)?s.commandOffset:null,
    map:typeof s.map==="string"||integer(s.map)?s.map:null,
    group:integer(s.group)?s.group:null,sector:integer(s.sector)?s.sector:null,
    functionIds:[...new Set(array(s.functions).map(f=>f?.id).filter(integer))].sort((a,b)=>a-b)};
}
function deduplicateSites(rows){
  const unique=new Map();
  for(const row of rows){const point=site(row);const key=JSON.stringify(point);unique.set(key,point);}
  return [...unique.values()];
}
function chapter(id,referenceName,requests,results){
  const matches=(rows)=>referenceName?rows.filter(s=>s?.dungeon?.referenceName===referenceName&&
    s.dungeon.verification==="reference-script-dungeon-id-only"):[];
  const req=matches(requests),res=matches(results);
  // A request/result operand is evidence for investigation, not an executed scene.
  return {id,referenceName,sourceStatus:req.length||res.length?"reference-candidates":"unmapped",
    requestSites:deduplicateSites(req),resultSites:deduplicateSites(res),
    sameScriptScenarioWrites:req.flatMap(r=>array(r.sameScriptScenarioWrites))
      .filter(w=>object(w)&&typeof w.track==="string"&&/^SCENARIO_(MAIN|SELECT|SUB[1-9])$/.test(w.track)&&
        integer(w.commandOffset)&&integer(w.chapter)&&integer(w.phase))
      .map(w=>({track:w.track,chapter:w.chapter,phase:w.phase,commandOffset:w.commandOffset})),
    criteria:Object.fromEntries(CRITERIA.map(c=>[c,c==="verified-script"&&(req.length||res.length)?"candidate-only":"unverified"])),
    completed:false};
}
export function auditStoryReconstruction(story,nav){
  assert(identity(story)&&identity(nav),"Invalid or unsupported source report identity");
  assert(story.gameCode===nav.gameCode&&story.romMd5.toLowerCase()===nav.romMd5.toLowerCase(),"Source reports come from different ROMs");
  assert(story.status==="static-story-command-evidence"&&Array.isArray(story.entries)&&
    object(story.scenarioIndex)&&story.scenarioIndex.status==="static-scenario-index"&&
    Array.isArray(story.scenarioIndex.dungeonRequests)&&Array.isArray(story.scenarioIndex.dungeonResults)&&
    Array.isArray(story.scenarioIndex.scenarioTracks)&&Array.isArray(nav.maps),"Missing source evidence");
  const {dungeonRequests:requests,dungeonResults:results,scenarioTracks}=story.scenarioIndex;
  const audit=story.eventDivide?.semanticAudit;
  const substations=array(audit?.substationEvidence?.entries);
  const plans=new Map();
  for(const row of substations){
    const p=row?.station?.cinematicPlan;
    if(!object(p)||!integer(p.scriptOffset)||!object(p.context)||!Array.isArray(p.steps))continue;
    const key=JSON.stringify([p.scriptOffset,p.context.map,p.context.group,p.context.sector]);
    if(!plans.has(key))plans.set(key,{plan:p,station:row.station});
  }
  const planRows=[...plans.values()].map(({plan:p,station:s})=>({
    scriptOffset:p.scriptOffset,map:integer(p.context.map)?p.context.map:null,
    group:integer(p.context.group)?p.context.group:null,sector:integer(p.context.sector)?p.context.sector:null,
    status:p.status==="linear-descriptor-complete"?"linear-descriptor-complete":"partial-descriptor",
    commandCount:p.steps.length,commandKinds:countBy(p.steps,x=>x?.kind),
    unsupportedOpcodes:[...new Set(array(p.unsupportedOpcodes).filter(integer))].sort((a,b)=>a-b),
    cueWaits:array(s.cueEvidence?.waits).length,
    cueWaitsWithCandidates:array(s.cueEvidence?.waits).filter(w=>array(w?.emitters).length>0).length,
    conditionalDescriptor:s.conditionalCinematicPlan?.status==="conditional-descriptor-complete",
    active:false,
  }));
  const chapters=[chapter("prologue",null,requests,results),
    ...CAMPAIGN.map(c=>chapter(c.id,c.referenceName,requests,results)),
    chapter("epilogue",null,requests,results),chapter("postgame",null,requests,results)];
  const tracks=scenarioTracks.filter(t=>t?.name==="SCENARIO_MAIN");
  return {schemaVersion:1,gameCode:story.gameCode,romMd5:story.romMd5.toLowerCase(),
    status:"offline-reconstruction-audit",active:false,
    scope:"main-campaign-with-prologue-epilogue-and-unmapped-postgame",
    criteria:CRITERIA,summary:{chapters:chapters.length,campaignDestinations:CAMPAIGN.length,
      destinationsWithReferenceCandidates:chapters.filter(c=>c.referenceName&&c.sourceStatus==="reference-candidates").length,
      fullyVerifiedChapters:0,verifiedRuntimeCriteria:0,requiredCriteria:chapters.length*CRITERIA.length,
      sourceEntries:story.entries.length,unavailableEntries:array(story.unavailable).length,
      nativeMapHeaders:nav.maps.length,referenceImages:array(nav.tiledNavigation?.maps).filter(m=>m?.hasReferenceImage===true).length,
      uniqueCinematicDescriptors:planRows.length,linearDescriptors:planRows.filter(p=>p.status==="linear-descriptor-complete").length,
      conditionalDescriptors:planRows.filter(p=>p.conditionalDescriptor).length,
      unresolvedCueWaits:planRows.reduce((n,p)=>n+p.cueWaits-p.cueWaitsWithCandidates,0),
      mainScenarioStates:tracks.flatMap(t=>array(t.states)).filter(s=>array(s?.assignments).length>0).length},
    chapters,unassignedCinematicDescriptors:planRows,
    notes:[
      "Dungeon enum labels and same-script scenario writes are static reference candidates, not regional ID certification or causal order.",
      "Cinematic descriptors are not assigned to chapters without verified control flow. Candidate cue emitters are not proof of delivery.",
      "No source text, images, ROM bytes, local paths or full commands are included. No runtime activation, asset installation or save changes.",
      "All twelve criteria require separate runtime evidence and a visual playthrough before a chapter is called complete. Postgame is a separate unmapped scope, not one finished chapter."
    ]};
}
const DEFAULT= fileURLToPath(new URL("./local-rom-assets/ground-maps/navigation/",import.meta.url));
export async function main(args){
  if(args.length>1)throw Error("Usage: pnpm gba:story:audit [navigation-report-directory]");
  const dir=resolve(args[0]??DEFAULT);
  const [story,nav]=await Promise.all(["ground-story.json","navigation-report.json"].map(async name=>JSON.parse(await readFile(join(dir,name),"utf8"))));
  console.log(JSON.stringify(auditStoryReconstruction(story,nav),null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error("Story audit failed: "+e.message);process.exitCode=1;});
