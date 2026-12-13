import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {auditStoryReconstruction,CAMPAIGN,CRITERIA} from "./audit-explorers-story.mjs";

function fixture(){
  const identity={schemaVersion:1,gameCode:"B24P",romMd5:"a".repeat(32)};
  const request={scope:"function",scriptOffset:100,commandOffset:124,dungeon:{referenceName:"SCRIPT_DUNGEON_FROSTY_GROTTO",verification:"reference-script-dungeon-id-only"},sameScriptScenarioWrites:[{track:"SCENARIO_MAIN",chapter:12,phase:3,commandOffset:148}],secret:"not for export"};
  const station={cinematicPlan:{scriptOffset:400,context:{map:3,group:0,sector:0},status:"linear-descriptor-complete",steps:[{kind:"switch-bgm",raw:{secret:"private"}},{kind:"await-cue"}]},cueEvidence:{waits:[{emitters:[]},{emitters:[{private:true}]}]}};
  return [{...identity,status:"static-story-command-evidence",entries:[{}],scenarioIndex:{status:"static-scenario-index",scenarioTracks:[{name:"SCENARIO_MAIN",states:[{assignments:[{}]}]}],dungeonRequests:[request,request],dungeonResults:[]},eventDivide:{semanticAudit:{substationEvidence:{entries:[{station},{station}]}}}},{...identity,maps:[{}],tiledNavigation:{maps:[{hasReferenceImage:true,file:"C:/private/image.png"}]}}];
}
test("campaign audit follows all nineteen server destinations, plus opening and ending",()=>{
  const source=readFileSync(new URL("../../server/test/compat/src/shared/dungeon-stages-catalog.ts",import.meta.url),"utf8");
  const ids=[...source.matchAll(/^\s*\{ id: "([^"]+)", enemies:/gm)].map(m=>m[1]);
  assert.deepEqual(CAMPAIGN.map(c=>c.id),ids);
  const audit=auditStoryReconstruction(...fixture());
  assert.equal(audit.summary.campaignDestinations,19);
  assert.equal(audit.summary.chapters,22);
  assert.equal(audit.summary.requiredCriteria,22*CRITERIA.length);
  assert.equal(audit.summary.fullyVerifiedChapters,0);
  assert.equal(audit.summary.verifiedRuntimeCriteria,0);
  assert.equal(audit.chapters[0].id,"prologue");
  assert.equal(audit.chapters.at(-2).id,"epilogue");
  assert.equal(audit.chapters.at(-1).id,"postgame");
});
test("references are deduplicated but never treated as a verified scene or runtime gate",()=>{
  const audit=auditStoryReconstruction(...fixture());
  const row=audit.chapters.find(c=>c.id==="frosty-grotto");
  assert.equal(row.sourceStatus,"reference-candidates");
  assert.equal(row.requestSites.length,1);
  assert.equal(row.criteria["verified-script"],"candidate-only");
  assert.equal(row.completed,false);
  assert.equal(audit.chapters.find(c=>c.id==="mt-freeze").sourceStatus,"unmapped");
  assert.equal(audit.summary.destinationsWithReferenceCandidates,1);
});
test("cinematic descriptors remain unassigned and no private raw data is emitted",()=>{
  const audit=auditStoryReconstruction(...fixture());
  assert.equal(audit.summary.uniqueCinematicDescriptors,1);
  assert.equal(audit.summary.unresolvedCueWaits,1);
  assert.equal(audit.unassignedCinematicDescriptors[0].active,false);
  assert.deepEqual(audit.unassignedCinematicDescriptors[0].commandKinds,{"await-cue":1,"switch-bgm":1});
  assert.doesNotMatch(JSON.stringify(audit),/secret|private\/image|private":true/);
});
test("mismatched ROM reports and incomplete schemas fail closed",()=>{
  const [story,nav]=fixture();
  assert.throws(()=>auditStoryReconstruction(story,{...nav,romMd5:"b".repeat(32)}),/different ROMs/);
  assert.throws(()=>auditStoryReconstruction(story,{...nav,schemaVersion:2}),/identity/);
  assert.throws(()=>auditStoryReconstruction({...story,scenarioIndex:null},nav),/Missing source evidence/);
});
test("an unverified dungeon label does not count as a source candidate",()=>{
  const [story,nav]=fixture();
  story.scenarioIndex.dungeonRequests=story.scenarioIndex.dungeonRequests.map(r=>({...r,dungeon:{...r.dungeon,verification:"guessed"}}));
  assert.equal(auditStoryReconstruction(story,nav).summary.destinationsWithReferenceCandidates,0);
});
