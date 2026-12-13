import test from "node:test";
import assert from "node:assert/strict";
import {buildGroundInitializationBindings} from "./ground-concurrent-binding.mjs";
import {simulateGroundConcurrentScripts as simulate} from "./ground-concurrent-script.mjs";

const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
const variableTable={status:"verified-native-regional-variable-table",rows:[
  row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
]};
const mapCatalog=[{mapId:2,placeId:4,headerOffset:4096}];
function fixture(){
  const rom=Buffer.alloc(8192);rom.write("B24P",0xac);
  const actorOffset=4500,scriptOffset=5000,stationOffset=256;
  const write=(at,records)=>records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0],i)=>{
    const offset=at+i*24;
    rom[offset]=op;rom[offset+1]=argByte;rom.writeInt16LE(argShort,offset+2);
    rom.writeInt32LE(arg1,offset+4);rom.writeInt32LE(arg2,offset+8);
    return {offset,op,argByte,argShort,arg1,arg2,trailingZero:true};
  });
  const program={id:"station:256",category:"map",scriptScope:{group:0,sector:1},
    commands:write(stationOffset,[[0x08,0,0,2],[0xdb,0,2],[0x0c,1,0],[0xe3,0,3],[0xef]])};
  write(scriptOffset,[[0xe4,0,3],[0xf0]]);
  rom.writeUInt32LE(0x08000000+scriptOffset,actorOffset+8);
  const entity={offset:actorOffset,kind:7,directionRaw:2,position:null,scriptOffsets:[scriptOffset,null,null,null]};
  const empty={lives:[],objects:[],effects:[],events:[]};
  const sceneCatalog=[{headerOffset:4096,sectors:[
    {group:0,sector:0,entities:empty,stations:[]},
    {group:0,sector:1,entities:{...empty,lives:[entity]},stations:[{refOffset:6000,scriptOffset:stationOffset}]}
  ]}];
  const source={category:"lives",slot:0,spanStatus:"structural-span-candidate",selectionOffset:304,
    selectionKind:"explicit-entities",group:0,sector:1,actorOffset,scriptOffset,boundaryOffset:5048,commandCount:2};
  const entry={status:"verified-station-reference",headerOffset:4096,mapIdRaw:2,groupRaw:0,sectorSigned:1,
    station:{scriptStatus:"bounded",scriptOffset:stationOffset,refOffset:6000,commandCount:5,boundaryOffset:376,
      cinematicPlan:{status:"linear-descriptor-complete",steps:[{offset:304,kind:"select-entities"}]},
      cueEvidence:{waits:[{sources:[source]}]}}};
  return {rom,program,sceneCatalog,entry,source,entity};
}
const options=(f,b)=>({variableTable,mapCatalog,sceneCatalog:f.sceneCatalog,initializationReplay:b});
test("initialization bindings require the verified station, sector, slot zero and matching native pointer",()=>{
  const f=fixture();
  const bindings=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog);
  assert.equal(bindings.length,1);
  assert.equal(bindings[0].selectionOffset,304);
  assert.equal(bindings[0].program.commands[0].op,0xe4);
  assert.equal(bindings[0].active,false);
  f.source.slot=1;
  assert.deepEqual(buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog),[]);
  f.source.slot=0;f.rom.writeUInt32LE(0,4508);
  assert.deepEqual(buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog),[]);
});
test("a selected initialization script runs in the selection phase after map and delivers a real interpreted E4",()=>{
  const f=fixture(),b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const r=simulate([f.program],options(f,b));
  assert.equal(r.status,"completed");
  assert.equal(r.initializationReplay.admission.phase,2);
  assert.equal(r.initializationReplay.completeScene,false);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,2);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,3);
  assert.deepEqual(r.trace.flatMap(x=>x.delivered??[]).map(x=>[x.actionId,x.cue]),[["station:256",3]]);
  assert.equal(r.active,false);
});
test("without selection there is no actor execution or cue delivery",()=>{
  const f=fixture(),b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  f.program.commands=f.program.commands.slice(0,1).concat({...f.program.commands.at(-1),offset:280});
  const r=simulate([f.program],options(f,b));
  assert.equal(r.status,"completed");
  assert.equal(r.initializationReplay.admission,null);
  assert.equal(r.actors.length,1);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
});
test("selection mismatch stops before admission and repeated selection requires replacement runtime",()=>{
  const f=fixture(),b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  assert.equal(simulate([f.program],options(f,{...b,actorOffset:4504})).boundary.reason,"initialization-replay-selection-mismatch");
  f.program.commands[3]={...f.program.commands[2],offset:328};
  const r=simulate([f.program],options(f,b));
  assert.equal(r.boundary.reason,"requires-actor-replacement-runtime");
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
});
test("map-default replay admits only the actual initial lives or objects record",()=>{
  const f=fixture();
  f.sceneCatalog[0].sectors[0].entities={lives:[f.entity],objects:[],effects:[],events:[]};
  Object.assign(f.source,{selectionOffset:256,selectionKind:"map-default",sector:0});
  f.entry.station.cinematicPlan.steps=[{offset:256,kind:"select-map"}];
  f.program.commands=f.program.commands.slice(0,1).concat(
    {...f.program.commands[3],offset:280},{...f.program.commands[4],offset:304});
  const b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const r=simulate([f.program],options(f,b));
  assert.equal(r.status,"completed");
  assert.equal(r.initializationReplay.admission.phase,0);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,1);
  assert.equal(r.initializationReplay.completeScene,false);
});

