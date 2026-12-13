import test from "node:test";
import assert from "node:assert/strict";
import {projectRescueJobWrites} from "./ground-rescue-job.mjs";
import {traceGroundGetoutPaths} from "./ground-story-getout.mjs";
import {solveGroundGetoutConstraints} from "./ground-story-simulation.mjs";
const vars={rows:[
  {id:19,name:"DUNGEON_SELECT",type:5,arrayLength:1},
  {id:45,name:"RESCUE_SCENARIO_ORDER_LIST",type:1,arrayLength:64},
  {id:46,name:"RESCUE_SCENARIO_JOB_LIST",type:1,arrayLength:64}
]};
const cmd=(offset,op,argShort=0,argByte=0)=>({offset,op,argShort,argByte,arg1:0,arg2:0});
const effect=(id,value=true)=>({kind:"rescue-job-write",rescueDungeonIdRaw:id,value,commandOffset:100});
const guard=(n,taken=true)=>({kind:"dispatch-equality",comparison:"equal",variable:{idRaw:19,name:"DUNGEON_SELECT"},valueRaw:n,taken,commandOffset:124});
const path=(...timeline)=>({timeline,terminal:{kind:"native-terminal",opcode:0xee}});
test("reference mappings distinguish rescue and script dungeon IDs",()=>{
  for(const [id,expected] of [[18,26],[24,32],[25,33],[8,11],[29,37]])
    assert.equal(projectRescueJobWrites(vars,id,true).selection.valueRaw,expected);
});
test("enabled rescue job clears order, selects dungeon and sets job",()=>{
  const r=solveGroundGetoutConstraints(path(effect(18),guard(26)),vars);
  assert.equal(r.status,"local-constraint-witness");
  assert.deepEqual(r.witness.projection.writes.map(w=>[w.variable,w.arrayIndex??null,w.value]),[
    ["RESCUE_SCENARIO_ORDER_LIST",18,0],["DUNGEON_SELECT",null,26],["RESCUE_SCENARIO_JOB_LIST",18,1]
  ]);
  assert.equal(solveGroundGetoutConstraints(path(effect(18),guard(18)),vars).status,"contradictory-local-constraints");
});
test("disabled job does not change selection or order",()=>{
  const r=solveGroundGetoutConstraints(path(effect(18,false),guard(7)),vars);
  assert.equal(r.status,"local-constraint-witness");
  assert.equal(r.witness.projection.projectedState.DUNGEON_SELECT,7);
  assert.equal(r.witness.projection.writes.length,1);
  assert.equal(r.witness.projection.writes[0].value,0);
});
test("dummy IDs and unverified variable layouts are rejected",()=>{
  assert.equal(projectRescueJobWrites(vars,13,true),null);
  assert.equal(projectRescueJobWrites(vars,31,true),null);
  assert.equal(projectRescueJobWrites({rows:vars.rows.slice(0,2)},18,true),null);
  assert.equal(solveGroundGetoutConstraints(path(effect(13)),vars).status,"indeterminate");
});
test("AF continuation is opt-in; AE remains an unresolved service",()=>{
  const commands=[cmd(100,0xaf,18,1),cmd(124,0xae,28,1),cmd(148,0xee)];
  const base=traceGroundGetoutPaths(commands,24,vars,{rows:[]},{eventDispatch:true}).paths[0];
  const projected=traceGroundGetoutPaths(commands,24,vars,{rows:[]},{eventDispatch:true,referenceRescueJobs:true}).paths[0];
  assert.equal(base.terminal.kind,"rescue-job-boundary");
  assert.equal(projected.timeline[0].kind,"rescue-job-write");
  assert.equal(projected.terminal.kind,"rescue-order-boundary");
});
