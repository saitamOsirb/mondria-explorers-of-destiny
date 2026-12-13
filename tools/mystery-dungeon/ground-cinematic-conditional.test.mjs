import test from "node:test";
import assert from "node:assert/strict";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {describeGroundCinematic} from "./ground-cinematic-plan.mjs";
import {describeConditionalGroundCinematic,summarizeConditionalGroundCinematics} from "./ground-cinematic-conditional.mjs";
function fixture(){
  // Observed function 354, no ROM text or other assets.
  const records=[[0x3c,34],[0xcc,0,0,1],[0xcc,0,1,2],[0xcc,0,2,3],
    [0x48,0,60],[0xdb,0,60],[0xef],
    [0xf4,0,0],[0xdb,0,60],[0x08,0,0,5],[0x0c,0,-1],[0x0c,3,-1],[0xe7,0,3],
    [0xf4,0,1],[0xdb,0,60],[0x08,0,0,5],[0x0c,0,-1],[0x0c,4,-1],[0xe7,0,3],
    [0xf4,0,2],[0xdb,0,60],[0x08,0,0,5],[0x0c,0,-1],[0x0c,5,-1],[0xe7,0,3],
    [0xf4,0,3],[0xb3,4,30,0],[0x0c,1,-1],[0xe7,0,5],
    [0xf4,0,4],[0x0c,2,-1],[0xe7,0,5],[0xf4,0,5],
    [0x44,0,0,7],[0x22,1,30],[0xe3,0,3],[0x23,1,30],[0xef]];
  const rom=Buffer.alloc(4096),start=256,end=start+records.length*24;
  const context={map:5,group:11,sector:0,stride:24};
  for(const [i,[op,b=0,h=0,a=0,d=0]] of records.entries()){
    const at=start+i*24;
    rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);
    rom.writeInt32LE(a,at+4);rom.writeInt32LE(d,at+8);
  }
  const header={headerOffset:4000,groups:[{group:0,sectors:[{sector:0}]},
    {group:11,sectors:Array.from({length:6},(_,sector)=>({sector}))}]};
  function read(){
    const decoded=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24);
    const plan=describeGroundCinematic(rom,decoded,context);
    return {plan,conditional:describeConditionalGroundCinematic(rom,header,plan,decoded.commands)};
  }
  return {rom,start,read};
}
test("observed conditional scene enumerates seven alternatives without linearizing branches",()=>{
  const {read}=fixture();
  const {plan,conditional:p}=read();
  assert.equal(plan.status,"partial-descriptor");
  assert.equal(p.status,"conditional-descriptor-complete");
  assert.deepEqual(p.paths.map(x=>x.serviceResult),[0,1,1,2,2,3,3]);
  assert.deepEqual(p.paths.map(x=>x.selectedSectors.map(s=>s.sector)),
    [[],[0,3,2],[0,3,1],[0,4,2],[0,4,1],[0,5,2],[0,5,1]]);
  assert.deepEqual(p.paths[0].steps.map(x=>x.kind),["fade-out-bgm","wait-native-ticks","return"]);
  assert.equal(p.paths[1].conditions[1].taken,true);
  assert.equal(p.paths[2].conditions[1].taken,false);
  assert.equal(p.active,false);
});
test("cue scope is branch specific and no cue is invented for result zero",()=>{
  const {read}=fixture();
  const p=read().conditional;
  assert.equal(p.paths[0].cueEvidence.waits.length,0);
  for(const path of p.paths.slice(1)){
    const wait=path.cueEvidence.waits[0];
    assert.equal(wait.cueId,3);
    assert.equal(wait.emitters.length,0);
    const sectors=[...new Set(wait.scopes.filter(s=>s.group===11).map(s=>s.sector))];
    assert.deepEqual(sectors,path.selectedSectors.map(s=>s.sector));
  }
});
test("invalid label and duplicate label reject conditional descriptor",()=>{
  const {rom,start,read}=fixture();
  rom.writeInt16LE(99,start+24+2);
  assert.equal(read().conditional,null);
  rom.writeInt16LE(0,start+24+2);
  rom.writeInt16LE(0,start+13*24+2);
  assert.equal(read().conditional,null);
});
test("unverified service, variable or loop does not produce partial success",()=>{
  const {rom,start,read}=fixture();
  rom[start+1]=35;assert.equal(read().conditional,null);rom[start+1]=34;
  rom.writeInt16LE(31,start+26*24+2);assert.equal(read().conditional,null);
  rom.writeInt16LE(30,start+26*24+2);
  rom.writeInt16LE(0,start+12*24+2);assert.equal(read().conditional,null);
});
test("conditional audit counts original routes separately from service alternatives",()=>{
  const {read}=fixture();const p=read().conditional;
  const q=summarizeConditionalGroundCinematics([
    {routeCount:2,station:{conditionalCinematicPlan:p}},
    {routeCount:3,station:{conditionalCinematicPlan:p}}]);
  assert.deepEqual(q.summary,{plans:1,coveredRoutes:5,alternatives:7,
    alternativesWithCue:6,alternativesWithCandidates:0});
  assert.equal(q.active,false);
});
