import test from "node:test";
import assert from "node:assert/strict";
import {createGroundCueCoordinator} from "./ground-cue-coordinator.mjs";

function fixture(){
  const q=createGroundCueCoordinator();
  q.attach("station");q.attach("actor");
  return q;
}
test("E4 delivers E3 only in the explicit unlock phase",()=>{
  const q=fixture();
  q.awaitCue("station",3);
  q.alertCue("actor",3);
  assert.equal(q.consume("station"),null);
  assert.equal(q.snapshot().contexts[0].waiting,3);
  assert.deepEqual(q.unlock(),{phase:0,delivered:[
    {actionId:"station",slot:"primary",cue:3,result:0,phase:0}
  ],discarded:[],active:false});
  assert.deepEqual(q.consume("station"),{cue:3,result:0,phase:0});
  assert.equal(q.consume("station"),null);
});
test("an alert before a wait in the same action phase is delivered",()=>{
  const q=fixture();
  q.alertCue("actor",3);
  q.awaitCue("station",3);
  assert.equal(q.unlock().delivered.length,1);
  assert.equal(q.consume("station").cue,3);
});
test("an alert with no waiter is discarded and cannot release a later wait",()=>{
  const q=fixture();
  q.alertCue("actor",3);
  assert.deepEqual(q.unlock().discarded,[3]);
  q.awaitCue("station",3);
  assert.equal(q.unlock().delivered.length,0);
  assert.equal(q.consume("station"),null);
  q.alertCue("actor",3);
  q.unlock();
  assert.equal(q.consume("station").phase,2);
});
test("duplicate alerts coalesce and broadcast to all matching contexts",()=>{
  const q=fixture();
  q.attach("npc");q.attach("station","secondary");
  q.awaitCue("station",3);q.awaitCue("station",3,"secondary");q.awaitCue("npc",3);
  q.alertCue("actor",3);q.alertCue("actor",3);
  assert.deepEqual(q.snapshot().pending,[3]);
  const out=q.unlock();
  assert.equal(out.delivered.length,3);
  assert.ok(out.delivered.some(x=>x.actionId==="station"&&x.slot==="secondary"));
  assert.throws(()=>q.consume("station","secondary"),/restoration/);
  assert.equal(q.snapshot().contexts.find(x=>x.slot==="secondary").ready.result,0);
  assert.equal(q.unlock().delivered.length,0);
});
test("other cue IDs and independent scene instances remain isolated",()=>{
  const q=fixture(),other=fixture();
  q.awaitCue("station",5);other.awaitCue("station",3);
  q.alertCue("actor",3);
  assert.deepEqual(q.unlock().discarded,[3]);
  assert.equal(other.unlock().delivered.length,0);
  assert.equal(q.consume("station"),null);
  assert.equal(other.consume("station"),null);
});
test("detached actors do not receive pending notifications or retain stale waits",()=>{
  const q=fixture();
  q.awaitCue("station",3);
  q.alertCue("actor",3);
  q.detach("station");
  assert.deepEqual(q.unlock().discarded,[3]);
  q.attach("station");
  assert.equal(q.consume("station"),null);
  assert.equal(q.snapshot().contexts.find(x=>x.actionId==="station").waiting,null);
});
test("unsupported cues, duplicate contexts and suspended emitters fail closed",()=>{
  const q=fixture();
  for(const cue of [0,128,129,-1,3.5])assert.throws(()=>q.awaitCue("station",cue),RangeError);
  assert.throws(()=>q.attach("station"),/duplicate/);
  assert.throws(()=>q.awaitCue("absent",3),/unregistered/);
  q.attach("actor","secondary");
  assert.throws(()=>q.alertCue("actor",3,"secondary"),/secondary/);
  q.awaitCue("station",3);
  assert.throws(()=>q.alertCue("station",3),/suspended/);
  assert.throws(()=>q.awaitCue("station",5),/suspended/);
  q.alertCue("actor",3);q.unlock();
  assert.throws(()=>q.awaitCue("station",5),/suspended/);
  q.consume("station");q.awaitCue("station",5);
  assert.equal(q.snapshot().contexts[0].waiting,5);
});

