import test from "node:test";
import assert from "node:assert/strict";
import {redConstrictionTick,redCanInflict,redInflictStatus,redResidualTick,redStatusBoundary} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-status.js";
import {redApplyParalysis} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-paralysis.js";
const actor={id:"foe",x:2,y:2,hp:100,maxHp:100,attack:10,defense:5,types:["TYPE_NORMAL","TYPE_NONE"] as const};
test("burn immediately ticks five HP at first boundary and repeats every twenty boundaries",()=>{
 const initial=redInflictStatus(actor,"burn",()=>{throw Error("unexpected roll");});
 const first=redResidualTick(initial);
 assert.equal(first.damage,5);assert.equal(first.target.hp,95);
 let next=first.target;
 for(let i=0;i<19;i++){const tick=redResidualTick(next);assert.equal(tick.damage,0);next=tick.target;}
 const repeat=redResidualTick(next);assert.equal(repeat.damage,5);assert.equal(repeat.target.hp,90);
});
test("poison ticks four HP at first boundary and every ten thereafter; damage is capped",()=>{
 const initial=redInflictStatus(actor,"poison",()=>0);
 let next=redResidualTick(initial).target;
 assert.equal(next.hp,96);
 for(let i=0;i<9;i++){const tick=redResidualTick(next);assert.equal(tick.damage,0);next=tick.target;}
 assert.equal(redResidualTick(next).target.hp,92);
 assert.equal(redResidualTick({...next,hp:2}).damage,2);
});
test("burn class replaces previous condition, avoids refresh and preserves sleep class",()=>{
 const burn=redInflictStatus({...actor,sleepTurns:5},"burn",()=>0);
 const ticking=redResidualTick(burn).target;
 assert.equal(redInflictStatus(ticking,"burn",()=>0),ticking);
 const poison=redInflictStatus(ticking,"poison",()=>0);
 assert.equal(poison.residualStatus,"poison");assert.equal(poison.residualCountdown,0);assert.equal(poison.sleepTurns,5);
 const paralyzed=redApplyParalysis(poison);
 assert.equal(paralyzed.residualStatus,null);assert.equal(paralyzed.paralysisTurns,2);assert.equal(paralyzed.sleepTurns,5);
});
test("sleep duration is three to six action opportunities and is not refreshed",()=>{
 for(const n of [0,3]){
  const initial=redInflictStatus(actor,"sleep",()=>n);
  let next=initial;
  assert.equal(redInflictStatus(initial,"sleep",()=>{throw Error("refresh");}),initial);
  for(let i=0;i<3+n;i++){
   const step=redStatusBoundary(next);assert.equal(step.asleep,true);assert.equal(step.woke,i===2+n);next=step.state;
  }
  assert.equal(redStatusBoundary(next).asleep,false);
 }
 assert.equal(redCanInflict("burn",{...actor,types:["TYPE_FIRE","TYPE_NONE"]}),false);
 assert.equal(redCanInflict("poison",{...actor,types:["TYPE_STEEL","TYPE_NONE"]}),false);
});

test("severe poison upgrades ordinary poison, cannot be downgraded, ticks six HP every two boundaries",()=>{
 const severe=redInflictStatus({...actor,residualStatus:"poison" as const,residualCountdown:5},"bad-poison",()=>0);
 assert.equal(severe.residualStatus,"bad-poison");
 assert.equal(redInflictStatus(severe,"poison",()=>0),severe);
 assert.equal(redInflictStatus(severe,"bad-poison",()=>0),severe);
 const first=redResidualTick(severe);assert.equal(first.damage,6);assert.equal(first.target.residualCountdown,2);
 const second=redResidualTick(first.target);assert.equal(second.damage,0);
 const third=redResidualTick(second.target);assert.equal(third.damage,6);assert.equal(third.target.hp,88);
 for(const type of ["TYPE_POISON","TYPE_STEEL"] as const)assert.equal(redCanInflict("bad-poison",{...actor,types:[type,"TYPE_NONE"]}),false);
});
test("freeze lasts four or five action opportunities, coexists with sleep and poison, and blocks residual damage",()=>{
 for(const n of [0,1]){
  const initial=redInflictStatus({...actor,sleepTurns:6,residualStatus:"poison" as const,residualCountdown:0},"freeze",()=>n);
  assert.equal(initial.frozenTurns,4+n);
  assert.equal(redResidualTick(initial).damage,0);
  assert.equal(redInflictStatus(initial,"freeze",()=>{throw Error("refresh");}),initial);
  let state=initial;
  for(let i=0;i<4+n;i++){const step=redStatusBoundary(state);assert.equal(step.frozen,true);assert.equal(step.thawed,i===3+n);state=step.state;}
  assert.equal(redStatusBoundary(state).frozen,false);assert.equal(state.sleepTurns,2-n);assert.equal(state.residualStatus,"poison");
 }
 assert.equal(redCanInflict("freeze",{...actor,types:["TYPE_ICE","TYPE_NONE"]}),false);
});

test("confusion lasts seven to twelve opportunities, does not refresh, and coexists with sleep and freeze",()=>{
 for(const n of [0,5]){
  const initial=redInflictStatus({...actor,sleepTurns:3,frozenTurns:4},"confusion",()=>n);
  assert.equal(initial.confusionTurns,7+n);assert.equal(initial.frozenTurns,4);assert.equal(initial.sleepTurns,3);
  assert.equal(redInflictStatus(initial,"confusion",()=>{throw Error("refresh");}),initial);
  let state=initial;
  for(let i=0;i<7+n;i++){const step=redStatusBoundary(state);assert.equal(step.confused,true);assert.equal(step.clearheaded,i===6+n);state=step.state;}
  assert.equal(redStatusBoundary(state).confused,false);
 }
});

test("flinch replaces confusion, lasts two opportunities and does not refresh",()=>{
 const initial=redInflictStatus({...actor,confusionTurns:9},"flinch",()=>{throw Error("unexpected roll");});
 assert.equal(initial.flinchTurns,2);assert.equal(initial.confusionTurns,0);
 assert.equal(redInflictStatus(initial,"flinch",()=>0),initial);
 const first=redStatusBoundary(initial),second=redStatusBoundary(first.state);
 assert.equal(first.flinched,true);assert.equal(first.flinchEnded,false);assert.equal(second.flinched,true);assert.equal(second.flinchEnded,true);
 assert.equal(redStatusBoundary(second.state).flinched,false);
 const confused=redInflictStatus(initial,"confusion",()=>0);assert.equal(confused.flinchTurns,0);
});
test("constriction is independent of poison, ticks five HP every two boundaries, and expires",()=>{
 const initial=redInflictStatus({...actor,residualStatus:"poison" as const,residualCountdown:3},"constriction",()=>2);
 assert.equal(initial.constrictionTurns,6);assert.equal(initial.residualStatus,"poison");
 assert.equal(redInflictStatus(initial,"constriction",()=>0),initial);
 const first=redConstrictionTick(initial),second=redConstrictionTick(first.target),third=redConstrictionTick(second.target);
 assert.equal(first.damage,5);assert.equal(second.damage,0);assert.equal(third.damage,5);
 assert.equal(third.target.hp,90);
 let next=third.target;
 for(let i=0;i<6;i++){const step=redStatusBoundary(next);assert.equal(step.constricted,true);assert.equal(step.constrictionEnded,i===5);next=step.state;}
 assert.equal(redConstrictionTick(next).damage,0);
 const frozen=redInflictStatus(initial,"freeze",()=>0);assert.equal(frozen.constrictionTurns,0);
});
