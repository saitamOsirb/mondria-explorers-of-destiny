import test from "node:test";
import assert from "node:assert/strict";
import {simulateGroundConcurrentScripts as simulate} from "./ground-concurrent-script.mjs";
function program(id,category,records,start=256){
  return {id,category,commands:records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0,trailingZero=true],i)=>
    ({op,argByte,argShort,arg1,arg2,trailingZero,offset:start+i*24}))};
}
const map=records=>program("station","map",records);
const actor=records=>program("actor","lives",records,1024);
const ef=[0xef],halt=[0xf0];
test("map waits before lives alert and resumes only after unlock",()=>{
  const r=simulate([actor([[0xe4,0,3],halt]),map([[0xe3,0,3],ef])]);
  assert.equal(r.status,"completed");
  assert.equal(r.phases,2);
  assert.deepEqual(r.trace.map(x=>x.kind),["await-cue","alert-cue","halted","unlock","cue-resume","returned","unlock"]);
  assert.equal(r.trace[4].phase,1);
  assert.equal(r.active,false);
});
test("native DB decrements in issuing phase and zero waits do not suspend",()=>{
  const r=simulate([map([[0xdb,0,0],[0xdb,0,2],ef])]);
  assert.equal(r.status,"completed");
  assert.equal(r.phases,3);
  assert.deepEqual(r.trace.filter(x=>x.kind==="wait").map(x=>x.phase),[0,0]);
  assert.equal(r.trace.find(x=>x.kind==="returned").phase,2);
});
test("E5 handshake branches with shared result and jumps to correct local label",()=>{
  const r=simulate([
    map([[0xe3,0,7],[0xcc,0,1,4],[0xe7,0,2],[0xf4,0,1],ef,[0xf4,0,2],[0x30],ef]),
    actor([[0xe5,4,7],halt])
  ]);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").result,4);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,352);
});
test("nonmatching CC chain falls through and first matching case wins",()=>{
  const make=value=>simulate([
    map([[0xe3,0,7],[0xcc,0,1,4],[0xcc,0,2,4],ef,[0xf4,0,1],ef,[0xf4,0,2],[0x30],ef]),
    actor([[0xe5,value,7],halt])
  ]);
  assert.equal(make(5).trace.find(x=>x.kind==="returned").offset,328);
  assert.equal(make(4).trace.find(x=>x.kind==="returned").offset,376);
});
test("ordinary early signal is discarded while a conditional signal survives until receiver",()=>{
  const scripts=emitter=>[map([[0xdb,0,2],[0xe3,0,7],ef]),actor([emitter,halt])];
  const ordinary=simulate(scripts([0xe4,0,7]));
  assert.equal(ordinary.status,"unresolved-cue-wait");
  assert.deepEqual(ordinary.trace.find(x=>x.kind==="unlock").discarded,[7]);
  const conditional=simulate(scripts([0xe5,9,7]));
  assert.equal(conditional.status,"completed");
  assert.equal(conditional.trace.find(x=>x.kind==="cue-resume").result,9);
});
test("unsupported instruction stops before later emissions and before unlock",()=>{
  const r=simulate([map([[0x39],[0xe4,0,3],ef]),actor([[0xe3,0,3],halt])]);
  assert.equal(r.status,"blocked");
  assert.deepEqual(r.boundary,{actionId:"station",reason:"unsupported-native-instruction",offset:256,opcode:0x39,phase:0});
  assert.equal(r.trace.length,0);
  assert.equal(r.actors[0].nextOffset,256);
  assert.equal(r.actors[1].pc,0);
});
test("invalid branches and loops fail closed under explicit budgets",()=>{
  assert.equal(simulate([map([[0xe7,0,4],ef])]).boundary.reason,"missing-local-label");
  assert.equal(simulate([map([[0xf6],[0xf4,0,1],[0xe7,0,1],ef])],{maxInstructionsPerAction:8}).boundary.reason,"instruction-budget-exhausted");
  assert.equal(simulate([map([[0xdb,0,10],ef])],{maxPhases:2}).status,"phase-budget-exhausted");
  assert.throws(()=>simulate([map([[0xf6],[0xf4,0,1],[0xf4,0,1],ef])]),/duplicate local label/);
});
test("invalid cue operands, unsupported conditional comparisons and out of bounds remain blocked",()=>{
  assert.equal(simulate([map([[0xe3,0,0],ef])]).boundary.reason,"unsupported-native-instruction");
  const r=simulate([map([[0xe3,0,3],[0xcd,0,1,0],ef]),actor([[0xe4,0,3],halt])]);
  assert.equal(r.boundary.reason,"unsupported-cue-branch");
  assert.equal(simulate([map([[0xdb,0,0]])]).boundary.reason,"script-fell-out-of-bounds");
});
test("map, lives, objects and effects run in native category order",()=>{
  const r=simulate([
    program("effect","effects",[[0xe4,0,3],halt]),
    program("object","objects",[[0xe4,0,3],halt]),
    actor([[0xe4,0,3],halt]),map([[0xe3,0,3],ef])
  ]);
  assert.deepEqual(r.trace.filter(x=>x.kind==="alert-cue").map(x=>x.actionId),["actor","object","effect"]);
  assert.equal(r.status,"completed");
});

test("aggregate instruction budget stops before the next action runs",()=>{
  const r=simulate([map([[0xf6],ef]),actor([[0xe4,0,3],halt])],{maxTotalInstructions:2});
  assert.equal(r.status,"blocked");
  assert.equal(r.instructions,2);
  assert.equal(r.boundary.reason,"total-instruction-budget-exhausted");
  assert.equal(r.boundary.actionId,"actor");
  assert.equal(r.actors[1].pc,0);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
});

