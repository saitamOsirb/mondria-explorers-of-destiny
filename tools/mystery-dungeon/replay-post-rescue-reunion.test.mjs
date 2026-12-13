import test from "node:test";
import assert from "node:assert/strict";
import {rereadReunionScript,simulateReunionHypothesis} from "./replay-post-rescue-reunion.mjs";
const cmd=(offset,op,argShort=0)=>({offset,op,argByte:0,argShort,arg1:0,arg2:0,trailingZero:true});
test("replay rereads native command records and rejects altered evidence",()=>{
 const rom=Buffer.alloc(48);rom[0]=0xdb;rom.writeInt16LE(1,2);rom[24]=0xef;
 const script={scriptOffset:0,commands:[{...cmd(0,0xdb,1),opcode:0xdb},{...cmd(24,0xef),opcode:0xef}]};
 assert.equal(rereadReunionScript(rom,script,2).length,2);
 script.commands[0].argShort=2;
 assert.throws(()=>rereadReunionScript(rom,script,2),/mismatch/);
});
test("hypothesis uses the existing cue coordinator without skipping unsupported instructions",()=>{
 const programs=[{id:"station",category:"map",commands:[cmd(0,0xe3,5),cmd(24,0xef)]},
 {id:"actor:0",category:"lives",commands:[cmd(48,0xe4,5),cmd(72,0xf0)]}];
 const replay=simulateReunionHypothesis(programs,{maxPhases:32});
 assert.equal(replay.result.status,"completed");
 assert.equal(replay.assumptions.length,0);
 const blocked=simulateReunionHypothesis([{id:"station",category:"map",commands:[cmd(0,0x3b),cmd(24,0xef)]}],{maxPhases:32});
 assert.equal(blocked.result.status,"blocked");
 assert.equal(blocked.result.boundary.opcode,0x3b);
});
test("hypothesis explicitly records synthetic movement completion",()=>{
 const move={...cmd(0,0x6a,128),arg2:8};
 const replay=simulateReunionHypothesis([{id:"actor:53",category:"lives",commands:[move,cmd(24,0xf0)]}],{maxPhases:32});
 assert.equal(replay.result.status,"completed");
 assert.equal(replay.assumptions.length,1);
 assert.equal(replay.assumptions[0].outcome,"target-reached");
});

test("berry receipt requires matching observation and yields before continuation",()=>{
 const reward={...cmd(0,0x3c),argByte:44,arg1:55,arg2:0};
 const programs=[{id:"actor:0",category:"lives",commands:[reward,cmd(24,0xf0)]}];
 const replay=simulateReunionHypothesis(programs,{maxPhases:32});
 assert.equal(replay.result.status,"completed");
 assert.equal(replay.assumptions.length,1);
 assert.equal(replay.assumptions[0].itemId,55);
 const p=replay.result.presentationProjections.find(x=>x.kind==="native-service-request");
 assert.equal(p.inventoryMutation,false);
 assert.equal(p.quantity,1);
 const resume=replay.result.trace.find(x=>x.kind==="service-resume");
 assert.equal(resume.phase,1);
 assert.equal(resume.result,0);
 assert.equal(resume.inventoryMutation,false);
});
test("three sequential berry rewards retain item identities and receipt modes",()=>{
 const commands=[[55,0],[66,1],[63,1]].map(([arg1,arg2],i)=>({...cmd(i*24,0x3c),argByte:44,arg1,arg2}));
 commands.push(cmd(72,0xf0));
 const replay=simulateReunionHypothesis([{id:"actor:0",category:"lives",commands}],{maxPhases:32});
 assert.equal(replay.result.status,"completed");
 assert.deepEqual(replay.assumptions.map(s=>[s.itemId,s.receiptMode]),[[55,0],[66,1],[63,1]]);
 assert.deepEqual(replay.result.trace.filter(t=>t.kind==="service-resume").map(t=>t.phase),[1,2,3]);
});
test("unknown item reward remains unsupported",()=>{
 const replay=simulateReunionHypothesis([{id:"actor:0",category:"lives",commands:[{...cmd(0,0x3c),argByte:44,arg1:54},cmd(24,0xf0)]}],{maxPhases:32});
 assert.equal(replay.result.status,"blocked");
 assert.equal(replay.result.boundary.reason,"unsupported-native-instruction");
 assert.equal(replay.assumptions.length,0);
});

// Native alerts are transient: a synthetic one-phase exit may emit before the waiter.
test("GroundLink timing sensitivity preserves transient cues",()=>{
 const programs=[{id:"station",category:"map",commands:[cmd(0,0xdb,30),cmd(24,0xe3,5),cmd(48,0xef)]},
 {id:"actor:53",category:"lives",commands:[{...cmd(72,0x6b,256),arg1:14},cmd(96,0xe4,5),cmd(120,0xf0)]}];
 const fast=simulateReunionHypothesis(programs,{maxPhases:64});
 assert.equal(fast.result.status,"unresolved-cue-wait");
 assert.ok(fast.result.trace.some(t=>t.kind==="unlock"&&t.discarded.includes(5)));
 const slower=simulateReunionHypothesis(programs,{maxPhases:64,groundLinkWalkPhases:32});
 assert.equal(slower.result.status,"completed");
 assert.equal(slower.assumptions[0].completedPhase-slower.assumptions[0].phase,32);
 assert.ok(slower.result.trace.some(t=>t.kind==="cue-resume"&&t.cue===5));
 assert.throws(()=>simulateReunionHypothesis(programs,{groundLinkWalkPhases:0}),RangeError);
});

test("sweat timing experiment changes only immediate effect 92 waits on reunion actors",()=>{
 const programs=["actor:0","actor:34","actor:53"].map((id,i)=>({id,category:"lives",commands:[
  {...cmd(i*96,0x56),arg1:92},cmd(i*96+24,0xde),cmd(i*96+48,0xde),cmd(i*96+72,0xf0)
 ]}));
 const run=options=>simulateReunionHypothesis(programs,{maxPhases:128,...options});
 const baseline=run({});
 assert.equal(baseline.result.status,"completed");
 assert.ok(baseline.assumptions.every(a=>a.completedPhase-a.phase===1));
 const experiment=run({sweatWaitPhases:20});
 assert.equal(experiment.result.status,"completed");
 for(const id of ["actor:0","actor:34","actor:53"]){
  const waits=experiment.assumptions.filter(a=>a.actionId===id);
  assert.deepEqual(waits.map(a=>a.completedPhase-a.phase),id==="actor:53"?[1,1]:[20,1]);
 }
 const unrelated=simulateReunionHypothesis([{id:"actor:0",category:"lives",commands:[
  {...cmd(0,0x56),arg1:93},cmd(24,0xde),cmd(48,0xf0)
 ]}],{maxPhases:128,sweatWaitPhases:48});
 assert.equal(unrelated.assumptions[0].completedPhase-unrelated.assumptions[0].phase,1);
 assert.throws(()=>run({sweatWaitPhases:0}),RangeError);
});
