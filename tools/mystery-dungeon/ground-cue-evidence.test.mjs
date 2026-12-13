import test from "node:test";
import assert from "node:assert/strict";
import {buildGroundCueEvidence,summarizeGroundCueEvidence} from "./ground-cue-evidence.mjs";
function fixture(){
  const rom=Buffer.alloc(1024);
  function script(at,cue){rom[at]=0xe4;rom.writeInt16LE(cue,at+2);rom[at+24]=0xf0;}
  script(300,3);script(400,3);script(500,4);
  const sector=(group,lives=[],objects=[],effects=[])=>({group,sector:0,lives,objects,effects,events:[],stations:[]});
  const actor=(offset,scriptOffset,kind)=>({offset,kind,scriptOffsets:[scriptOffset]});
  const header={headerOffset:900,groups:[
    {group:0,sectors:[sector(0)]},
    {group:10,sectors:[sector(10,[actor(348,300,1)],[],[actor(548,500,2)])]},
    {group:11,sectors:[sector(11,[actor(448,400,3)])]}
  ]};
  const plan={scriptOffset:100,context:{map:13,group:10,sector:0},steps:[
    {kind:"select-map",mapIdRaw:13,offset:100},
    {kind:"select-entities",groupRaw:-1,sectorRaw:-1,offset:124},
    {kind:"await-cue",cueId:3,offset:148}
  ]};
  return {rom,header,plan};
}
test("same-scene cue candidates exclude unrelated sector and different cue",()=>{
  const {rom,header,plan}=fixture();
  const q=buildGroundCueEvidence(rom,header,plan);
  const w=q.waits[0];
  assert.equal(w.status,"same-scene-emitter-candidates");
  assert.equal(w.emitters.length,1);
  assert.equal(w.emitters[0].commandOffset,300);
  assert.equal(w.emitters[0].role,"initialization");
  assert.equal(w.emitters[0].group,10);
  assert.equal(w.emitters[0].active,false);
  assert.equal(w.sources.length,2);
  assert.ok(w.scopes.some(s=>s.group===0&&s.selectionKind==="map-default"));
});
test("unknown commands and changed map do not create inferred cue links",()=>{
  const {rom,header,plan}=fixture();
  const unknown={...plan,steps:[...plan.steps.slice(0,2),{kind:"unmodeled-command",unsupported:true},plan.steps[2]]};
  assert.equal(buildGroundCueEvidence(rom,header,unknown).waits[0].status,"requires-runtime-or-control-context");
  const changed={...plan,steps:[{...plan.steps[0],mapIdRaw:221},...plan.steps.slice(1)]};
  assert.equal(buildGroundCueEvidence(rom,header,changed).waits[0].emitters.length,0);
});
test("malformed actor span remains unavailable rather than a cue occurrence",()=>{
  const {rom,header,plan}=fixture();
  rom[324]=0;
  const w=buildGroundCueEvidence(rom,header,plan).waits[0];
  assert.equal(w.status,"no-emitter-in-decoded-subset");
  assert.equal(w.emitters.length,0);
  assert.ok(w.sources.some(s=>s.spanStatus!=="structural-span-candidate"));
});
test("cue branch prevents assuming a later wait is reached",()=>{
  const {rom,header,plan}=fixture();
  plan.steps[2].mayResolveBranch=true;
  plan.steps.push({kind:"await-cue",cueId:4,offset:172});
  const q=buildGroundCueEvidence(rom,header,plan);
  assert.equal(q.waits[0].emitters.length,1);
  assert.equal(q.waits[1].status,"requires-runtime-or-control-context");
});
test("cue audit counts unique scenes and preserves route multiplicity",()=>{
  const {rom,header,plan}=fixture();
  const q=buildGroundCueEvidence(rom,header,plan);
  const s=summarizeGroundCueEvidence([{routeCount:18,station:{cinematicPlan:plan,cueEvidence:q}},
    {routeCount:2,station:{cinematicPlan:plan,cueEvidence:q}}]);
  assert.equal(s.summary.uniqueWaits,1);
  assert.equal(s.summary.waitsWithCandidates,1);
  assert.equal(s.summary.directEmitterOccurrences,1);
  assert.equal(s.summary.routesWithCandidates,20);
  assert.equal(s.active,false);
});