const routine=(functionId,records,start=4096)=>({functionId,commands:program("fn","map",records,start).commands});
test("E8 call preserves actor cue context and EE restores caller and local labels",()=>{
  const r=simulate([
    map([[0xe8,0,40],[0xe7,0,1],[0x30],[0xf4,0,1],ef]),
    actor([[0xe4,0,3],halt])
  ],{functions:[routine(40,[[0xe3,0,3],[0xee]])]});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,2);
  assert.equal(r.trace.find(x=>x.kind==="return-direct").continuationOffset,280);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,352);
  assert.equal(r.actors[0].functionId,null);
  assert.equal(r.actors[0].savedCaller,null);
});
test("E6 calls a local label and EE returns to the following command",()=>{
  const r=simulate([map([[0xe6,0,1],ef,[0xf4,0,1],[0xdb,0,1],[0xee]])]);
  assert.equal(r.status,"completed");
  assert.equal(r.phases,2);
  assert.equal(r.trace.find(x=>x.kind==="return-direct").continuationOffset,280);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,280);
});
test("E9 tail transfer preserves a previously saved caller",()=>{
  const r=simulate([map([[0xe8,0,40],ef])],{functions:[
    routine(40,[[0xe9,0,41]]),routine(41,[[0xee]],8192)
  ]});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.filter(x=>x.kind==="save-caller").length,1);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,280);
});
test("nested E8 overwrites the native single caller rather than pushing a stack",()=>{
  const r=simulate([map([[0xe8,0,40],[0x30],ef])],{functions:[
    routine(40,[[0xe8,0,41],[0xee]]),routine(41,[[0xee]],8192)
  ]});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.trace.filter(x=>x.kind==="save-caller").map(x=>x.overwritten),[false,true]);
  assert.equal(r.trace.filter(x=>x.kind==="return-direct").length,1);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,4120);
  assert.equal(r.actors[0].functionId,40);
});
test("ED clears saved caller and EE without caller returns from the action",()=>{
  const r=simulate([map([[0xe8,0,40],[0x30],ef])],{functions:[
    routine(40,[[0xed],[0xee]])
  ]});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,4120);
  assert.equal(r.trace.some(x=>x.kind==="return-direct"),false);
});
test("EF terminates action instead of implicitly returning to saved caller",()=>{
  const r=simulate([map([[0xe8,0,40],[0x30],ef])],{functions:[routine(40,[ef])]});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,4096);
  assert.equal(r.actors[0].savedCaller,null);
});
test("unavailable functions, malformed registry and cross-function loops fail closed",()=>{
  assert.equal(simulate([map([[0xe8,0,99],ef])]).boundary.reason,"missing-function-target");
  assert.throws(()=>simulate([map([ef])],{functions:[routine(40,[ef]),routine(40,[ef])]}),/duplicate function id/);
  const r=simulate([map([[0xe9,0,40]])],{maxTotalInstructions:5,functions:[routine(40,[[0xe9,0,40]])]});
  assert.equal(r.boundary.reason,"total-instruction-budget-exhausted");
  assert.equal(r.instructions,5);
});
test("cue dispatch stops at first matching CC without validating later unreachable cases",()=>{
  const r=simulate([map([[0xe3,0,7],[0xcc,0,1,4],[0xcc,0,99,4],[0x30],[0xf4,0,1],ef]),
    actor([[0xe5,4,7],halt])]);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,376);
});

