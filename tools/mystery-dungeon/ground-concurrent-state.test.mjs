import test from "node:test";
import assert from "node:assert/strict";
import {simulateGroundConcurrentScripts as simulate} from "./ground-concurrent-script.mjs";
import {createGroundConcurrentState} from "./ground-concurrent-state.mjs";

const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
const variableTable={status:"verified-native-regional-variable-table",rows:[
  row(3,"SCENARIO_SELECT",2,2),row(4,"SCENARIO_MAIN",2,2),
  row(14,"GROUND_ENTER",5),row(20,"DUNGEON_ENTER",5),row(23,"DUNGEON_RESULT",2),
  row(26,"CLEAR_COUNT",2),row(29,"PLAYER_KIND",2),row(37,"WARP_LIST",1,16),row(38,"WARP_LOCK",3),row(73,"EVENT_B01P01",1,16)
]};
function program(id,category,records,start=256){
  return {id,category,commands:records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0,trailingZero=true],i)=>
    ({op,argByte,argShort,arg1,arg2,trailingZero,offset:start+i*24}))};
}
const run=(records,initialState={})=>simulate([program("station","map",records)],{variableTable,initialState});
test("C4/C5 read explicit chapter and phase and follow the first matching native case",()=>{
  const r=run([[0xc4,0,4],[0xcc,0,1,15],[0x30],[0xf4,0,1],
    [0xc5,0,4],[0xcd,6,2,7],[0x30],[0xf4,0,2],[0xef]],{SCENARIO_MAIN:[15,7]});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.trace.filter(x=>x.kind==="narrative-dispatch").map(x=>[x.component,x.value]),[[0,15],[1,7]]);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,448);
});
test("C0 and B9 require explicit values and preserve missing-state boundary provenance",()=>{
  const r=run([[0xc0,0,38],[0xef]]);
  assert.equal(r.boundary.reason,"missing-initial-variable");
  assert.equal(r.boundary.variable,"WARP_LOCK");
  const q=run([[0xb9,1,4,15,7],[0xef]]);
  assert.equal(q.boundary.variable,"SCENARIO_MAIN");
  assert.equal(q.narrativeState.writes.length,0);
  const p=run([[0xc0,0,38],[0xcc,0,1,3],[0x30],[0xf4,0,1],[0xef]],{WARP_LOCK:3});
  assert.equal(p.status,"completed");
});
test("B8 B9 BA reuse scenario ordering including chapter 58 and negative phase",()=>{
  const records=op=>[[op,1,4,15,-1],[0x30],[0xf4,0,1],[0xef]];
  assert.equal(run(records(0xb9),{SCENARIO_MAIN:[15,3]}).status,"completed");
  assert.equal(run(records(0xb8),{SCENARIO_MAIN:[14,9]}).status,"completed");
  assert.equal(run(records(0xba),{SCENARIO_MAIN:[16,0]}).status,"completed");
  assert.equal(run(records(0xba),{SCENARIO_MAIN:[58,0]}).boundary.opcode,0x30);
});
test("A6 and AB project ordered scalar writes without mutating caller state",()=>{
  const initial={GROUND_ENTER:4,DUNGEON_ENTER:8,DUNGEON_RESULT:2};
  const r=run([[0xa6,0,14,13],[0xab,0,6,-1],[0xef]],initial);
  assert.equal(r.status,"completed");
  assert.deepEqual(r.narrativeState.values,{GROUND_ENTER:13,DUNGEON_ENTER:-1,DUNGEON_RESULT:6});
  assert.deepEqual(r.narrativeState.writes.map(w=>[w.variable,w.value]),[
    ["GROUND_ENTER",13],["DUNGEON_ENTER",-1],["DUNGEON_RESULT",6]]);
  assert.deepEqual(initial,{GROUND_ENTER:4,DUNGEON_ENTER:8,DUNGEON_RESULT:2});
  assert.equal(run([[0xab,0,6,-1],[0xef]]).narrativeState.active,false);
});
test("invalid AB is atomic and unsupported arithmetic never advances",()=>{
  const initialState={DUNGEON_ENTER:8,DUNGEON_RESULT:2};
  const r=run([[0xab,0,256,-1],[0xef]],initialState);
  assert.equal(r.boundary.reason,"unsupported-variable-write");
  assert.deepEqual(r.narrativeState.values,initialState);
  assert.equal(r.narrativeState.writes.length,0);
  assert.equal(run([[0xa6,2,14,1],[0xef]]).boundary.reason,"unsupported-variable-operation");
});
test("narrative state is shared inside a scene but isolated across simulations",()=>{
  const programs=[
    program("station","map",[[0xa6,0,14,13],[0xef]]),
    program("actor","lives",[[0xb3,1,14,13],[0x30],[0xf4,0,1],[0xf0]],1024)
  ];
  assert.equal(simulate(programs,{variableTable}).status,"completed");
  assert.equal(run([[0xc0,0,14],[0xef]]).boundary.reason,"missing-initial-variable");
});
test("unverified variables and invalid input types fail closed",()=>{
  assert.throws(()=>createGroundConcurrentState({...variableTable,status:"unverified-native-variable-table"}),/unverified/);
  assert.throws(()=>createGroundConcurrentState(variableTable,{SCENARIO_MAIN:[15,256]}),/invalid initial/);
  assert.throws(()=>createGroundConcurrentState(variableTable,{UNKNOWN:1}),/invalid initial/);
  assert.equal(run([[0xc4,0,14],[0xef]],{GROUND_ENTER:1}).boundary.reason,"unsupported-variable-domain");
  assert.equal(run([[0xc0,0,99],[0xef]]).boundary.reason,"unsupported-variable-domain");
});

