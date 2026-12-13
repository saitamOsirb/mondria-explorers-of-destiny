import test from "node:test";
import assert from "node:assert/strict";
import {redInitialSpeed,redSpeedStage,redApplySpeed,redTickSpeed,redSpeedCanAct,redNextSpeedPhase} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-speed-clock.js";
test("original 24-phase clock has 3, 6, 12, 18 and 24 action opportunities",()=>{
 const phases=Array.from({length:24},(_,i)=>i);
 assert.deepEqual([0,1,2,3,4].map(s=>phases.filter(p=>redSpeedCanAct(s,p)).length),[3,6,12,18,24]);
 assert.deepEqual(phases.filter(p=>redSpeedCanAct(0,p)),[7,15,23]);
 assert.deepEqual(phases.filter(p=>redSpeedCanAct(1,p)),[3,7,11,15,19,23]);
 assert.deepEqual(phases.filter(p=>redSpeedCanAct(2,p)),[1,3,5,7,9,11,13,15,17,19,21,23]);
 assert.deepEqual(phases.filter(p=>redSpeedCanAct(3,p)),[1,2,3,5,6,7,9,10,11,13,14,15,17,18,19,21,22,23]);
 assert.equal(redNextSpeedPhase(23),0);assert.equal(redNextSpeedPhase(7),8);
 assert.throws(()=>redSpeedCanAct(1,24));
});
test("speed counters stack independently and expire on individual actor boundaries",()=>{
 const initial=redInitialSpeed(),first=redApplySpeed(initial,"up",()=>0);
 const second=redApplySpeed(redTickSpeed(first),"up",()=>1);
 assert.deepEqual(initial.up,[0,0,0,0,0]);assert.deepEqual(second.up,[8,10,0,0,0]);
 const slowed=redApplySpeed(second,"down",()=>1);
 assert.deepEqual(slowed.down,[8,0,0,0,0]);assert.equal(redSpeedStage(slowed),2);
 let next=slowed;for(let i=0;i<8;i++)next=redTickSpeed(next);
 assert.deepEqual(next.up,[0,2,0,0,0]);assert.equal(redSpeedStage(next),2);
 next=redTickSpeed(redTickSpeed(next));assert.equal(redSpeedStage(next),1);
});
test("speed is bounded and paralysis subtracts one stage without deleting timers",()=>{
 let state=redInitialSpeed();for(let i=0;i<3;i++)state=redApplySpeed(state,"up",()=>0);
 assert.equal(redSpeedStage(state),4);
 assert.equal(redApplySpeed(state,"up",()=>{throw Error("capped");}),state);
 assert.equal(redSpeedStage(state,1,true),3);
 const slow=redApplySpeed(redInitialSpeed(),"down",()=>0);
 assert.deepEqual(slow.down,[7,0,0,0,0]);assert.equal(redSpeedStage(slow),0);
 assert.equal(redApplySpeed(slow,"down",()=>{throw Error("capped");}),slow);
 assert.equal(redSpeedStage(slow,2),1);
 assert.throws(()=>redApplySpeed(redInitialSpeed(),"up",()=>2));
 assert.throws(()=>redSpeedStage({up:[],down:[]}));
});