const groundContext={state:2,currentMapId:5,scriptMapId:5,group:11,sector:0};
const ground=(records,context=groundContext)=>({...map(records),groundContext:context});
const station=(records,{mapId=5,group=11,sector=2,start=12288}={})=>({
  mapId,group,sector,commands:program("substation","map",records,start).commands
});
test("1E enters state 5 on same map and EF restores state 2 for next phase",()=>{
  const r=simulate([ground([[0x1e,2,11,5],ef])],{stations:[station([ef])]});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,2);
  assert.equal(r.instructions,3);
  assert.deepEqual(r.trace.filter(x=>x.actionId==="station").map(x=>[x.kind,x.phase]),
    [["enter-substation",0],["restore-secondary",0],["returned",1]]);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").continuationOffset,280);
  assert.deepEqual(r.actors[0].groundContext,groundContext);
  assert.equal(r.actors[0].secondary,null);
  assert.equal(r.coordinator.contexts.length,0);
});
test("state 5 can wait for a concurrent actor before restoring its parent",()=>{
  const r=simulate([ground([[0x1e,2,11,5],ef]),actor([[0xe4,0,3],halt])],
    {stations:[station([[0xe3,0,3],ef])]});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,3);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,1);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").phase,1);
  assert.equal(r.trace.find(x=>x.kind==="returned").phase,2);
});
test("secondary context preserves a caller while substation has a fresh caller slot",()=>{
  const r=simulate([ground([[0xe8,0,40],ef])],{
    functions:[routine(40,[[0x1e,2,11,5],[0xee]]),routine(41,[[0xee]],8192)],
    stations:[station([[0xe8,0,41],[0xee]])]
  });
  assert.equal(r.status,"completed");
  assert.equal(r.phases,2);
  assert.deepEqual(r.trace.filter(x=>x.kind==="save-caller").map(x=>x.overwritten),[false,false]);
  assert.deepEqual(r.trace.filter(x=>x.kind==="return-direct").map(x=>x.continuationOffset),[12312,280]);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").continuationOffset,4120);
  assert.equal(r.actors[0].savedCaller,null);
});
test("native negative group, sector and map defaults use explicit ground context",()=>{
  const r=simulate([ground([[0x1e,254,-2,-1],ef])],{stations:[station([ef],{sector:0})]});
  assert.equal(r.status,"completed");
  const e=r.trace.find(x=>x.kind==="enter-substation");
  assert.deepEqual([e.map,e.group,e.sector],[5,11,0]);
  const unresolved=simulate([ground([[0x1e,255,-1,-1],ef],{...groundContext,group:-1,sector:-1})]);
  assert.equal(unresolved.boundary.reason,"unresolved-substation-operands");
});
test("nested substations and map transitions are rejected before replacing context",()=>{
  const nested=simulate([ground([[0x1e,2,11,5],ef])],{
    stations:[station([[0x1e,2,11,5],ef])]
  });
  assert.equal(nested.boundary.reason,"invalid-substation-context-state");
  assert.equal(nested.actors[0].groundContext.state,5);
  assert.equal(nested.actors[0].secondary.continuationOffset,280);
  const cross=simulate([ground([[0x1e,2,11,6],ef])],{stations:[station([ef],{mapId:6})]});
  assert.equal(cross.boundary.reason,"requires-map-adjustment-or-transition");
  assert.equal(cross.actors[0].secondary,null);
  const adjusted=simulate([ground([[0x1e,2,11,13],ef],{...groundContext,currentMapId:13,scriptMapId:13})],
    {stations:[station([ef],{mapId:13})]});
  assert.equal(adjusted.boundary.reason,"requires-map-adjustment-or-transition");
});
test("HALT in state 5 does not restore or report successful completion",()=>{
  const r=simulate([ground([[0x1e,2,11,5],ef])],{stations:[station([halt])]});
  assert.equal(r.status,"halted-with-secondary-context");
  assert.equal(r.actors[0].groundContext.state,5);
  assert.equal(r.actors[0].secondary.continuationOffset,280);
  assert.equal(r.trace.some(x=>x.kind==="restore-secondary"),false);
});
test("missing station bindings and non-map callers stop without mutation",()=>{
  assert.equal(simulate([ground([[0x1e,2,11,5],ef])]).boundary.reason,"missing-substation-target");
  assert.equal(simulate([map([[0x1e,2,11,5],ef])]).boundary.reason,"requires-map-action-context");
  assert.equal(simulate([actor([[0x1e,2,11,5],halt])]).boundary.reason,"requires-map-action-context");
  assert.throws(()=>simulate([ground([ef])],{stations:[station([ef]),station([ef])]}),/duplicate station binding/);
});

test("only an explicitly reference-marked F2 at program entry is skipped",()=>{
  const p=map([[0xf2],[0xef]]);
  assert.equal(simulate([p]).boundary.opcode,0xf2);
  p.commands[0].referenceDebugMarker=true;
  const r=simulate([p]);
  assert.equal(r.status,"completed");
  assert.equal(r.trace[0].kind,"verified-debug-marker");
  const later=map([[0xf6],[0xf2],[0xef]]);
  later.commands[1].referenceDebugMarker=true;
  assert.equal(simulate([later]).boundary.opcode,0xf2);
});
test("audio projection is opt-in, nonblocking and preserves native fade duration",()=>{
  const p=map([[0x47],[0x48,0,-1],[0x48,0,60],[0xef]]);
  assert.equal(simulate([p]).boundary.opcode,0x47);
  const r=simulate([p],{projectAudio:true});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,1);
  assert.deepEqual(r.audioProjections.map(x=>[x.kind,x.durationNative,x.active]),
    [["stop-bgm",undefined,false],["fade-out-bgm",30,false],["fade-out-bgm",60,false]]);
});
test("audio projection never acknowledges visual waits or invalid operands",()=>{
  const r=simulate([map([[0x47],[0xdf],[0xe4,0,3],[0xef]])],{projectAudio:true});
  assert.equal(r.status,"blocked");
  assert.equal(r.boundary.opcode,0xdf);
  assert.equal(r.audioProjections.length,1);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
  assert.equal(simulate([map([[0x47,1],[0xef]])],{projectAudio:true}).boundary.opcode,0x47);
});

