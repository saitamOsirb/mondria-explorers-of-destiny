import test from "node:test";
import assert from "node:assert/strict";
import {verifyObservedReunion,auditPostRescueGroup} from "./ground-post-rescue-audit.mjs";
const candidate=()=>({status:"unique-placement-and-self-select-candidate",candidates:[{headerOffset:5065696,stationOffset:5053428,group:3,sector:0,referenceTopology:true,stationStatus:"bounded",nativeMapIds:[183],selectMapIds:[183],selectedAliases:[183]}]});
test("observed reunion binding requires exact independent evidence",()=>{
 assert.equal(verifyObservedReunion(candidate()),true);
 for(const patch of [{headerOffset:1},{stationOffset:2},{selectedAliases:[184]},{stationStatus:"unknown"},{nativeMapIds:[183,184]}]){
  const d=candidate();Object.assign(d.candidates[0],patch);assert.equal(verifyObservedReunion(d),false);
 }
 const d=candidate();d.candidates.push({...d.candidates[0]});assert.equal(verifyObservedReunion(d),false);
});
test("group audit includes effects, unbounded scripts and static cue occurrences",()=>{
 const cmd=(opcode,offset)=>({opcode,offset,argByte:0,argShort:3,arg1:0,arg2:0});
 const result=auditPostRescueGroup({sectors:[{sector:0,stations:[{scriptOffset:24,status:"bounded",commands:[cmd(0xe3,24)]}],
 actors:[{kind:0,offset:100,slots:[{role:"initialization",scriptOffset:48,status:"unknown",commands:[]}]}],
 effects:[{kind:0,offset:200,slots:[{role:"effect",scriptOffset:72,status:"structural-span-candidate",commands:[cmd(0xe4,72)]}]}]}]});
 assert.equal(result.active,false);assert.equal(result.sources.length,3);assert.equal(result.missing.length,1);
 assert.equal(result.cues[0].status,"both-occurrences-observed");assert.equal(result.cues[0].emitters[0].category,"effects");
 assert.equal(result.opcodeCounts[0].referenceName,"AWAIT_CUE");
});
test("unmatched cues never imply deadlock or completion",()=>{
 const result=auditPostRescueGroup({sectors:[{sector:0,stations:[{scriptOffset:0,status:"bounded",commands:[{opcode:0xe3,offset:0,argByte:0,argShort:5,arg1:0,arg2:0}]}]}]});
 assert.equal(result.cues[0].status,"unmatched-in-decoded-subset");
});
