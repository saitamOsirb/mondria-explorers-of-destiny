import test from "node:test";
import assert from "node:assert/strict";
import {inspectSubstationTarget,buildGroundSubstationEvidence} from "./ground-substation-evidence.mjs";
function fixture(){
  const rom=Buffer.alloc(1024);
  rom[200]=0xef;
  const ref={refOffset:224,scriptOffset:200,type:7};
  const map={headerOffset:100,groups:[{group:0,sectors:[{sector:0,stations:[ref,{...ref,scriptOffset:300}]}]}]};
  const table={profile:"B24P-split-town-and-base",commandStride:24,offset:400,
    bindings:[{nativeMapId:2,headerOffset:100}]};
  const terminal={kind:"substation-execution-boundary",commandOffset:500,continuationOffset:524,
    arg1:2,argShort:0,argByte:0,arg2:0};
  return {rom,maps:[map],table,terminal};
}
test("native substation selects first station and verifies bounded script",()=>{
  const {rom,maps,table,terminal}=fixture();
  const r=inspectSubstationTarget(rom,maps,table,terminal);
  assert.equal(r.status,"verified-station-reference");
  assert.equal(r.station.scriptOffset,200);
  assert.equal(r.station.commandCount,1);
  assert.equal(r.station.terminalOpcode,0xef);
  assert.equal(r.active,false);
});
test("native substation requires runtime context for default operands",()=>{
  const {rom,maps,table,terminal}=fixture();
  for(const patch of [{arg1:-1},{argShort:-1},{argByte:255}]){
    assert.equal(inspectSubstationTarget(rom,maps,table,{...terminal,...patch}).status,"requires-runtime-ground-context");
  }
});
test("unverified table slots and missing sectors are never promoted",()=>{
  const {rom,maps,table,terminal}=fixture();
  assert.equal(inspectSubstationTarget(rom,maps,table,{...terminal,arg1:100}).status,"invalid-candidate-map-pointer");
  assert.equal(inspectSubstationTarget(rom,maps,table,{...terminal,argByte:1}).status,"missing-station-in-verified-header");
  assert.equal(inspectSubstationTarget(rom,maps,{...table,profile:"unknown"},terminal).status,"unverified-regional-map-table");
});
test("substation evidence deduplicates sites without losing route multiplicity",()=>{
  const {rom,maps,table,terminal}=fixture();
  const route={segments:[{functionId:285}],terminal};
  const r=buildGroundSubstationEvidence(rom,maps,table,{compositions:[{routes:[route,route]}]});
  assert.equal(r.summary.sites,1);
  assert.equal(r.summary.routes,2);
  assert.equal(r.summary.verifiedRoutes,2);
  assert.equal(r.summary.boundedRoutes,2);
  assert.equal(r.summary.unresolvedRoutes,0);
});