test("raw selection operands must agree with the selected sector and original map",()=>{
  const f=fixture();
  f.rom[305]=2;
  assert.deepEqual(buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog),[]);
  f.rom[305]=1;
  assert.equal(buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog).length,1);
  f.entry.station.boundaryOffset=352;
  assert.deepEqual(buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog),[]);
});

test("fresh lives placement supplies direction only at initialization entry under explicit opt-in",()=>{
  const f=fixture();
  f.rom.fill(0,5000,5072);
  f.rom[5000]=0x54;f.rom.writeInt16LE(6,5002);
  f.rom[5024]=0xe4;f.rom.writeInt16LE(3,5026);
  f.rom[5048]=0xf0;
  Object.assign(f.source,{boundaryOffset:5072,commandCount:3});
  const b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  assert.equal(simulate([f.program],{...options(f,b),presentation:{}}).boundary.reason,"missing-actor-direction");
  const r=simulate([f.program],{...options(f,b),presentation:{useFreshPlacementDirection:true}});
  assert.equal(r.status,"completed");
  const context=r.presentationProjections.find(x=>x.kind==="actor-event-context");
  assert.equal(context.storedDirection,2);
  assert.equal(context.directionSource,"hypothetical-fresh-native-placement");
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,3);
  const override=simulate([f.program],{...options(f,b),presentation:{useFreshPlacementDirection:true,actorDirections:{"actor:5000":5}}});
  assert.equal(override.presentationProjections.find(x=>x.kind==="actor-event-context").storedDirection,5);
  assert.equal(simulate([f.program],{...options(f,{...b,directionRaw:3}),presentation:{useFreshPlacementDirection:true}}).boundary.reason,"missing-actor-direction");
});
test("fresh placement hypothesis never supplies a direction after another instruction",()=>{
  const f=fixture();
  f.rom.fill(0,5000,5072);
  f.rom[5000]=0xdb;f.rom.writeInt16LE(1,5002);
  f.rom[5024]=0x54;f.rom.writeInt16LE(6,5026);
  f.rom[5048]=0xf0;
  Object.assign(f.source,{boundaryOffset:5072,commandCount:3});
  const b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const r=simulate([f.program],{...options(f,b),presentation:{useFreshPlacementDirection:true}});
  assert.equal(r.boundary.reason,"missing-actor-direction");
  assert.equal(r.boundary.offset,5024);
});