test("blocking visual transition waits on explicit idle samples while other actors execute",()=>{
  const r=simulate([map([[0x23,1,0],[0xef]]),actor([[0xe4,0,3],halt])],
    {presentation:{visualIdleByPhase:[false,false,true]}});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,3);
  assert.equal(r.presentationProjections.length,1);
  assert.equal(r.presentationProjections[0].handler,"sub_80999FC");
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,0);
  assert.equal(r.trace.find(x=>x.kind==="visual-idle-confirmed").phase,2);
  assert.equal(r.trace.find(x=>x.kind==="returned").phase,2);
});
test("missing visual observation never acknowledges or advances past a blocking transition",()=>{
  const r=simulate([map([[0x23,1,0],[0xe4,0,3],[0xef]])],{presentation:{}});
  assert.equal(r.status,"blocked");
  assert.equal(r.boundary.reason,"missing-visual-idle-sample");
  assert.equal(r.boundary.offset,256);
  assert.equal(r.presentationProjections.length,1);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
  const later=simulate([map([[0xdf],[0xef]])],{presentation:{visualIdleByPhase:[false]}});
  assert.equal(later.boundary.offset,256);
  assert.equal(later.boundary.phase,1);
  assert.equal(later.status,"blocked");
});
test("nonblocking transition projects without waiting and DF requires explicit idle state",()=>{
  const r=simulate([map([[0x22,0,30],[0xdf],[0xef]])],
    {presentation:{visualIdleByPhase:[true]}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(p=>[p.kind,p.blocking]),
    [["native-visual-transition",false],["visual-wait",true]]);
  assert.equal(simulate([map([[0x23,1,0],[0xef]])]).boundary.reason,"unsupported-native-instruction");
  assert.equal(simulate([map([[0xdf],[0xef]])],{presentation:{visualIdleByPhase:[false,false]},maxPhases:2}).status,"phase-budget-exhausted");
});
test("54 captures explicit actor direction and preserves nonzero saved event index",()=>{
  const p=actor([[0x54,0,2],[0x54,0,0],halt]);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-actor-direction");
  const r=simulate([p],{presentation:{actorDirections:{actor:5}}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.actors[0].actorContext,{storedDirection:5,savedEventIndex:2,eventIndex:0});
  assert.deepEqual(r.presentationProjections.map(x=>[x.storedDirection,x.savedEventIndex,x.eventIndex]),[[5,2,2],[5,2,0]]);
  assert.throws(()=>simulate([p],{presentation:{actorDirections:{actor:8}}}),/invalid presentation inputs/);
  assert.throws(()=>simulate([p],{presentation:{visualIdleByPhase:[1]}}),/invalid presentation inputs/);
});

test("F1 deletes non-map actions without losing previously emitted global cue flags",()=>{
  for(const category of ["lives","objects","effects"]){
    const p=program("emitter",category,[[0xe4,0,3],[0xf1],[0xe4,0,4]],1024);
    const r=simulate([map([[0xe3,0,3],ef]),p]);
    assert.equal(r.status,"completed");
    assert.equal(r.actors[1].status,"deleted");
    assert.equal(r.trace.find(x=>x.kind==="deleted").phase,0);
    assert.deepEqual(r.trace.filter(x=>x.kind==="alert-cue").map(x=>x.cue),[3]);
    assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,1);
    assert.equal(r.coordinator.contexts.length,0);
  }
  assert.equal(simulate([map([[0xf1]])]).boundary.opcode,0xf1);
});
test("BE requires an explicit primary reference predicate and follows native label only when true",()=>{
  const p=actor([[0xbe,1],[0x30],[0xf4,0,1],halt]);
  const observation={actionId:"actor",offset:1024,phase:0,isStarterReference:true};
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-starter-reference-observation");
  const yes=simulate([p],{presentation:{starterReferenceResults:[observation]}});
  assert.equal(yes.status,"completed");
  assert.equal(yes.trace.find(x=>x.kind==="starter-reference-predicate").taken,true);
  const no=simulate([p],{presentation:{starterReferenceResults:[{...observation,isStarterReference:false}]}});
  assert.equal(no.trace.find(x=>x.kind==="starter-reference-predicate").taken,false);
  assert.equal(no.presentationProjections[0].kind,"clear-textbox");
  assert.throws(()=>simulate([p],{presentation:{starterReferenceResults:[observation,observation]}}),/duplicate starter/);
});

test("9B waits for an explicit native effect completion before emitting a cue",()=>{
  const programs=[map([[0xe3,0,3],ef]),actor([[0x9b,0,256],[0xe4,0,3],halt])];
  const sample={actionId:"actor",offset:1024,phase:0,actorIndex:0,referenceType:1,idlePhase:3};
  const missing=simulate(programs,{presentation:{}});
  assert.equal(missing.boundary.reason,"missing-native-effect-observation");
  assert.equal(missing.trace.some(x=>x.kind==="alert-cue"),false);
  const r=simulate(programs,{presentation:{effectResults:[sample]}});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,5);
  assert.equal(r.trace.find(x=>x.kind==="effect-resume").phase,3);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,3);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,4);
  assert.equal(r.presentationProjections[0].parameterRaw,256);
  assert.equal(r.active,false);
  assert.equal(simulate(programs,{presentation:{effectResults:[{...sample,referenceType:2}]}}).boundary.reason,"effect-reference-category-mismatch");
  assert.throws(()=>simulate(programs,{presentation:{effectResults:[sample,sample]}}),/duplicate effect/);
});
test("9B same-phase completion does not suspend and shared effect contention fails closed",()=>{
  const sample={actionId:"actor",offset:1024,phase:0,actorIndex:0,referenceType:1,idlePhase:0};
  const r=simulate([actor([[0x9b,0,256],halt])],{presentation:{effectResults:[sample]}});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,1);
  const q=simulate([actor([[0x9b,0,256],halt]),program("other","objects",[[0x9b,0,256],halt],2048)],
    {presentation:{effectResults:[{...sample,idlePhase:2}]}});
  assert.equal(q.boundary.reason,"requires-shared-effect-runtime");
  assert.equal(q.boundary.actionId,"other");
});
test("8B projects direction with native wait counter and no real movement",()=>{
  const r=simulate([actor([[0x8b,2,4],halt])],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,3);
  assert.equal(r.actors[0].actorContext.storedDirection,4);
  assert.equal(r.presentationProjections[0].kind,"set-direction-wait");
  assert.equal(r.presentationProjections[0].ticks,2);
  assert.equal(simulate([actor([[0x8b,0,8],halt])],{presentation:{}}).boundary.opcode,0x8b);
});

