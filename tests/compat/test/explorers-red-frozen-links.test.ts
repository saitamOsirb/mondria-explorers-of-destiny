import test from "node:test";
import assert from "node:assert/strict";
import {redWrapPair,redWrapLocked,redApplyIngrain,redFrozenPhase} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-frozen-links.js";
import {redApplyImmobilize,type RedSeedActor} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-linked-effects.js";
import {redInflictStatus} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-status.js";
const pair=(roll=0)=>redWrapPair({},{}, "source","victim",()=>roll)!;
function actors(roll=0):RedSeedActor[]{
 const p=pair(roll);
 return [{id:"source",hp:30,maxHp:50,active:true,state:p.source},{id:"victim",hp:40,maxHp:40,active:true,state:p.target}];
}
test("Wrap uses reciprocal IDs and victim duration while source remains locked indefinitely",()=>{
 const p=pair(2);
 assert.equal(p.source.wrap.turns,127);assert.equal(p.target.wrap.turns,5);
 assert.equal(p.source.wrap.peerId,"victim");assert.equal(p.target.wrap.peerId,"source");
 assert.equal(redWrapPair(p.source,{},"source","new",()=>{throw Error("already locked");}),undefined);
 assert.equal(redWrapPair({},p.target,"other","victim",()=>{throw Error("already locked");}),undefined);
 assert.equal(redWrapPair({},{},"same","same",()=>0),undefined);
 assert.throws(()=>pair(3));
 const peers=[{id:"victim",hp:40,wrap:p.target.wrap}];
 assert.equal(redWrapLocked("source",p.source,peers),true);
 assert.equal(redWrapLocked("other",p.source,peers),false);
 assert.equal(redWrapLocked("source",p.source,[]),false);
});
test("only the victim's eligible opportunities advance Wrap and cause six damage every two",()=>{
 const initial=actors(2);
 const first=redFrozenPhase(initial);
 assert.equal(first.actors[0]?.state.wrap?.turns,127);assert.equal(first.actors[1]?.state.wrap?.turns,4);
 assert.equal(first.actors[1]?.hp,34);assert.equal(initial[1]?.hp,40);
 assert.deepEqual(first.events,[{type:"residual-damage",entityId:"victim",status:"wrap",amount:6}]);
 const skipped=redFrozenPhase(first.actors.map(a=>({...a,active:a.id==="source"})));
 assert.deepEqual(skipped.actors[1]?.state,first.actors[1]?.state);assert.deepEqual(skipped.events,[]);
 const second=redFrozenPhase(skipped.actors.map(a=>({...a,active:true})));
 assert.equal(second.actors[1]?.hp,34);
 const third=redFrozenPhase(second.actors);
 assert.equal(third.actors[1]?.hp,28);
 const fourth=redFrozenPhase(third.actors),fifth=redFrozenPhase(fourth.actors);
 assert.equal(fifth.actors[0]?.state.wrap,null);assert.equal(fifth.actors[1]?.state.wrap,null);
 assert.equal(fifth.events.filter(e=>e.type==="status-ended").length,2);
});
test("Wrap releases both participants on victim KO or disappearance and never damages an orphan",()=>{
 const initial=actors();
 const lethal=redFrozenPhase(initial.map(a=>a.id==="victim"?{...a,hp:3}:a));
 assert.equal(lethal.actors[1]?.hp,0);assert.equal(lethal.actors[0]?.state.wrap,null);assert.equal(lethal.actors[1]?.state.wrap,null);
 assert.equal(lethal.events.filter(e=>e.type==="status-ended").length,2);
 const missing=redFrozenPhase([{...initial[1]!,active:false}]);
 assert.equal(missing.actors[0]?.hp,40);assert.equal(missing.actors[0]?.state.wrap,null);
 const dead=redFrozenPhase(initial.map(a=>a.id==="source"?{...a,hp:0}:a));
 assert.equal(dead.actors[1]?.hp,40);assert.equal(dead.actors[1]?.state.wrap,null);
});
test("frozen-class replacements break reciprocal Wrap without deleting new status",()=>{
 const initial=actors();
 const victim=initial[1]!;
 for(const state of [
  redApplyImmobilize(victim.state,()=>0),
  redInflictStatus({...victim.state,hp:40,types:["TYPE_NORMAL","TYPE_NONE"] as const},"freeze",()=>0),
  redInflictStatus({...victim.state,hp:40,types:["TYPE_NORMAL","TYPE_NONE"] as const},"constriction",()=>0),
  redApplyIngrain(victim.state,()=>0)!
 ]){
  const result=redFrozenPhase([initial[0]!,{...victim,state,active:false}]);
  assert.equal(result.actors[0]?.state.wrap,null);assert.equal(result.actors[1]?.state.wrap,null);
  assert.deepEqual(result.actors[1]?.state,state);
  assert.ok(!result.events.some(e=>e.type==="residual-damage"));
 }
});
test("Ingrain heals ten immediately and every five opportunities, never refreshes, and expires",()=>{
 const root=redApplyIngrain({immobilizedTurns:3},()=>14)!;
 assert.equal(root.ingrain?.turns,30);assert.equal(root.immobilizedTurns,0);
 assert.equal(redApplyIngrain({},()=>0)?.ingrain?.turns,16);
 assert.equal(redApplyIngrain(root,()=>{throw Error("refresh");}),undefined);
 assert.throws(()=>redApplyIngrain({},()=>15));
 let result=redFrozenPhase([{id:"root",hp:30,maxHp:50,active:true,state:root}]);
 assert.equal(result.actors[0]?.hp,40);assert.equal(result.actors[0]?.state.ingrain?.countdown,5);
 for(let i=0;i<4;i++){result=redFrozenPhase(result.actors);assert.equal(result.actors[0]?.hp,40);}
 result=redFrozenPhase(result.actors);assert.equal(result.actors[0]?.hp,50);
 const expired=redFrozenPhase([{id:"root",hp:40,maxHp:50,active:true,state:{ingrain:{turns:1,countdown:0}}}]);
 assert.equal(expired.actors[0]?.state.ingrain,null);assert.equal(expired.actors[0]?.hp,40);
});