test("observed nine-command actor sequence reaches CUE 3 only after 9B idle observation",()=>{
  const f=fixture();
  const records=[[0x54,0,6],[0x2d,7,0],[0xdf],[0xdb,0,60],[0x54,0,2],[0xdb,0,60],[0x9b,0,256],[0xe4,0,3],[0xef]];
  f.rom.fill(0,5000,5000+24*records.length);
  for(const [i,[op,b=0,h=0]] of records.entries()){
    const at=5000+24*i;f.rom[at]=op;f.rom[at+1]=b;f.rom.writeInt16LE(h,at+2);
  }
  Object.assign(f.source,{boundaryOffset:5000+24*records.length,commandCount:records.length});
  const b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const presentation={visualIdleByPhase:Array(128).fill(true),actorDirections:{"actor:5000":2}};
  const missing=simulate([f.program],{...options(f,b),presentation});
  assert.equal(missing.boundary.reason,"missing-native-effect-observation");
  assert.equal(missing.boundary.phase,122);
  const r=simulate([f.program],{...options(f,b),presentation:{...presentation,effectResults:[
    {actionId:"actor:5000",offset:5144,phase:122,actorIndex:0,referenceType:1,idlePhase:124}
  ]}});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="effect-resume").phase,124);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,124);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,125);
  assert.equal(r.initializationReplay.completeScene,false);
});

function groupFixture(){
  const f=fixture();
  const write=(start,records)=>records.forEach(([op,argShort=0],i)=>{
    f.rom[start+24*i]=op;f.rom.writeInt16LE(argShort,start+24*i+2);
  });
  f.rom.fill(0,5000,5072);
  write(5000,[[0xe3,5],[0xe4,3],[0xef]]);
  Object.assign(f.source,{commandCount:3,boundaryOffset:5072});
  const second={...f.entity,offset:4524,kind:8,scriptOffsets:[5200,null,null,null]};
  f.rom.writeUInt32LE(0x08000000+5200,4532);
  write(5200,[[0xe4,5],[0xef]]);
  f.sceneCatalog[0].sectors[1].entities.lives.push(second);
  const source={...f.source,actorOffset:4524,scriptOffset:5200,commandCount:2,boundaryOffset:5248};
  f.entry.station.cueEvidence.waits[0].sources.push(source);
  const bindings=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog);
  return {...f,bindings};
}
test("multi-actor selection replays a real cue chain in projected placement order regardless of binding order",()=>{
  const f=groupFixture();
  assert.equal(f.bindings.length,2);
  const r=simulate([f.program],options(f,[...f.bindings].reverse()));
  assert.equal(r.status,"completed");
  assert.equal(r.initializationReplay.allAdmitted,true);
  assert.deepEqual(r.initializationReplay.admissions.map(x=>[x.actorId,x.phase]),[["actor:5000",2],["actor:5200",2]]);
  assert.deepEqual(r.trace.flatMap(x=>x.delivered??[]).map(x=>[x.actionId,x.cue,x.phase]),[
    ["actor:5000",5,2],["station:256",3,3]]);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume"&&x.actionId==="station:256").phase,4);
  assert.equal(r.initializationReplay.completeScene,false);
  assert.equal(r.active,false);
  for(const b of f.bindings){
    const isolated=simulate([f.program],options(f,b));
    assert.equal(isolated.status,"unresolved-cue-wait");
  }
});
test("group selection validates every matching record before admitting any actor",()=>{
  const f=groupFixture();
  const r=simulate([f.program],options(f,[f.bindings[0],{...f.bindings[1],actorOffset:4530}]));
  assert.equal(r.boundary.reason,"initialization-replay-selection-mismatch");
  assert.equal(r.initializationReplay.admissions.length,0);
  assert.equal(r.actors.length,1);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
  assert.throws(()=>simulate([f.program],options(f,[f.bindings[0],f.bindings[0]])),/invalid initialization replay binding/);
});
test("group replay distinguishes an ended controller from admission of every requested actor",()=>{
  const f=groupFixture();
  f.program.commands=f.program.commands.slice(0,1).concat({...f.program.commands.at(-1),offset:280});
  const r=simulate([f.program],options(f,f.bindings));
  assert.equal(r.status,"completed");
  assert.equal(r.initializationReplay.allAdmitted,false);
  assert.equal(r.initializationReplay.requestedBindings,2);
  assert.equal(r.initializationReplay.admissions.length,0);
});
test("a map-default object and a later lives selection preserve category action order",()=>{
  const f=groupFixture();
  const b=f.bindings[1];
  const second=f.sceneCatalog[0].sectors[1].entities.lives.pop();
  f.sceneCatalog[0].sectors[0].entities={lives:[],objects:[second],effects:[],events:[]};
  // The early object waits until the later lives selection sends cue 5.
  const object={...b,id:b.id+":object",selectionOffset:256,selectionKind:"map-default",category:"objects",sector:0,
    program:{...b.program,category:"objects",scriptScope:{group:0,sector:0},commands:[
      {...b.program.commands[0],op:0xe3,argShort:5}, {...b.program.commands[1],op:0xe4,argShort:3},
      {...b.program.commands[1],offset:5248,op:0xef,argShort:0}]}};
  const lives={...f.bindings[0],program:{...f.bindings[0].program,commands:[
    {...f.bindings[0].program.commands[0],op:0xe4,argShort:5},
    {...f.bindings[0].program.commands[1],op:0xef,argShort:0}]}};
  const r=simulate([f.program],options(f,[object,lives]));
  assert.equal(r.status,"completed");
  assert.deepEqual(r.initializationReplay.admissions.map(x=>[x.actorId,x.phase]),[["actor:5200",0],["actor:5000",2]]);
  assert.deepEqual(r.actors.map(a=>a.category),["map","lives","objects"]);
  assert.deepEqual(r.trace.flatMap(x=>x.delivered??[]).map(x=>[x.actionId,x.cue]),[["actor:5200",5],["station:256",3]]);
});