test("BB follows only an explicit CheckQuest outcome and never invents quest completion",()=>{
  const p=map([[0xbb,1,29],[0x30],[0xf4,0,1],ef]);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-quest-observation");
  const yes=simulate([p],{presentation:{questResults:{29:true}}});
  assert.equal(yes.status,"completed");
  assert.equal(yes.trace.find(x=>x.kind==="quest-predicate").taken,true);
  const no=simulate([p],{presentation:{questResults:{29:false}}});
  assert.equal(no.status,"completed");
  assert.equal(no.presentationProjections[0].kind,"clear-textbox");
  assert.throws(()=>simulate([p],{presentation:{questResults:{29:1}}}),/invalid quest/);
});
test("49 through 4E project sound play stop and fade without playback or waiting",()=>{
  const p=map([[0x49,0,0,465],[0x4c,0,0,465],[0x4a,0,0,465],[0x4d,0,0,465],
    [0x4b,0,-1,465],[0x4e,0,12,465],ef]);
  const r=simulate([p],{projectAudio:true});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,1);
  assert.deepEqual(r.audioProjections.map(x=>x.kind),["play-sound","play-sound","stop-sound","stop-sound","fade-out-sound","fade-out-sound"]);
  assert.deepEqual(r.audioProjections.filter(x=>x.kind==="play-sound").map(x=>x.volumeNative),[256,256]);
  assert.deepEqual(r.audioProjections.filter(x=>x.kind==="fade-out-sound").map(x=>x.durationNative),[30,12]);
  assert.ok(r.audioProjections.every(x=>x.active===false));
  assert.equal(simulate([p]).boundary.opcode,0x49);
});
test("62 and 92 require distinct motion outcomes and delay cues until observed completion",()=>{
  const p=actor([[0x62,0,1280,-8,0],[0x92,4,2,4],[0xe4,0,3],halt]);
  const options={presentation:{motionResults:[
    {actionId:"actor",offset:1024,phase:0,completedPhase:2,outcome:"target-reached"},
    {actionId:"actor",offset:1048,phase:2,completedPhase:5,outcome:"rotation-finished"}
  ]}};
  const r=simulate([map([[0xe3,0,3],ef]),p],options);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,5);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,6);
  assert.deepEqual(r.presentationProjections.map(x=>x.kind),["relative-motion-request","rotation-request"]);
  assert.deepEqual(r.trace.filter(x=>x.kind==="motion-resume").map(x=>x.phase),[2,5]);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-native-motion-observation");
  assert.equal(simulate([p],{presentation:{motionResults:[{...options.presentation.motionResults[0],outcome:"rotation-finished"}]}}).boundary.reason,"motion-observation-kind-mismatch");
});
test("99 projects a source-reference position request for each entity category and not for map",()=>{
  for(const [category,type] of [["lives",1],["objects",2],["effects",3]]){
    const r=simulate([program("entity",category,[[0x99],halt])],{presentation:{}});
    assert.equal(r.status,"completed");
    assert.deepEqual(r.presentationProjections.map(x=>[x.kind,x.referenceType,x.requiresRuntimeResolution,x.active]),[["effect-position-request",type,true,false]]);
  }
  assert.equal(simulate([map([[0x99],ef])],{presentation:{}}).boundary.opcode,0x99);
});

test("56 projects native sprite callback parameters and 97 retains effect parameters",()=>{
  const p=actor([[0x56,0,2,0],[0x56,0,0,93],[0x97,0,2,1,3],halt]);
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>x.kind),["sprite-parameter-request","sprite-parameter-request","effect-parameter-request"]);
  assert.deepEqual(r.presentationProjections.slice(0,2).map(x=>[x.parameterNative,x.secondaryRaw,x.secondaryUsed]),[[448,2,true],[93,0,true]]);
  assert.deepEqual([r.presentationProjections[2].parameterRaw,r.presentationProjections[2].arg1,r.presentationProjections[2].arg2],[2,1,3]);
  assert.equal(simulate([p]).boundary.opcode,0x56);
});
test("97 does not override an ongoing shared effect",()=>{
  const p=actor([[0x9b,0,256],halt]),o=program("object","objects",[[0x97,0,2,1,3],halt],2048);
  const r=simulate([p,o],{presentation:{effectResults:[{actionId:"actor",offset:1024,phase:0,actorIndex:0,referenceType:1,idlePhase:2}]}});
  assert.equal(r.boundary.reason,"requires-shared-effect-runtime");
  assert.equal(r.boundary.actionId,"object");
});
test("3B waits for a matching explicit service outcome before resolving a branch",()=>{
  const p=map([[0x3b,9],[0xcc,0,1,1],[0x30],[0xf4,0,1],ef]);
  const sample={actionId:"station",offset:256,phase:0,completedPhase:3,opcode:0x3b,serviceId:9,result:1};
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-native-service-observation");
  const r=simulate([p],{presentation:{serviceResults:[sample]}});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="service-resume").phase,3);
  assert.equal(r.trace.find(x=>x.kind==="service-resume").result,1);
  assert.equal(r.presentationProjections[0].externalSideEffectsUnmodeled,true);
  assert.equal(simulate([p],{presentation:{serviceResults:[{...sample,serviceId:1,result:0}]}}).boundary.reason,"service-observation-kind-mismatch");
  assert.throws(()=>simulate([p],{presentation:{serviceResults:[sample,sample]}}),/duplicate native service/);
});
test("3C rescue request outcome updates SCENARIO_SELECT and dispatches without mutating caller state",()=>{
  const variableTable={status:"verified-native-regional-variable-table",rows:[{id:3,name:"SCENARIO_SELECT",type:2,arrayLength:2,verification:"exact-native-name-type-length"}]};
  const p=map([[0x3c,34],[0xcc,0,1,3],[0x30],[0xf4,0,1],ef]);
  const initialState={SCENARIO_SELECT:[15,2]};
  const sample={actionId:"station",offset:256,phase:0,completedPhase:2,opcode:0x3c,serviceId:34,found:true,selectedPhase:4,clientPresent:false,targetPresent:false};
  const run=s=>simulate([p],{variableTable,initialState,presentation:{serviceResults:[s]}});
  const r=run(sample);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="service-resume").result,3);
  assert.deepEqual(r.narrativeState.values.SCENARIO_SELECT,[15,4]);
  assert.deepEqual(initialState.SCENARIO_SELECT,[15,2]);
  assert.equal(run({...sample,selectedPhase:1}).boundary.reason,"invalid-rescue-request-phase");
  const q=run({...sample,found:false});
  assert.deepEqual(q.narrativeState.values.SCENARIO_SELECT,[0,0]);
  assert.equal(q.trace.find(x=>x.kind==="service-resume").result,0);
});
test("native special text cannot overlap a pending service and does not execute absent state",()=>{
  const p=map([[0x3c,34],ef]);
  const sample={actionId:"station",offset:256,phase:0,completedPhase:2,opcode:0x3c,serviceId:34,found:false};
  assert.equal(simulate([p],{presentation:{serviceResults:[sample]}}).boundary.reason,"requires-service-narrative-state");
  const r=simulate([map([[0x3b,1],ef]),actor([[0x30],halt])],{presentation:{serviceResults:[{...sample,opcode:0x3b,serviceId:1,result:0}]}});
  assert.equal(r.boundary.reason,"requires-shared-textbox-runtime");
});

