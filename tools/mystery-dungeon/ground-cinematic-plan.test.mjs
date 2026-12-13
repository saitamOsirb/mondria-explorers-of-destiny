import test from "node:test";
import assert from "node:assert/strict";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {describeGroundCinematic,summarizeGroundCinematicPlans} from "./ground-cinematic-plan.mjs";

const context={map:13,group:10,sector:0,stride:24};
function scene(records){
  const rom=Buffer.alloc(2048);
  const start=256,end=start+records.length*24;
  for(const [i,[op,b=0,h=0,a=0,d=0]] of records.entries()){
    const p=start+i*24;
    rom[p]=op;rom[p+1]=b;rom.writeInt16LE(h,p+2);
    rom.writeInt32LE(a,p+4);rom.writeInt32LE(d,p+8);
    if(op===0x39){
      rom.writeUInt32LE(0x08000000+1024,p+12);
      [3,6,9,12].forEach((v,j)=>rom.writeUInt16LE(v,p+16+j*2));
      for(let j=0;j<5;j++)rom.write("AB\0",1024+j*3,"ascii");
    }
  }
  return {rom,decoded:readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24)};
}
test("linear scene preserves native order, waits, cue and secondary return dependency",()=>{
  const {rom,decoded}=scene([[0x47],[0x08,0,0,13],[0x39,0,30],[0x30],
    [0xdb,0,60],[0x0c,255,-1],[0x44,0,0,1],[0xe3,0,3],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"linear-descriptor-complete");
  assert.deepEqual(p.steps.map(s=>s.kind),["stop-bgm","select-map","background-message","clear-textbox",
    "wait-native-ticks","select-entities","switch-bgm","await-cue","return"]);
  assert.equal(p.explicitWaitTicks,60);
  assert.deepEqual(p.cueIds,[3]);
  assert.equal(p.steps[2].message.languages.length,5);
  assert.equal(p.steps[2].message.languages[4].language,"es");
  assert.equal(p.steps[5].groupSource,"station-context");
  assert.equal(p.steps[5].sectorSource,"station-context");
  assert.equal(p.steps[6].requiresStoryMusicPolicy,true);
  assert.equal(p.steps[8].requiresRestoreCheck,true);
  assert.equal(p.active,false);
  assert.ok(p.steps.every(s=>s.active===false));
});
test("visual operations retain native handler and flash RGB without inventing timing",()=>{
  const {rom,decoded}=scene([[0x22,1,30],[0x28,1,2,60,0xff00ff],[0x25,0,0],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"linear-descriptor-complete");
  assert.equal(p.steps[0].nativeHandler,"sub_80999E8");
  assert.equal(p.steps[0].awaitCompletion,true);
  assert.deepEqual(p.steps[1].rgb,[255,0,255]);
  assert.equal(p.steps[1].durationRaw,60);
  assert.equal(p.steps[2].awaitCompletion,false);
  assert.equal(p.explicitWaitTicks,0);
});
test("cue branches and unknown commands remain partial",()=>{
  const {rom,decoded}=scene([[0xe3,0,3],[0xcc,0,1,0],[0xf4,0,1],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"partial-descriptor");
  assert.equal(p.steps[0].mayResolveBranch,true);
  assert.deepEqual(p.unsupportedOpcodes,[0xcc,0xf4]);
});
test("invalid localized text and interior return cannot produce complete scene",()=>{
  const {rom,decoded}=scene([[0x39,0,30],[0xef],[0xef]]);
  rom[1024]=0;
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"partial-descriptor");
  assert.equal(p.steps[0].kind,"unresolved-message");
  assert.equal(p.messageCount,0);
  assert.equal(describeGroundCinematic(rom,{status:"unknown-script-bound",commands:[]},context),null);
});
test("cinematic summary deduplicates script contexts while preserving route counts",()=>{
  const {rom,decoded}=scene([[0xdb,0,1],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  const q=describeGroundCinematic(rom,decoded,{...context,group:11});
  const s=summarizeGroundCinematicPlans([{routeCount:18,station:{cinematicPlan:p}},
    {routeCount:2,station:{cinematicPlan:p}},{routeCount:2,station:{cinematicPlan:q}}]);
  assert.equal(s.summary.uniquePlans,2);
  assert.equal(s.summary.completePlans,2);
  assert.equal(s.summary.completeRoutes,22);
  assert.equal(s.summary.completeCommands,4);
  assert.equal(s.active,false);
});

test("native event selection and audio fade retain default operands and timing",()=>{
  const {rom,decoded}=scene([[0x10,255,-1],[0x48,0,-1],[0x48,0,60],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"linear-descriptor-complete");
  assert.equal(p.steps[0].kind,"select-events");
  assert.equal(p.steps[0].groupSource,"station-context");
  assert.equal(p.steps[0].sectorSource,"station-context");
  assert.equal(p.steps[1].durationNative,30);
  assert.equal(p.steps[2].durationNative,60);
  assert.equal(p.steps[2].awaitCompletion,false);
});
test("native variable instructions describe ordered effects without applying state",()=>{
  const {rom,decoded}=scene([[0xa6,0,26,7],[0xa6,11,26,9],[0xab,0,0,-1],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"linear-descriptor-complete");
  assert.equal(p.steps[0].kind,"update-variable-immediate");
  assert.equal(p.steps[0].variableIdRaw,26);
  assert.equal(p.steps[0].requiresVariableLayout,true);
  assert.equal(p.steps[1].requiresRandomSource,true);
  assert.deepEqual(p.steps[2].writes,[{variable:"DUNGEON_ENTER",valueRaw:-1},{variable:"DUNGEON_RESULT",valueRaw:0}]);
  assert.ok(p.steps.every(s=>s.active===false));
});
test("invalid calculation operation is not silently accepted",()=>{
  const {rom,decoded}=scene([[0xa6,12,26,7],[0xef]]);
  const p=describeGroundCinematic(rom,decoded,context);
  assert.equal(p.status,"partial-descriptor");
  assert.deepEqual(p.unsupportedOpcodes,[0xa6]);
});
