import test from "node:test";
import assert from "node:assert/strict";
import {redApplySeed,redApplyImmobilize,redSeedPhase,type RedSeedActor} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-linked-effects.js";
import {redInflictStatus,redStatusBoundary} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-status.js";
import type {RedStatusState} from "../src/shared/mystery-dungeon-contract.js";
const normal=["TYPE_NORMAL","TYPE_NONE"] as const;
const source:RedSeedActor={id:"source",hp:30,maxHp:50,active:true,state:{}};
const victim=(hp=40,turns=11,countdown=0):RedSeedActor=>({id:"victim",hp,maxHp:40,active:true,state:{leechSeed:{sourceId:"source",turns,countdown}}});
test("Leech Seed is immune on Grass, never refreshes, and selects eleven or twelve opportunities",()=>{
 const t:RedStatusState&{hp:number;types:typeof normal}={hp:40,types:normal};
 const first=redApplySeed(t,"source",()=>0);
 assert.deepEqual(first.leechSeed,{sourceId:"source",turns:11,countdown:0});
 assert.equal(redApplySeed(first,"other",()=>{throw Error("refresh");}),first);
 assert.equal(redApplySeed(t,"source",()=>1).leechSeed?.turns,12);
 const grass={hp:40,types:["TYPE_GRASS","TYPE_POISON"] as const};
 assert.equal(redApplySeed(grass,"source",()=>{throw Error("immune");}),grass);
 assert.throws(()=>redApplySeed(t,"source",()=>2));
});
test("seed drains immediately, then every two active target opportunities, and heals original source",()=>{
 const initial=[source,victim()];
 const first=redSeedPhase(initial);
 assert.equal(first.actors[0]?.hp,40);assert.equal(first.actors[1]?.hp,30);
 assert.equal(first.actors[1]?.state.leechSeed?.countdown,2);
 assert.deepEqual(first.events,[{type:"residual-damage",entityId:"victim",status:"leech-seed",amount:10},{type:"move-heal",entityId:"source",moveId:329,amount:10}]);
 const skipped=redSeedPhase(first.actors.map(a=>({...a,active:false})));
 assert.deepEqual(skipped.actors.map(a=>a.state),first.actors.map(a=>a.state));assert.deepEqual(skipped.events,[]);
 const second=redSeedPhase(first.actors);assert.equal(second.actors[1]?.hp,30);
 const third=redSeedPhase(second.actors);assert.equal(third.actors[0]?.hp,50);assert.equal(third.actors[1]?.hp,20);
 assert.equal(initial[0]?.hp,30);assert.equal(initial[1]?.hp,40);
});
test("seed uses fixed healing even for lethal drain, caps source HP, and does not heal from frozen victim",()=>{
 const lethal=redSeedPhase([source,victim(3)]);
 assert.equal(lethal.actors[1]?.hp,0);assert.equal(lethal.actors[0]?.hp,40);
 const frozen=redSeedPhase([source,{...victim(),state:{...victim().state,frozenTurns:3}}]);
 assert.equal(frozen.actors[1]?.hp,40);assert.equal(frozen.actors[0]?.hp,30);
 assert.equal(frozen.actors[1]?.state.leechSeed?.countdown,2);
 const capped=redSeedPhase([{...source,hp:49},victim()]);
 assert.equal(capped.actors[0]?.hp,50);
});
test("seed expires or releases when source disappears, even when victim cannot act",()=>{
 for(const actors of [[victim()],[{...source,hp:0},{...victim(),active:false}],[source,victim(40,1)]]){
  const result=redSeedPhase(actors);
  assert.equal(result.actors.at(-1)?.state.leechSeed,null);assert.equal(result.actors.at(-1)?.hp,40);
  assert.deepEqual(result.events,[{type:"status-ended",entityId:"victim",status:"leech-seed"}]);
 }
});
test("Shadow Hold lasts three to five opportunities, blocks movement only and shares frozen class",()=>{
 const original:RedStatusState&{hp:number;types:typeof normal}={hp:40,types:normal,constrictionTurns:4,constrictionCountdown:1};
 const held=redApplyImmobilize(original,()=>2);
 assert.equal(held.immobilizedTurns,5);assert.equal(held.constrictionTurns,0);
 assert.equal(held.constrictionCountdown,0);
 assert.equal(redApplyImmobilize(held,()=>{throw Error("refresh");}),held);
 const boundary=redStatusBoundary({...held,immobilizedTurns:1});
 assert.equal(boundary.immobilized,true);assert.equal(boundary.immobilizeEnded,true);
 assert.equal(boundary.state.immobilizedTurns,0);assert.equal(boundary.frozen,false);
 assert.equal(redInflictStatus(held,"freeze",()=>0).immobilizedTurns,0);
 assert.equal(redInflictStatus(held,"constriction",()=>0).immobilizedTurns,0);
});