test("93 waits for observed target-facing rotation and does not confuse a native kind with a direction",()=>{
  const p=actor([[0x93,4,10,97],[0xe4,0,7],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:4,outcome:"rotation-finished"};
  const r=simulate([map([[0xe3,0,7],ef]),p],{presentation:{motionResults:[sample]}});
  assert.equal(r.status,"completed");
  assert.equal(r.presentationProjections[0].kind,"target-rotation-request");
  assert.equal(r.presentationProjections[0].targetKindRaw,97);
  assert.equal(r.presentationProjections[0].usesTargetHitbox,true);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,4);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,5);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-native-motion-observation");
});
test("DE requires a sprite-idle outcome distinct from rotation and movement",()=>{
  const p=actor([[0xde],[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:3,outcome:"sprite-idle"};
  const r=simulate([map([[0xe3,0,3],ef]),p],{presentation:{motionResults:[sample]}});
  assert.equal(r.status,"completed");
  assert.equal(r.presentationProjections[0].kind,"sprite-idle-wait");
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,3);
  assert.equal(simulate([p],{presentation:{motionResults:[{...sample,outcome:"rotation-finished"}]}}).boundary.reason,"motion-observation-kind-mismatch");
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-native-motion-observation");
  assert.equal(simulate([actor([[0x62,0,1280,8,0],halt])],{presentation:{motionResults:[sample]}}).boundary.reason,"motion-observation-kind-mismatch");
});
test("1B replaces a state-2 map action and discards its saved caller instead of returning to it",()=>{
  const p={...map([[0xe8,0,11],[0x30],ef]),groundContext:{state:2,currentMapId:2,scriptMapId:2,group:0,sector:1},scriptScope:{group:0,sector:1}};
  const functions=[{functionId:11,commands:program("f","map",[[0x1b,0,12],ef],2048).commands},
    {functionId:12,commands:program("f","map",[[0xee]],3072).commands}];
  const r=simulate([p],{functions});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,1);
  assert.equal(r.trace.find(x=>x.kind==="scheduled-function-replacement").discardedCaller,true);
  assert.equal(r.actors[0].functionId,12);
  assert.equal(r.actors[0].savedCaller,null);
  assert.equal(r.actors[0].scriptScope,null);
  assert.equal(r.actors[0].groundContext.group,-1);
  assert.equal(r.trace.find(x=>x.kind==="returned").offset,3072);
});
test("1B requires explicit isolated map context and a registered destination",()=>{
  const p=map([[0x1b,0,102],ef]);
  assert.equal(simulate([p]).boundary.reason,"requires-scheduled-map-action-context");
  const withContext={...p,groundContext:{state:2,currentMapId:13,scriptMapId:13,group:-1,sector:-1}};
  assert.equal(simulate([withContext]).boundary.reason,"missing-scheduled-function-target");
  assert.equal(simulate([withContext,actor([halt])]).boundary.reason,"requires-scheduled-map-action-context");
  const r=simulate([withContext],{functions:[{functionId:102,commands:program("f","map",[[0x1b,0,102]],2048).commands}],maxInstructionsPerAction:4});
  assert.equal(r.boundary.reason,"instruction-budget-exhausted");
});

