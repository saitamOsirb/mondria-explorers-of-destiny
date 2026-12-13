import test from "node:test";
import assert from "node:assert/strict";
import {solveGroundGetoutConstraints,simulateGroundGetoutPath} from "./ground-story-simulation.mjs";
const vars={rows:[{id:4,name:"SCENARIO_MAIN",type:2,arrayLength:2},{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
const main={idRaw:4,name:"SCENARIO_MAIN"},clear={idRaw:26,name:"CLEAR_COUNT"};
const write={kind:"scenario-write",variable:main,chapter:6,phase:2,commandOffset:100};
const before=(taken)=>({kind:"condition",comparison:"scenario-equal",variable:main,arg1:6,arg2:2,taken,commandOffset:76});
const guard=(value,taken=true)=>({kind:"dispatch-equality",comparison:"greater-or-equal",variable:clear,component:null,valueRaw:value,taken,commandOffset:124});
const path=(...timeline)=>({timeline,terminal:{kind:"native-terminal",opcode:0xee}});
const opt={referenceMainReset:true};
test("changed main scenario resets the count",()=>{
  const r=simulateGroundGetoutPath(path(write,guard(1,false)),{SCENARIO_MAIN:[6,1],CLEAR_COUNT:9},vars,{},opt);
  assert.equal(r.status,"matched-local-path");
  assert.equal(r.projectedState.CLEAR_COUNT,0);
});
test("identical main scenario retains count",()=>{
  const r=simulateGroundGetoutPath(path(write,guard(5)),{SCENARIO_MAIN:[6,2],CLEAR_COUNT:9},vars,{},opt);
  assert.equal(r.status,"matched-local-path");
  assert.equal(r.projectedState.CLEAR_COUNT,9);
});
test("coupled solver proves reset-dependent contradiction",()=>{
  const p=path(before(false),write,guard(1));
  assert.equal(solveGroundGetoutConstraints(p,vars).reason,"cross-variable-clear-count-effect");
  const r=solveGroundGetoutConstraints(p,vars,opt);
  assert.equal(r.status,"contradictory-local-constraints");
  assert.equal(r.variable,"SCENARIO_MAIN+CLEAR_COUNT");
});
test("coupled solver finds unchanged-scenario witness",()=>{
  const r=solveGroundGetoutConstraints(path(write,guard(5)),vars,opt);
  assert.equal(r.status,"local-constraint-witness");
  assert.deepEqual(r.witness.initialState.SCENARIO_MAIN,[6,2]);
  assert.ok(r.witness.initialState.CLEAR_COUNT>=5);
});
test("explicit count assignment after reset remains effective",()=>{
  const set={kind:"variable-update",variable:clear,operationRaw:0,valueRaw:7,commandOffset:112};
  const r=solveGroundGetoutConstraints(path(before(false),write,set,guard(7)),vars,opt);
  assert.equal(r.status,"local-constraint-witness");
  assert.equal(r.witness.projection.projectedState.CLEAR_COUNT,7);
});