test("A5 clears WARP_LIST as sixteen native bits and keeps input and output arrays isolated",()=>{
  const original=Array(16).fill(1);
  const model=createGroundConcurrentState(variableTable,{WARP_LIST:original});
  const c=program("station","map",[[0xa5,0,37]]).commands[0];
  const result=model.apply(c);
  assert.equal(result.kind,"write");
  assert.deepEqual(model.snapshot().values.WARP_LIST,Array(16).fill(0));
  assert.deepEqual(original,Array(16).fill(1));
  result.changes[0].value[0]=1;
  const snapshot=model.snapshot();
  snapshot.writes[0].value[1]=1;
  assert.deepEqual(model.snapshot().writes[0].value,Array(16).fill(0));
  assert.deepEqual(model.snapshot().values.WARP_LIST,Array(16).fill(0));
});
test("A5 clears supported scalar variables without requiring a previous value",()=>{
  const r=run([[0xa5,0,38],[0xef]]);
  assert.equal(r.status,"completed");
  assert.equal(r.narrativeState.values.WARP_LOCK,0);
  assert.equal(r.narrativeState.writes[0].active,false);
});
test("A5 does not erase scenario tracks or accept malformed operands",()=>{
  const r=run([[0xa5,0,4],[0xef]],{SCENARIO_MAIN:[15,7]});
  assert.equal(r.boundary.reason,"unsupported-variable-domain");
  assert.deepEqual(r.narrativeState.values.SCENARIO_MAIN,[15,7]);
  assert.equal(run([[0xa5,0,37,1],[0xef]]).boundary.reason,"invalid-variable-operands");
  assert.throws(()=>createGroundConcurrentState(variableTable,{WARP_LIST:[1,0]}),/invalid initial/);
});

test("B4 uses arg1 for variable ID and argShort for label, including CLEAR_COUNT >= 2",()=>{
  const records=[[0xb4,5,1,26,2],[0x30],[0xf4,0,1],[0xef]];
  assert.equal(run(records).boundary.variable,"CLEAR_COUNT");
  assert.equal(run(records,{CLEAR_COUNT:1}).boundary.opcode,0x30);
  assert.equal(run(records,{CLEAR_COUNT:2}).status,"completed");
  assert.equal(run(records,{CLEAR_COUNT:3}).status,"completed");
  assert.equal(run([[0xb4,11,1,26,2],[0xef]],{CLEAR_COUNT:2}).boundary.reason,"unsupported-variable-comparison");
});
test("AC writes native PLAYER_KIND by name rather than treating species as a variable ID",()=>{
  const r=run([[0xac,0,2],[0xef]]);
  assert.equal(r.status,"completed");
  assert.deepEqual(r.narrativeState.values,{PLAYER_KIND:2});
  assert.equal(run([[0xac,0,256],[0xef]]).boundary.reason,"unsupported-variable-write");
});

test("B6 uses native array ID and element index rather than label as variable ID",()=>{
  const records=[[0xb6,0,1,73,3],[0x30],[0xf4,0,1],[0xef]];
  const values=Array(16).fill(0);values[3]=1;
  const r=run(records,{EVENT_B01P01:values});
  assert.equal(r.status,"completed");
  const p=r.trace.find(e=>e.kind==="narrative-predicate");
  assert.deepEqual([p.variable,p.index,p.value,p.taken],["EVENT_B01P01",3,1,true]);
  assert.equal(run(records,{EVENT_B01P01:Array(16).fill(0)}).boundary.opcode,0x30);
  assert.equal(run(records).boundary.variable,"EVENT_B01P01");
});
test("B6 rejects invalid array domains, indices and bit values without mutating initial state",()=>{
  assert.equal(run([[0xb6,0,1,38,0],[0xef]],{WARP_LOCK:1}).boundary.reason,"unsupported-variable-domain");
  assert.equal(run([[0xb6,0,1,73,16],[0xef]],{EVENT_B01P01:Array(16).fill(0)}).boundary.reason,"invalid-variable-operands");
  assert.throws(()=>createGroundConcurrentState(variableTable,{EVENT_B01P01:Array(16).fill(2)}),/invalid initial variable/);
  const bits=Array(16).fill(0);
  const state=createGroundConcurrentState(variableTable,{EVENT_B01P01:bits});
  bits[0]=1;
  assert.equal(state.snapshot().values.EVENT_B01P01[0],0);
});