test("70 projects fixed-point height and requires explicit height completion before a cue",()=>{
  const p=actor([[0x70,0,512,10],[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:5,outcome:"height-reached"};
  const run=motionResults=>simulate([map([[0xe3,0,3],ef]),p],{presentation:{motionResults}});
  assert.equal(run([]).boundary.reason,"missing-native-motion-observation");
  assert.equal(run([{...sample,outcome:"target-reached"}]).boundary.reason,"motion-observation-kind-mismatch");
  const r=run([sample]);
  assert.equal(r.status,"completed");
  assert.equal(r.presentationProjections[0].targetHeightFixed,2560);
  assert.equal(r.presentationProjections[0].speedFixed,512);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,5);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,6);
});
test("E2 waits for the observed sound ID without assuming projected playback completed",()=>{
  const p=actor([[0x4c,0,0,465],[0xe2,0,465],[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1048,phase:0,soundId:465,completedPhase:4};
  const run=soundResults=>simulate([map([[0xe3,0,3],ef]),p],{projectAudio:true,presentation:{soundResults}});
  assert.equal(run([]).boundary.reason,"missing-native-sound-observation");
  assert.equal(run([{...sample,soundId:508}]).boundary.reason,"sound-observation-id-mismatch");
  const r=run([sample]);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="sound-resume").phase,4);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,5);
  assert.throws(()=>run([{...sample,completedPhase:3601}]),/invalid sound observations/);
  assert.throws(()=>run([sample,sample]),/duplicate sound observation/);
});
test("1E resolves the verified base alias to the current adjusted map and restores the original scope",()=>{
  const p={...map([[0x1e,0,39,13],ef]),groundContext:{state:2,currentMapId:13,scriptMapId:20,group:1,sector:2},scriptScope:{group:1,sector:2}};
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    {id:41,name:"BASE_KIND",type:3,arrayLength:1,verification:"exact-native-name-type-length"},
    {id:42,name:"BASE_LEVEL",type:3,arrayLength:1,verification:"exact-native-name-type-length"}
  ]};
  const opts={variableTable,initialState:{BASE_KIND:1,BASE_LEVEL:1},mapCatalog:[
    {mapId:13,placeId:11,headerOffset:4096},{mapId:20,placeId:11,headerOffset:4096}
  ],stations:[{mapId:20,group:39,sector:0,commands:program("sub","map",[ef],2048).commands}]};
  const r=simulate([p],opts);
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="enter-substation").adjustedMap,20);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").continuationOffset,280);
  assert.deepEqual(r.actors[0].scriptScope,{group:1,sector:2});
  assert.equal(simulate([p],{...opts,initialState:{BASE_KIND:0,BASE_LEVEL:0}}).boundary.reason,"requires-map-adjustment-or-transition");
  assert.equal(simulate([p],{...opts,stations:[]}).boundary.reason,"missing-substation-target");
});

test("DD uses the direction-related sprite callback and resumes only after its own observed completion",()=>{
  const p=actor([[0xdd],[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:4,outcome:"direction-sprite-idle"};
  const run=motionResults=>simulate([map([[0xe3,0,3],ef]),p],{presentation:{motionResults}});
  assert.equal(run([]).boundary.reason,"missing-native-motion-observation");
  assert.equal(run([{...sample,outcome:"sprite-idle"}]).boundary.reason,"motion-observation-kind-mismatch");
  const r=run([sample]);
  assert.equal(r.status,"completed");
  assert.equal(r.presentationProjections[0].kind,"direction-sprite-idle-wait");
  assert.equal(r.presentationProjections[0].handler,"func4C_spriteRelatedCheck");
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,4);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,5);
  assert.equal(r.active,false);
});
test("DD and DE require distinct observations even on the same actor and phase",()=>{
  const p=actor([[0xdd],[0xde],halt]);
  const first={actionId:"actor",offset:1024,phase:0,completedPhase:0,outcome:"direction-sprite-idle"};
  const second={actionId:"actor",offset:1048,phase:0,completedPhase:0,outcome:"sprite-idle"};
  const run=motionResults=>simulate([p],{presentation:{motionResults}});
  assert.equal(run([first]).boundary.offset,1048);
  assert.equal(run([first,{...second,outcome:"direction-sprite-idle"}]).boundary.reason,"motion-observation-kind-mismatch");
  assert.equal(run([first,second]).status,"completed");
  assert.equal(simulate([actor([[0xdd,1],halt])],{presentation:{motionResults:[first]}}).boundary.opcode,0xdd);
});

const rescueVariableTable={status:"verified-native-regional-variable-table",rows:[
  {id:20,name:"DUNGEON_ENTER",type:5,arrayLength:1,verification:"exact-native-name-type-length"},
  {id:50,name:"DUNGEON_ENTER_LIST",type:1,arrayLength:96,verification:"exact-native-name-type-length"}
]};
const rescueOptions=(initialState,presentation={})=>({variableTable:rescueVariableTable,initialState,
  presentation:{projectRescueFlow:true,...presentation}});