test("E5 remains pending until an ordinary E3 receives the same cue",()=>{
  const q=fixture();
  q.awaitConditionalCue("actor",7,4);
  assert.equal(q.snapshot().contexts[1].waiting,135);
  assert.deepEqual(q.unlock().delivered,[]);
  assert.deepEqual(q.snapshot().conditional,[7]);
  assert.equal(q.snapshot().dirty,false);
  assert.deepEqual(q.unlock().delivered,[]);
  q.awaitCue("station",7);
  assert.equal(q.unlock().delivered.length,2);
  assert.deepEqual(q.consume("station"),{cue:7,result:4,phase:2});
  assert.deepEqual(q.consume("actor"),{cue:7,result:4,phase:2});
  assert.deepEqual(q.snapshot().pending,[]);
  assert.deepEqual(q.snapshot().conditional,[]);
});
test("E5 and E3 handshake in the same phase regardless of registration order",()=>{
  for(const reverse of [false,true]){
    const q=fixture();
    if(reverse){q.awaitConditionalCue("actor",7,2);q.awaitCue("station",7);}
    else{q.awaitCue("station",7);q.awaitConditionalCue("actor",7,2);}
    assert.deepEqual(q.unlock().delivered.map(x=>x.actionId),["station","actor"]);
    assert.equal(q.consume("station").result,2);
    assert.equal(q.consume("actor").result,2);
  }
});
test("E4 replaces shared result but does not clear the E5 condition",()=>{
  const q=fixture();q.attach("emitter");
  q.awaitConditionalCue("actor",7,9);
  q.alertCue("emitter",7);
  assert.deepEqual(q.unlock().discarded,[]);
  assert.deepEqual(q.snapshot().conditional,[7]);
  q.awaitCue("station",7);q.unlock();
  assert.equal(q.consume("station").result,0);
  assert.equal(q.consume("actor").result,0);
});
test("last native label write wins and resume reads the live discriminant",()=>{
  const q=fixture();q.attach("npc");q.attach("emitter");
  q.awaitCue("station",7);
  q.awaitConditionalCue("actor",7,4);
  q.awaitConditionalCue("npc",7,8);
  assert.ok(q.unlock().delivered.every(x=>x.result===8));
  q.alertCue("emitter",7);
  assert.equal(q.consume("station").result,0);
  assert.equal(q.consume("actor").result,0);
  assert.equal(q.consume("npc").result,0);
});
test("conditional waiters on other cue IDs and isolated instances remain blocked",()=>{
  const q=fixture(),other=fixture();
  q.awaitConditionalCue("actor",7,4);
  q.awaitCue("station",5);
  other.awaitCue("station",7);
  assert.equal(q.unlock().delivered.length,0);
  assert.equal(other.unlock().delivered.length,0);
  assert.equal(q.consume("actor"),null);
  assert.equal(other.consume("station"),null);
});
test("secondary ordinary waiter satisfies E5 without simulating restoration",()=>{
  const q=fixture();q.attach("station","secondary");
  q.awaitCue("station",7,"secondary");
  q.awaitConditionalCue("actor",7,3);
  assert.equal(q.unlock().delivered.length,2);
  assert.equal(q.consume("actor").result,3);
  assert.throws(()=>q.consume("station","secondary"),/restoration/);
  assert.equal(q.snapshot().contexts.find(c=>c.slot==="secondary").ready.result,3);
});
test("invalid conditional results and unsupported encoded cues fail closed",()=>{
  const q=fixture();
  for(const result of [-1,256,1.5,undefined])assert.throws(()=>q.awaitConditionalCue("actor",7,result),RangeError);
  for(const cue of [0,128,129])assert.throws(()=>q.awaitConditionalCue("actor",cue,1),RangeError);
  assert.deepEqual(q.snapshot().pending,[]);
  q.awaitConditionalCue("actor",7,255);
  assert.throws(()=>q.alertCue("actor",7),/suspended/);
  assert.throws(()=>q.awaitConditionalCue("actor",7,1),/suspended/);
});
