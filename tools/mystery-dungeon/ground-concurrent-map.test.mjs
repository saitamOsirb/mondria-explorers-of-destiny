import test from "node:test";
import assert from "node:assert/strict";
import {buildGroundConcurrentMapCatalog} from "./ground-concurrent-map.mjs";
import {simulateGroundConcurrentScripts as simulate} from "./ground-concurrent-script.mjs";
const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
const variableTable={status:"verified-native-regional-variable-table",rows:[
  row(14,"GROUND_ENTER",5),row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),
  row(41,"BASE_KIND",3),row(42,"BASE_LEVEL",3),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
]};
const mapCatalog=[2,3,4,10,13,20].map(mapId=>({mapId,placeId:mapId+20,headerOffset:4096+mapId*4}));
function program(records,id="station",category="map"){
  return {id,category,commands:records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0],i)=>({
    offset:256+i*24,op,argByte,argShort,arg1,arg2,trailingZero:true
  }))};
}
const run=(records,options={})=>simulate([program(records)],{variableTable,mapCatalog,...options});
test("08 projects raw map state and reset operations without claiming actual entity creation",()=>{
  const r=run([[0x08,0,0,2],[0xef]]);
  assert.equal(r.status,"completed");
  assert.deepEqual(r.narrativeState.values,{GROUND_MAP:2,GROUND_PLACE:22,MAP_LOCAL:0,MAP_LOCAL_DOOR:Array(8).fill(0)});
  assert.equal(r.presentationProjections[0].kind,"map-selection");
  assert.equal(r.presentationProjections[0].requiresEntityReset,true);
  assert.deepEqual(r.presentationProjections[0].initialSelection,{group:0,sector:0,categories:["lives","objects"]});
  assert.equal(r.active,false);
});
test("base aliases require explicit kind and level and preserve the raw map place",()=>{
  const p=[[0x08,0,0,13],[0xef]];
  assert.equal(run(p).boundary.variable,"BASE_KIND");
  assert.equal(run(p,{initialState:{BASE_KIND:1}}).boundary.variable,"BASE_LEVEL");
  const r=run(p,{initialState:{BASE_KIND:1,BASE_LEVEL:1}});
  assert.equal(r.status,"completed");
  assert.equal(r.actors[0].projectedMap.adjustedMapId,20);
  assert.equal(r.narrativeState.values.GROUND_MAP,13);
  assert.equal(r.narrativeState.values.GROUND_PLACE,33);
  assert.equal(run(p,{initialState:{BASE_KIND:16,BASE_LEVEL:0}}).boundary.reason,"invalid-base-adjustment");
});
test("pond selection requires explicit postgame state",()=>{
  const p=[[0x08,0,0,3],[0xef]];
  assert.equal(run(p).boundary.reason,"missing-postgame-quest-state");
  assert.equal(run(p,{postgame:true}).actors[0].projectedMap.adjustedMapId,4);
  assert.equal(run(p,{postgame:false}).actors[0].projectedMap.adjustedMapId,3);
});
test("EC resolves a map entry request but never executes subsequent instructions or mutates map state",()=>{
  const r=run([[0xec,0,14],[0xef]],{initialState:{GROUND_ENTER:2}});
  assert.equal(r.status,"blocked");
  assert.equal(r.boundary.reason,"requires-map-entry-runtime");
  assert.equal(r.boundary.adjustedMapId,2);
  assert.equal(r.presentationProjections[0].kind,"map-entry-request");
  assert.equal(r.presentationProjections[0].requiresEntityCancellation,true);
  assert.equal(r.narrativeState.writes.length,0);
  assert.equal(r.actors[0].pc,0);
});
test("unknown map or unmodeled concurrent entity resets fail before state mutation",()=>{
  assert.equal(run([[0x08,0,0,221],[0xef]]).boundary.reason,"unverified-map-binding");
  const r=simulate([program([[0x08,0,0,2],[0xef]]),program([[0xf0]],"actor","lives")],
    {variableTable,mapCatalog});
  assert.equal(r.boundary.reason,"requires-map-selection-runtime");
  assert.equal(r.narrativeState.writes.length,0);
});
test("map catalog requires matching native pointer and conversion records",()=>{
  const rom=Buffer.alloc(8192);rom.write("B24P",0xac);
  const table={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,offset:512,
    bindings:[{nativeMapId:2,headerOffset:4096}]};
  const conversion={status:"verified-conversion-pattern",offset:1024,
    rows:[{nativeMapId:2,type:1,placeId:22,fileId:2,parameter:0,textPointer:0}]};
  rom.writeUInt32LE(0x08001000,520);
  rom.writeInt16LE(1,1048);rom.writeInt16LE(22,1050);rom.writeInt16LE(2,1052);
  assert.deepEqual(buildGroundConcurrentMapCatalog(rom,table,conversion),[{mapId:2,headerOffset:4096,placeId:22}]);
  rom.writeInt16LE(23,1050);
  assert.deepEqual(buildGroundConcurrentMapCatalog(rom,table,conversion),[]);
  rom.writeInt16LE(22,1050);rom.writeUInt32LE(0,520);
  assert.deepEqual(buildGroundConcurrentMapCatalog(rom,table,conversion),[]);
});
