import test from "node:test";
import assert from "node:assert/strict";
import {reunionDialogueArtifacts} from "./export-reunion-dialogue.mjs";
function fixture(variant=0){
 const entries=Array.from({length:19},(_,i)=>({sequence:i,phase:i,offset:100+i*24,actionId:"actor:0",argumentRaw:2,messageType:"npc"}));
 const bundle={variant,phases:589,active:false,entries};
 const presentationPlan={active:false,timingVerified:false,phases:589,events:entries.map(e=>({...e,operation:"native-message"}))};
 const replay={partnerTalkKind:variant,result:{status:"completed"},timingHypothesis:{groundLinkWalkPhases:48,verified:false},presentationPlan};
 return {replay,bundle};
}
test("dialogue export emits the matching replay, v4 plan and bundle for each variant",()=>{
 for(const variant of [0,1]){
  const {replay,bundle}=fixture(variant);
  const files=reunionDialogueArtifacts(replay,bundle);
  assert.deepEqual(files.map(f=>f.name),["post-rescue-replay-v4-variant-"+variant+".json","post-rescue-presentation-v4-variant-"+variant+".json","reunion-dialogue-v"+variant+".json"]);
  assert.equal(files[0].value,replay);
  assert.equal(files[1].value,replay.presentationPlan);
  assert.equal(files[2].value,bundle);
 }
});
test("dialogue export rejects mismatched or incomplete replay artifacts",()=>{
 for(const mutate of [
  f=>f.bundle.variant=1,
  f=>f.replay.result.status="blocked",
  f=>f.replay.timingHypothesis.groundLinkWalkPhases=32,
  f=>f.bundle.entries[0].offset=999,
  f=>f.bundle.entries.pop(),
  f=>f.replay.presentationPlan.active=true
 ]){
  const f=fixture();mutate(f);assert.throws(()=>reunionDialogueArtifacts(f.replay,f.bundle));
 }
});

test("timing profile must explicitly match the selected local export",()=>{
 const {replay,bundle}=fixture();
 replay.timingHypothesis.sweatWaitPhases=20;
 assert.throws(()=>reunionDialogueArtifacts(replay,bundle),/timing profile/);
 assert.equal(reunionDialogueArtifacts(replay,bundle,{sweatWaitPhases:20}).length,3);
 assert.throws(()=>reunionDialogueArtifacts(replay,bundle,{sweatWaitPhases:48}),/timing profile/);
});