function nestedReplayFixture(){
  const f=fixture(),b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const commands=records=>records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0],i)=>({
    offset:1024+i*24,op,argByte,argShort,arg1,arg2,trailingZero:true
  }));
  const root={id:"function:102",category:"map",commands:commands([[0x1e,1,0,2],[0xef]]),
    groundContext:{state:2,currentMapId:2,scriptMapId:2,group:-1,sector:-1}};
  const opts={...options(f,[b]),projectSubstationSelections:true,
    stations:[{mapId:2,group:0,sector:1,commands:f.program.commands}]};
  return {f,b,root,opts,commands};
}
test("nested source-bound actor runs after state-5 selection and its original cue restores the parent",()=>{
  const {root,opts}=nestedReplayFixture();
  const r=simulate([root],opts);
  assert.equal(r.status,"completed");
  assert.deepEqual(r.initializationReplay.nestedSubstation,{stationOffset:256,entered:true,restored:true});
  assert.equal(r.initializationReplay.allAdmitted,true);
  assert.deepEqual(r.initializationReplay.admissions.map(x=>[x.actorId,x.phase]),[["actor:5000",2]]);
  assert.deepEqual(r.trace.flatMap(x=>x.delivered??[]).map(x=>[x.actionId,x.cue,x.phase]),[["function:102",3,2]]);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").continuationOffset,1048);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").phase,3);
  assert.equal(r.actors[0].groundContext.state,2);
  assert.equal(r.initializationReplay.completeScene,false);
  assert.equal(r.active,false);
});
test("nested replay can follow a scheduled replacement but cannot enter an unrelated station",()=>{
  const {root,opts,commands}=nestedReplayFixture();
  const next={...root,commands:commands([[0x1b,0,102],[0xef]])};
  const functions=[{functionId:102,commands:root.commands.map(c=>({...c,offset:c.offset+1024}))}];
  const r=simulate([next],{...opts,functions});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="scheduled-function-replacement").target,102);
  assert.equal(r.initializationReplay.nestedSubstation.restored,true);
  const unrelated={...opts.stations[0],sector:0,commands:opts.stations[0].commands.map(c=>({...c,offset:c.offset+4096}))};
  const other={...root,commands:commands([[0x1e,0,0,2],[0xef]])};
  const blocked=simulate([other],{...opts,stations:[...opts.stations,unrelated]});
  assert.equal(blocked.boundary.reason,"requires-requested-substation-replay");
  assert.equal(blocked.initializationReplay.admissions.length,0);
  assert.equal(blocked.trace.flatMap(x=>x.delivered??[]).length,0);
  assert.throws(()=>simulate([root],{...opts,projectSubstationSelections:false}),/invalid initialization replay binding/);
});
test("nested replay cannot enter a second station with stale entity actions",()=>{
  const {root,opts,commands}=nestedReplayFixture();
  const repeated={...root,commands:commands([[0x1e,1,0,2],[0x1e,1,0,2],[0xef]])};
  const r=simulate([repeated],opts);
  assert.equal(r.boundary.reason,"requires-requested-substation-replay");
  assert.equal(r.initializationReplay.admissions.length,1);
  assert.equal(r.trace.filter(x=>x.kind==="restore-secondary").length,1);
});

