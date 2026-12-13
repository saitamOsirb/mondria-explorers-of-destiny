import test from "node:test";
import assert from "node:assert/strict";
import {buildReunionPresentationPlan} from "./ground-reunion-presentation-plan.mjs";
function fixture(){
 const ids=["station","actor:0","actor:34","actor:53","actor:54"];
 const status=["returned","halted","halted","deleted","deleted"];
 const placements=ids.slice(1).map(actionId=>({actionId,directionRaw:4,position:{xTiles:25,yTiles:24,xFlags:0,yFlags:2}}));
 const linkReferences=[53,54,53,54,0,34].map((actorKind,i)=>({actorKind,commandOffset:24*i,opcode:i<2?149:107,
  linkId:[14,15,14,15,16,17][i],matchesReference:true,axes:{x:{mode:"fixed",pixel:392},y:{mode:"current-axis",pixel:null}}}));
 const trace=[{phase:0,actionId:"actor:0",kind:"alert-cue",cue:5},
  {phase:0,kind:"unlock",discarded:[],delivered:[{phase:0,actionId:"actor:34",slot:"primary",cue:5,result:0}]},
  ...linkReferences.map((l,i)=>({phase:i+1,actionId:"actor:"+l.actorKind,offset:l.commandOffset,opcode:l.opcode,
   kind:"presentation-projection",operation:l.opcode===107?"ground-link-walk-request":"ground-link-rotation-request",groundLinkIdRaw:l.linkId}))];
 return {scope:{placements,linkReferences},replay:{result:{status:"completed",active:false,boundary:null,phases:7,
  coordinator:{pending:[],conditional:[],contexts:[],dirty:false},actors:ids.map((id,i)=>({id,status:status[i],nextOffset:null})),trace}}};
}
test("presentation plan preserves order, cue delivery and dynamic link axes without activation",()=>{
 const {scope,replay}=fixture(),p=buildReunionPresentationPlan(scope,replay);
 assert.equal(p.active,false);
 assert.equal(p.timingVerified,false);
 assert.equal(p.events.length,8);
 assert.equal(p.events[1].kind,"cue-delivery");
 assert.deepEqual(p.events.map(e=>e.sequence),[0,1,2,3,4,5,6,7]);
 assert.equal(p.events[2].groundLink.axes.y.mode,"current-axis");
 assert.equal(p.events[2].groundLink.axes.y.pixel,null);
 assert.equal(p.terminalActors.length,5);
});
test("presentation plan rejects blocked replay, discarded cues and mismatched links",()=>{
 for(const mutate of [
  ({replay})=>{replay.result.status="unresolved-cue-wait";},
  ({replay})=>{replay.result.trace[1].discarded.push(5);},
  ({replay})=>{replay.result.trace[2].groundLinkIdRaw=99;},
  ({scope})=>{scope.linkReferences[0].matchesReference=false;},
  ({replay})=>{replay.result.coordinator.contexts.push({waiting:5});},
  ({replay})=>{replay.result.trace.pop();}
 ]){
  const f=fixture();mutate(f);assert.throws(()=>buildReunionPresentationPlan(f.scope,f.replay));
 }
});
