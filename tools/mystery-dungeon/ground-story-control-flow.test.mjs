import test from "node:test";
import assert from "node:assert/strict";
import { traceGroundGetoutPaths } from "./ground-story-getout.mjs";
import { composeGroundControlFlow } from "./ground-story-control-flow.mjs";

const stride=24;
const cmd=(offset,op,argShort=0,arg1=0)=>({offset,op,argByte:0,argShort,arg1,arg2:0});
function run(entries,variableTable={rows:[]},options={}){
  const commands=new Map(entries);
  const table={rows:entries.map(([id,cs])=>({id,name:"F"+id,scriptOffset:cs[0].offset}))};
  const trace=traceGroundGetoutPaths(commands.get(1),stride,variableTable,table,{eventDispatch:true});
  assert.equal(trace.paths.length,1);
  return composeGroundControlFlow({functionId:1,path:trace.paths[0]},commands,variableTable,table,stride,options);
}
test("native E8 and EE preserve writes across continuation",()=>{
  const vars={rows:[{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
  const result=run([[1,[cmd(100,0xe8,2),cmd(124,0xa6,26,9),cmd(148,0xee)]],
    [2,[cmd(300,0xa6,26,3),cmd(324,0xee)]]],vars);
  assert.equal(result.truncated,false);
  const r=result.routes[0];
  assert.deepEqual(r.transitions.map(t=>t.kind),["call","direct-return"]);
  assert.equal(r.transitions[1].toOffset,124);
  assert.equal(r.savedContinuation,null);
  assert.equal(r.audit.witness.projection.projectedState.CLEAR_COUNT,9);
  assert.equal(r.active,false);
});
test("native E9 retains the saved caller until EE",()=>{
  const r=run([[1,[cmd(100,0xe8,2),cmd(124,0xee)]],
    [2,[cmd(300,0xe9,3)]],[3,[cmd(500,0xee)]]]).routes[0];
  assert.deepEqual(r.transitions.map(t=>t.kind),["call","tail-transfer","direct-return"]);
  assert.equal(r.transitions.at(-1).toFunctionId,1);
});
test("native nested E8 replaces rather than stacks the return context",()=>{
  const r=run([[1,[cmd(100,0xe8,2),cmd(124,0xee)]],
    [2,[cmd(300,0xe8,3),cmd(324,0xee)]],[3,[cmd(500,0xee)]]]).routes[0];
  assert.deepEqual(r.transitions.map(t=>t.kind),["call","call","direct-return"]);
  assert.equal(r.transitions[1].overwritesSavedContext,true);
  assert.equal(r.transitions.at(-1).toFunctionId,2);
  assert.equal(r.savedContinuation,null);
});
test("native service boundary does not falsely return to caller",()=>{
  const service={...cmd(300,0x3b),argByte:1};
  const r=run([[1,[cmd(100,0xe8,2),cmd(124,0xee)]],[2,[service,cmd(324,0xee)]]]).routes[0];
  assert.equal(r.terminal.kind,"native-service-boundary");
  assert.deepEqual(r.savedContinuation,{functionId:1,offset:124});
  assert.equal(r.audit.status,"indeterminate");
});
test("continuation tracing keeps labels before the resume offset",()=>{
  const commands=[cmd(100,0xf4,1),cmd(124,0xee),cmd(148,0xe7,1)];
  const trace=traceGroundGetoutPaths(commands,stride,{rows:[]},{rows:[]},{eventDispatch:true,startOffset:148});
  assert.equal(trace.paths[0].terminal.commandOffset,124);
  assert.equal(trace.paths[0].terminal.opcode,0xee);
});

test("composition prunes only proven contradictory prefixes before returning",()=>{
  const vars={rows:[{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
  const guard={...cmd(300,0xb4,1,26),argByte:5,arg2:5};
  const r=run([[1,[cmd(100,0xa6,26,0),cmd(124,0xe8,2),cmd(148,0xee)]],
    [2,[guard,cmd(324,0xee),cmd(348,0xf4,1),cmd(372,0xee)]]],vars);
  assert.equal(r.truncated,false);
  assert.equal(r.pruned.length,1);
  assert.equal(r.pruned[0].variable,"CLEAR_COUNT");
  assert.equal(r.pruned[0].commandOffset,372);
  assert.equal(r.routes.length,1);
  assert.equal(r.routes[0].transitions.at(-1).commandOffset,324);
  assert.equal(r.routes[0].audit.status,"local-constraint-witness");
});
test("composition exposes state and candidate cutoffs without claiming completion",()=>{
  const entries=[[1,[cmd(100,0xe8,2),cmd(124,0xee)]],[2,[cmd(300,0xee)]]];
  const state=run(entries,{rows:[]},{maxStates:1});
  assert.equal(state.truncated,true);
  assert.equal(state.cutoffs.state,1);
  assert.equal(state.routes.length,0);
  const candidate=run(entries,{rows:[]},{maxCandidates:1});
  assert.equal(candidate.truncated,true);
  assert.equal(candidate.cutoffs.candidate,1);
});
test("indeterminate service remains a route rather than a pruned contradiction",()=>{
  const service={...cmd(300,0x3b),argByte:1};
  const r=run([[1,[cmd(100,0xe8,2),cmd(124,0xee)]],[2,[service,cmd(324,0xee)]]]);
  assert.equal(r.pruned.length,0);
  assert.equal(r.routes.length,1);
  assert.equal(r.routes[0].audit.status,"indeterminate");
});

const scheduledOptions={scheduledContext:"same-map-action-state-2-no-backup"};
test("scheduled event remains a boundary without an explicit map action context",()=>{
  const r=run([[1,[cmd(100,0x1b,2),cmd(124,0xee)]],[2,[cmd(300,0xee)]]]).routes[0];
  assert.equal(r.terminal.kind,"scheduled-event-boundary");
  assert.equal(r.transitions.length,0);
});
test("same map action replacement discards saved return but preserves global writes",()=>{
  const vars={rows:[{id:26,name:"CLEAR_COUNT",type:2,arrayLength:1}]};
  const r=run([[1,[cmd(100,0xa6,26,3),cmd(124,0xe8,2),cmd(148,0xa6,26,99),cmd(172,0xee)]],
    [2,[cmd(300,0x1b,3),cmd(324,0xee)]],[3,[cmd(500,0xee)]]],vars,scheduledOptions).routes[0];
  assert.deepEqual(r.transitions.map(t=>t.kind),["call","scheduled-map-replacement"]);
  assert.deepEqual(r.transitions[1].discardedContinuation,{functionId:1,offset:148});
  assert.equal(r.transitions[1].localContextReset,true);
  assert.equal(r.savedContinuation,null);
  assert.equal(r.terminal.commandOffset,500);
  assert.equal(r.audit.witness.projection.projectedState.CLEAR_COUNT,3);
  assert.equal(r.contextAssumption,scheduledOptions.scheduledContext);
  assert.equal(r.active,false);
});
test("scheduled audit stops at a second replacement rather than exceeding its horizon",()=>{
  const r=run([[1,[cmd(100,0x1b,2)]],[2,[cmd(300,0x1b,3)]],[3,[cmd(500,0xee)]]],
    {rows:[]},scheduledOptions).routes[0];
  assert.equal(r.transitions.length,1);
  assert.equal(r.terminal.kind,"scheduled-event-boundary");
  assert.equal(r.terminal.functionIdRaw,3);
});
test("scheduled replacement rejects absent native targets",()=>{
  const r=run([[1,[cmd(100,0x1b,2)]]],{rows:[]},scheduledOptions).routes[0];
  assert.equal(r.terminal.kind,"unresolved-scheduled-target");
  assert.equal(r.transitions.length,0);
});