function actorSectorFixture(){
  const f=fixture();
  f.rom.fill(0,5000,5072);
  f.rom[5000]=0x0c;f.rom[5001]=2;f.rom.writeInt16LE(-1,5002);
  f.rom[5024]=0xe4;f.rom.writeInt16LE(3,5026);f.rom[5048]=0xf0;
  Object.assign(f.source,{boundaryOffset:5072,commandCount:3});
  f.sceneCatalog[0].sectors.push({group:0,sector:2,stations:[],
    entities:{lives:[],objects:[{offset:4600,kind:13,directionRaw:0,position:null,scriptOffsets:[null,null,null,null]}],effects:[],events:[]}});
  const b=buildGroundInitializationBindings(f.rom,f.entry,f.sceneCatalog)[0];
  const sample={actionId:"actor:5000",offset:5000,phase:2,headerOffset:4096,group:0,sector:2,preservesModeledActors:true};
  const run=samples=>simulate([f.program],{...options(f,b),presentation:{actorSelectionResults:samples}});
  return {f,b,sample,run};
}
test("actor-issued sector selection requires explicit matching observation and emits no synthetic cues",()=>{
  const {sample,run}=actorSectorFixture();
  const blocked=run([]);
  assert.equal(blocked.boundary.reason,"requires-actor-selection-observation");
  assert.equal(blocked.boundary.group,0);
  assert.equal(blocked.boundary.sector,2);
  assert.equal(blocked.boundary.entities.objects[0].offset,4600);
  assert.equal(blocked.trace.flatMap(x=>x.delivered??[]).length,0);
  assert.equal(run([{...sample,sector:1}]).boundary.reason,"actor-selection-observation-mismatch");
  const r=run([sample]);
  assert.equal(r.status,"completed");
  const p=r.presentationProjections.find(x=>x.kind==="actor-entity-selection");
  assert.equal(p.entitiesNotExecuted,true);
  assert.equal(p.nativeAllocationUnverified,true);
  assert.equal(r.actors.length,2);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,2);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,3);
  assert.equal(r.initializationReplay.completeScene,false);
});
test("actor-issued selection rejects raw actor collisions even with an observation",()=>{
  const {f,sample,run}=actorSectorFixture();
  f.sceneCatalog[0].sectors[2].entities.lives=[{...f.entity,offset:4700}];
  const r=run([sample]);
  assert.equal(r.boundary.reason,"requires-actor-replacement-runtime");
  assert.deepEqual(r.boundary.conflictingActors,["actor:5000"]);
  assert.equal(r.trace.flatMap(x=>x.delivered??[]).length,0);
  assert.throws(()=>run([sample,sample]),/duplicate actor selection observation/);
  assert.throws(()=>run([{...sample,preservesModeledActors:false}]),/invalid actor selection observations/);
});