test("07 resolves cancellation by regional dungeon variable name and does not invent a setup reset",()=>{
  const p=map([[0x07,0,30,-1],[0xcc,0,1,-1],[0x30],[0xf4,0,1],ef]);
  const initial={DUNGEON_ENTER:-1};
  const r=simulate([p],rescueOptions(initial));
  assert.equal(r.status,"completed");
  assert.equal(r.presentationProjections[0].kind,"dungeon-entry-cancelled");
  assert.equal(r.presentationProjections[0].requiresDungeonSetupReset,true);
  assert.equal(r.presentationProjections.some(x=>x.kind==="clear-textbox"),false);
  assert.deepEqual(r.narrativeState.writes.map(x=>[x.variable,x.value]),[["DUNGEON_ENTER",-1]]);
  assert.deepEqual(initial,{DUNGEON_ENTER:-1});
  assert.equal(simulate([p],rescueOptions({})).boundary.reason,"missing-initial-variable");
  assert.equal(simulate([p],rescueOptions(initial,{projectRescueFlow:false})).boundary.opcode,7);
});
test("07 preserves a selected dungeon write and stops before external requirement checks",()=>{
  const r=simulate([map([[0x07,0,30,26],ef])],rescueOptions({DUNGEON_ENTER:-1}));
  assert.equal(r.boundary.reason,"requires-dungeon-requirements-runtime");
  assert.equal(r.boundary.dungeonId,26);
  assert.equal(r.narrativeState.values.DUNGEON_ENTER,26);
  assert.equal(r.presentationProjections[0].kind,"dungeon-requirements-request");
  const s=simulate([map([[0x07,0,30,-1],ef])],rescueOptions({DUNGEON_ENTER:26}));
  assert.equal(s.boundary.reason,"requires-dungeon-requirements-runtime");
  assert.equal(s.narrativeState.writes.length,0);
});
test("1F distinguishes first and repeat visit through the exact bit without executing observed targets",()=>{
  const p=map([[0x1f],ef]),bits=Array(96).fill(0);
  const sample={actionId:"station",offset:256,phase:0,dungeonId:26,eventEligible:true,firstVisitFunction:102,repeatVisitFunction:103};
  const run=(b,observations=[sample])=>simulate([p],rescueOptions({DUNGEON_ENTER:26,DUNGEON_ENTER_LIST:b},{rescueSelectionResults:observations}));
  const first=run(bits);
  assert.equal(first.boundary.reason,"requires-rescue-event-runtime");
  assert.deepEqual([first.boundary.visit,first.boundary.selectedFunction],["first",102]);
  const repeatBits=[...bits];repeatBits[26]=1;
  const repeat=run(repeatBits);
  assert.deepEqual([repeat.boundary.visit,repeat.boundary.selectedFunction],["repeat",103]);
  assert.equal(repeat.trace.some(x=>x.kind==="scheduled-function-replacement"),false);
  assert.equal(run(bits,[{...sample,eventEligible:false}]).boundary.reason,"requires-dungeon-rescue-runtime");
  assert.equal(run(bits,[{...sample,firstVisitFunction:-1}]).boundary.reason,"requires-dungeon-rescue-runtime");
  assert.equal(run(bits,[]).boundary.reason,"missing-native-rescue-selection-observation");
  assert.equal(run(bits,[{...sample,dungeonId:25}]).boundary.reason,"rescue-selection-dungeon-mismatch");
  assert.equal(bits[26],0);
});
test("1F rejects absent dungeon, missing visit state and duplicate observations",()=>{
  const p=map([[0x1f],ef]);
  assert.equal(simulate([p],rescueOptions({DUNGEON_ENTER:-1})).boundary.reason,"invalid-rescue-dungeon-id");
  assert.equal(simulate([p],rescueOptions({DUNGEON_ENTER:26})).boundary.variable,"DUNGEON_ENTER_LIST");
  const sample={actionId:"station",offset:256,phase:0,dungeonId:26,eventEligible:true,firstVisitFunction:-1,repeatVisitFunction:-1};
  assert.throws(()=>simulate([p],rescueOptions({DUNGEON_ENTER:26},{rescueSelectionResults:[sample,sample]})),/duplicate rescue selection observation/);
});

test("91 projects an absolute direction, rather than a relative rotation or target kind",()=>{
  const p=actor([[0x91,4,1,0],[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:4,outcome:"rotation-finished"};
  const r=simulate([map([[0xe3,0,3],ef]),p],{presentation:{motionResults:[sample]}});
  assert.equal(r.status,"completed");
  const q=r.presentationProjections[0];
  assert.deepEqual([q.kind,q.targetDirectionRaw,q.stepRaw,q.waitRaw],["absolute-rotation-request",0,1,4]);
  assert.equal(q.rotationRaw,undefined);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,4);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,5);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"missing-native-motion-observation");
  assert.equal(simulate([actor([[0x91,4,1,8],halt])],{presentation:{motionResults:[sample]}}).boundary.opcode,0x91);
});
test("2F preserves signed portrait position deltas and checks native slot range",()=>{
  const p=map([[0x2f,0,5,-1,0],[0x2f,0,9,8,-4],ef]);
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>[x.kind,x.slot,x.deltaXRaw,x.deltaYRaw]),[
    ["portrait-position-delta",5,-1,0],["portrait-position-delta",9,8,-4]]);
  assert.ok(r.presentationProjections.every(x=>x.active===false&&x.requiresRuntimeResolution===true));
  assert.equal(simulate([map([[0x2f,0,10,0,0],ef])],{presentation:{}}).boundary.opcode,0x2f);
  assert.equal(simulate([p]).boundary.opcode,0x2f);
});

test("post-rescue walk and link-facing commands require motion completion before emitting cues",()=>{
 for(const [command,kind,outcome] of [
  [[0x6a,0,128,0,8],"relative-walk-request","target-reached"],
  [[0x6b,0,256,14],"ground-link-walk-request","target-reached"],
  [[0x95,8,10,15],"ground-link-rotation-request","rotation-finished"]
 ]){
  const p=actor([command,[0xe4,0,3],halt]);
  const sample={actionId:"actor",offset:1024,phase:0,completedPhase:4,outcome};
  const run=motionResults=>simulate([map([[0xe3,0,3],ef]),p],{presentation:{motionResults}});
  assert.equal(run([]).boundary.reason,"missing-native-motion-observation");
  const bad=outcome==="rotation-finished"?"target-reached":"rotation-finished";
  assert.equal(run([{...sample,outcome:bad}]).boundary.reason,"motion-observation-kind-mismatch");
  const result=run([sample]);
  assert.equal(result.status,"completed");
  assert.equal(result.presentationProjections[0].kind,kind);
  assert.equal(result.trace.find(x=>x.kind==="alert-cue").phase,4);
  assert.equal(result.trace.find(x=>x.kind==="cue-resume").phase,5);
  if(command[0]!==0x6a)assert.equal(result.presentationProjections[0].groundLinkIdRaw,command[3]);
 }
});
