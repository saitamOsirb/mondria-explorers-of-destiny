import test from "node:test";
import assert from "node:assert/strict";
import {readBoundedStationCommands} from "./ground-arrival-reader.mjs";
import {buildGroundConcurrentCatalogAudit,isVerifiedConcurrentDebugMarker} from "./ground-concurrent-catalog.mjs";

function fixture(){
  const rom=Buffer.alloc(8192);rom.write("B24P",0xac,"ascii");
  function write(start,records){
    for(const [i,[op,b=0,h=0,a=0,d=0]] of records.entries()){
      const at=start+i*24;
      rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);
      rom.writeInt32LE(a,at+4);rom.writeInt32LE(d,at+8);
    }
    const end=start+24*records.length;
    return readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24).commands;
  }
  const table={status:"verified-native-function-prefix",offset:512,rows:[]};
  const functions={table,scripts:[]};
  function add(id,name,scriptOffset,records,nameOffset){
    const refOffset=table.offset+id*12,type=7;
    rom.writeInt16LE(id,refOffset);rom.writeInt16LE(type,refOffset+2);
    rom.writeUInt32LE(0x08000000+nameOffset,refOffset+4);
    rom.writeUInt32LE(0x08000000+scriptOffset,refOffset+8);
    rom.write(name+"\0",nameOffset,"ascii");
    const commands=write(scriptOffset,records);
    table.rows.push({id,name,type,refOffset,nameOffset,scriptOffset});
    functions.scripts.push({scriptOffset,spanCandidate:{status:"structural-span-candidate",commands}});
  }
  add(102,"EVENT_DIVIDE",4096,[[0xe8,0,103],[0xef]],3500);
  add(103,"EVENT_DIVIDE_NEXT",4200,[[0xee]],3540);
  const sc=write(4500,[[0xe3,0,3],[0xef]]);
  const ac=write(5000,[[0xe4,0,3],[0xf0]]);
  rom.writeUInt32LE(0x08000000+5000,6008);
  const source={category:"lives",actorOffset:6000,slot:0,scriptOffset:5000,
    boundaryOffset:5048,commandCount:ac.length,spanStatus:"structural-span-candidate",
    recovery:"B24P-observed-actor-prefix-and-text-boundary"};
  const entry={status:"verified-station-reference",mapIdRaw:5,groupRaw:11,sectorSigned:0,
    station:{scriptStatus:"bounded",scriptOffset:4500,boundaryOffset:4548,commandCount:sc.length,
      cueEvidence:{waits:[{sources:[source]}]}}};
  return {rom,functions,substations:{entries:[entry]},entry,source};
}
test("verified native rows drive calls while station and actor are probed independently",()=>{
  const {rom,functions,substations}=fixture();
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(r.status,"offline-native-program-catalog");
  assert.equal(r.summary.registeredFunctions,2);
  assert.equal(r.summary.functionProbes,2);
  assert.equal(r.summary.stationProbes,1);
  assert.equal(r.summary.actorProbes,1);
  assert.equal(r.probes.find(p=>p.id==="function:102").instructions,3);
  assert.equal(r.probes.find(p=>p.kind==="station").status,"unresolved-cue-wait");
  assert.equal(r.probes.find(p=>p.kind==="actor").status,"completed");
  assert.equal(r.summary.completedIsolatedProbes,3);
  assert.equal(r.active,false);
});
test("changed native pointer or command evidence rejects functions without inventing targets",()=>{
  const {rom,functions,substations}=fixture();
  functions.scripts[1].spanCandidate.commands[0].arg1=9;
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(r.summary.registeredFunctions,1);
  assert.equal(r.rejectedFunctions[0].reason,"native-record-mismatch");
  assert.equal(r.probes.find(p=>p.kind==="function").boundary.reason,"missing-function-target");
  assert.equal(r.boundaryCounts["0xE8"],1);
  rom.writeUInt32LE(0,functions.table.rows[0].refOffset+8);
  const next=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(next.summary.registeredFunctions,0);
  assert.equal(next.rejectedFunctions[0].reason,"unverified-native-row");
});
test("unverified actor pointer or station bound cannot become executable evidence",()=>{
  const {rom,functions,substations,entry}=fixture();
  rom.writeUInt32LE(0,6008);
  entry.station.boundaryOffset++;
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(r.probes.find(p=>p.kind==="station").status,"rejected-program");
  assert.equal(r.probes.find(p=>p.kind==="actor").status,"rejected-program");
  assert.equal(r.summary.otherProbes,2);
});
test("repeated substation routes do not duplicate raw script probes",()=>{
  const {rom,functions,substations,entry}=fixture();
  substations.entries.push({...entry,routeCount:18});
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(r.summary.stationProbes,1);
  assert.equal(r.summary.actorProbes,1);
});
test("regional and table status guards prevent all probes",()=>{
  const {rom,functions,substations}=fixture();
  functions.table.status="unverified-native-function-table";
  assert.equal(buildGroundConcurrentCatalogAudit(rom,functions,substations).probes.length,0);
  functions.table.status="verified-native-function-prefix";
  rom.write("B24E",0xac,"ascii");
  assert.equal(buildGroundConcurrentCatalogAudit(rom,functions,substations).status,"unverified-concurrent-catalog");
});

test("native audio projection advances only to the next actual unsupported instruction",()=>{
  const {rom,functions,substations,entry}=fixture();
  rom[4500]=0x47;
  rom.writeInt16LE(0,4502);
  rom[4524]=0xdf;
  // Retain a valid terminal record after the wait.
  rom[4548]=0xef;
  entry.station.boundaryOffset=4572;
  entry.station.commandCount=3;
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  const p=r.probes.find(x=>x.kind==="station");
  assert.equal(p.status,"blocked");
  assert.equal(p.boundary.opcode,0xdf);
  assert.equal(p.boundary.offset,4524);
  assert.equal(p.audioProjections.length,1);
  assert.equal(p.audioProjections[0].kind,"stop-bgm");
  assert.equal(r.summary.probesWithAudioProjections,1);
  assert.equal(r.summary.audioProjectionCount,1);
});
test("unknown F2 remains blocked even when its raw function records match",()=>{
  const {rom,functions,substations}=fixture();
  rom[4096]=0xf2;
  rom.writeInt16LE(0,4098);
  functions.scripts[0].spanCandidate.commands[0].op=0xf2;
  functions.scripts[0].spanCandidate.commands[0].argShort=0;
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(r.summary.registeredFunctions,2);
  assert.equal(r.summary.verifiedDebugMarkers,0);
  assert.equal(r.probes.find(p=>p.id==="function:102").boundary.opcode,0xf2);
});
test("regional marker annotation requires the known auxiliary identity and exact text boundary",()=>{
  const start=2631272,count=13,end=start+24*count;
  const rom=Buffer.alloc(end+128);
  rom.write("B24P",0xac,"ascii");
  rom[start]=0xf2;
  rom.writeUInt32LE(0x08000000+end,start+12);
  rom[end-24]=0xee;
  const commands=readBoundedStationCommands(rom,{scriptOffset:start,refOffset:end},24).commands;
  const row={id:104,name:"EVENT_DIVIDE_INIT_FUNC",scriptOffset:start};
  const span={status:"structural-span-candidate",recovery:"native-auxiliary-text-boundary",
    boundary:{offset:end},commands:commands.map(c=>({...c,pointerWords:[12,16,20].map(i=>rom.readUInt32LE(c.offset+i))}))};
  assert.equal(isVerifiedConcurrentDebugMarker(rom,row,span,commands),true);
  assert.equal(isVerifiedConcurrentDebugMarker(rom,{...row,id:103},span,commands),false);
  assert.equal(isVerifiedConcurrentDebugMarker(rom,row,{...span,boundary:{offset:end+24}},commands),false);
  assert.equal(isVerifiedConcurrentDebugMarker(rom,row,{...span,recovery:"localized-text-boundary"},commands),false);
  rom.writeUInt32LE(0x08000000+end+4,start+12);
  assert.equal(isVerifiedConcurrentDebugMarker(rom,row,span,commands),false);
});

test("catalog probes report isolated native writes and missing state without inventing defaults",()=>{
  const {rom,functions,substations,entry}=fixture();
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    {id:14,name:"GROUND_ENTER",type:5,arrayLength:1,verification:"exact-native-name-type-length"}
  ]};
  rom[4500]=0xa6;rom.writeInt16LE(14,4502);rom.writeInt32LE(13,4504);
  rom[4524]=0xef;
  const initialState={GROUND_ENTER:4};
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,{variableTable,initialState});
  const p=r.probes.find(x=>x.kind==="station");
  assert.equal(p.status,"completed");
  assert.equal(p.narrativeState.values.GROUND_ENTER,13);
  assert.equal(r.summary.narrativeWriteCount,1);
  assert.equal(initialState.GROUND_ENTER,4);
  rom[4500]=0xc0;rom.writeInt32LE(0,4504);
  const q=buildGroundConcurrentCatalogAudit(rom,functions,substations,{variableTable});
  assert.equal(q.summary.missingStateProbes,1);
  assert.equal(q.probes.find(x=>x.kind==="station").boundary.variable,"GROUND_ENTER");
});

test("catalog exposes visual and actor inputs without inventing observations",()=>{
  const {rom,functions,substations}=fixture();
  rom[4500]=0x23;rom[4501]=1;rom.writeInt16LE(0,4502);
  rom[4524]=0xef;
  rom[5000]=0x54;rom.writeInt16LE(2,5002);
  const missing=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(missing.summary.missingPresentationInputs,2);
  assert.equal(missing.summary.presentationProjectionCount,1);
  const supplied=buildGroundConcurrentCatalogAudit(rom,functions,substations,{
    presentation:{visualIdleByPhase:[false,true],actorDirections:{"actor:5000":2}}
  });
  assert.equal(supplied.summary.missingPresentationInputs,0);
  assert.equal(supplied.summary.presentationProjectionCount,2);
  assert.equal(supplied.probes.find(x=>x.kind==="station").status,"completed");
  assert.equal(supplied.probes.find(x=>x.kind==="actor").status,"completed");
  assert.ok(supplied.probes.every(x=>x.active===false));
});

test("catalog projects source-bound map selection and distinguishes pending entry requests",()=>{
  const {rom,functions,substations}=fixture();
  const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    row(14,"GROUND_ENTER",5),row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),
    row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
  ]};
  const scriptMapTable={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,
    offset:6400,bindings:[{nativeMapId:2,headerOffset:7000}]};
  const conversion={status:"verified-conversion-pattern",offset:6600,rows:[
    {nativeMapId:2,type:1,placeId:4,fileId:2,parameter:0,textPointer:0}
  ]};
  rom.writeUInt32LE(0x08000000+7000,6408);
  rom.writeInt16LE(1,6624);rom.writeInt16LE(4,6626);rom.writeInt16LE(2,6628);
  rom[4500]=0x08;rom.writeInt16LE(0,4502);rom.writeInt32LE(2,4504);
  const opts={variableTable,scriptMapTable,conversion};
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(r.summary.verifiedMapBindings,1);
  assert.equal(r.summary.mapSelectionProjections,1);
  assert.equal(r.probes.find(p=>p.kind==="station").narrativeState.values.GROUND_PLACE,4);
  rom[4500]=0xec;rom.writeInt16LE(14,4502);rom.writeInt32LE(0,4504);
  const q=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,initialState:{GROUND_ENTER:2}});
  assert.equal(q.summary.mapEntryRequests,1);
  assert.equal(q.probes.find(p=>p.kind==="station").boundary.reason,"requires-map-entry-runtime");
});

test("catalog resolves native station defaults only when the original reference and scope agree",()=>{
  const {rom,functions,substations,entry}=fixture();
  const ptr=(at,v)=>rom.writeUInt32LE(0x08000000+v,at);
  const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
  ]};
  const scriptMapTable={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,
    offset:6400,bindings:[{nativeMapId:2,headerOffset:7000}]};
  const conversion={status:"verified-conversion-pattern",offset:6600,rows:[
    {nativeMapId:2,type:1,placeId:4,fileId:2,parameter:0,textPointer:0}
  ]};
  ptr(6408,7000);
  rom.writeInt16LE(1,6624);rom.writeInt16LE(4,6626);rom.writeInt16LE(2,6628);
  rom.writeUInt32LE(1,7000);ptr(7004,7040);
  rom.writeUInt32LE(2,7040);ptr(7044,7080);
  rom.writeUInt32LE(1,7152);ptr(7156,7200);
  ptr(7200,7220);rom.writeInt16LE(7,7222);ptr(7228,4500);
  Object.assign(entry,{headerOffset:7000,mapIdRaw:2,groupRaw:0,sectorSigned:1});
  Object.assign(entry.station,{refOffset:7220,boundaryOffset:4572,commandCount:3});
  rom[4500]=0x08;rom.writeInt16LE(0,4502);rom.writeInt32LE(2,4504);
  rom[4524]=0x0c;rom[4525]=255;rom.writeInt16LE(-1,4526);
  rom[4548]=0xef;
  const options={variableTable,scriptMapTable,conversion};
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,options);
  assert.equal(r.summary.verifiedSceneHeaders,1);
  assert.equal(r.summary.entitySelectionProjections,1);
  assert.deepEqual(r.probes.find(p=>p.kind==="station").scriptScope,{group:0,sector:1});
  assert.equal(r.probes.find(p=>p.kind==="station").status,"completed");
  entry.station.refOffset=7224;
  const q=buildGroundConcurrentCatalogAudit(rom,functions,substations,options);
  assert.equal(q.summary.entitySelectionProjections,0);
  assert.equal(q.probes.find(p=>p.kind==="station").boundary.reason,"missing-script-selection-scope");
});

test("catalog tracks observed native message lifecycle and pending cues without manufacturing notifications",()=>{
  const {rom,functions,substations}=fixture();
  rom[4500]=0x39;rom.writeInt16LE(30,4502);
  rom.writeUInt32LE(0x08000000+6200,4512);
  let at=6200;
  for(const [i,word] of ["Hello","Hallo","Salut","Ciao","Hola"].entries()){
    if(i)rom.writeUInt16LE(at-6200,4516+(i-1)*2);
    at+=rom.write(word+"\0",at,"ascii");
  }
  const base=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.equal(base.summary.backgroundMessageProjections,1);
  assert.equal(base.summary.messageObservations,0);
  assert.equal(base.probes.find(p=>p.kind==="station").boundary.reason,"requires-message-runtime");
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,{presentation:{
    visualIdleByPhase:[false,true],
    messageResults:[{actionId:"station:4500",offset:4500,phase:0,printed:true,textboxOpen:true,closeNotifiedPhase:0}]
  }});
  assert.equal(r.summary.messageObservations,1);
  assert.equal(r.summary.messageResumes,1);
  assert.equal(r.probes.find(p=>p.kind==="station").status,"completed");
  rom.fill(0,4500,4524);
  rom[4500]=0xe3;rom.writeInt16LE(3,4502);
  const q=buildGroundConcurrentCatalogAudit(rom,functions,substations);
  assert.deepEqual(q.probes.find(p=>p.kind==="station").pendingCues,
    [{actionId:"station:4500",slot:"primary",cue:3,conditional:false}]);
});

test("native catalog optionally replays a bound initialization and reports actual cue delivery separately",()=>{
  const {rom,functions,substations,entry,source}=fixture();
  const ptr=(at,v)=>rom.writeUInt32LE(0x08000000+v,at);
  const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
  ]};
  const scriptMapTable={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,
    offset:6400,bindings:[{nativeMapId:2,headerOffset:7000}]};
  const conversion={status:"verified-conversion-pattern",offset:6600,rows:[
    {nativeMapId:2,type:1,placeId:4,fileId:2,parameter:0,textPointer:0}
  ]};
  ptr(6408,7000);rom.writeInt16LE(1,6624);rom.writeInt16LE(4,6626);rom.writeInt16LE(2,6628);
  rom.writeUInt32LE(1,7000);ptr(7004,7040);
  rom.writeUInt32LE(2,7040);ptr(7044,7080);
  rom.writeUInt32LE(1,7120);ptr(7124,6000);rom[6000]=7;
  rom.writeUInt32LE(1,7152);ptr(7156,7200);
  ptr(7200,7220);rom.writeInt16LE(7,7222);ptr(7228,4500);
  rom.fill(0,4500,4596);
  rom[4500]=0x08;rom.writeInt32LE(2,4504);
  rom[4524]=0x0c;rom[4525]=1;
  rom[4548]=0xe3;rom.writeInt16LE(3,4550);
  rom[4572]=0xef;
  Object.assign(entry,{headerOffset:7000,mapIdRaw:2,groupRaw:0,sectorSigned:1});
  Object.assign(entry.station,{refOffset:7220,boundaryOffset:4596,commandCount:4,
    cinematicPlan:{status:"linear-descriptor-complete",steps:[{offset:4524,kind:"select-entities"}]}});
  Object.assign(source,{selectionOffset:4524,selectionKind:"explicit-entities",group:0,sector:1});
  const opts={variableTable,scriptMapTable,conversion};
  const base=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(base.summary.initializationBindings,1);
  assert.equal(base.summary.initializationReplayAttempts,0);
  assert.equal(base.probes.find(p=>p.kind==="station").status,"unresolved-cue-wait");
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,replayInitializations:true});
  assert.equal(r.summary.initializationReplayAdmissions,1);
  assert.equal(r.summary.initializationReplayDeliveries,1);
  assert.equal(r.summary.completedInitializationSubsets,1);
  assert.equal(r.initializationReplays[0].status,"completed-projected-subset");
  assert.equal(r.initializationReplays[0].completeScene,false);
  assert.equal(r.initializationReplays[0].active,false);
  assert.equal(r.probes.find(p=>p.kind==="station").status,"unresolved-cue-wait");
});

test("catalog groups source-bound actors without changing individual replay metrics and rejects missing bindings",()=>{
  const {rom,functions,substations,entry,source}=fixture();
  const ptr=(at,v)=>rom.writeUInt32LE(0x08000000+v,at);
  const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
  ]};
  const scriptMapTable={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,
    offset:6400,bindings:[{nativeMapId:2,headerOffset:7000}]};
  const conversion={status:"verified-conversion-pattern",offset:6600,rows:[
    {nativeMapId:2,type:1,placeId:4,fileId:2,parameter:0,textPointer:0}
  ]};
  ptr(6408,7000);rom.writeInt16LE(1,6624);rom.writeInt16LE(4,6626);rom.writeInt16LE(2,6628);
  rom.writeUInt32LE(1,7000);ptr(7004,7040);
  rom.writeUInt32LE(2,7040);ptr(7044,7080);
  rom.writeUInt32LE(2,7120);ptr(7124,6000);rom[6000]=7;rom[6024]=8;ptr(6032,5200);
  rom.writeUInt32LE(1,7152);ptr(7156,7200);
  ptr(7200,7220);rom.writeInt16LE(7,7222);ptr(7228,4500);
  rom.fill(0,4500,4596);
  rom[4500]=0x08;rom.writeInt32LE(2,4504);
  rom[4524]=0x0c;rom[4525]=1;
  rom[4548]=0xe3;rom.writeInt16LE(3,4550);rom[4572]=0xef;
  rom.fill(0,5000,5072);
  rom[5000]=0xe3;rom.writeInt16LE(5,5002);
  rom[5024]=0xe4;rom.writeInt16LE(3,5026);rom[5048]=0xef;
  rom[5200]=0xe4;rom.writeInt16LE(5,5202);rom[5224]=0xef;
  Object.assign(entry,{headerOffset:7000,mapIdRaw:2,groupRaw:0,sectorSigned:1});
  Object.assign(entry.station,{refOffset:7220,boundaryOffset:4596,commandCount:4,
    cinematicPlan:{status:"linear-descriptor-complete",steps:[{offset:4524,kind:"select-entities"}]}});
  Object.assign(source,{selectionOffset:4524,selectionKind:"explicit-entities",group:0,sector:1,
    boundaryOffset:5072,commandCount:3});
  entry.station.cueEvidence.waits[0].sources.push({...source,actorOffset:6024,scriptOffset:5200,boundaryOffset:5248,commandCount:2});
  const opts={variableTable,scriptMapTable,conversion,replayInitializations:true};
  const base=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(base.summary.initializationBindings,2);
  assert.equal(base.summary.initializationGroupAttempts,0);
  assert.equal(base.summary.initializationReplayDeliveries,0);
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,initializationGroups:[
    {stationOffset:4500,scriptOffsets:[5000,5200]},
    {stationOffset:4500,scriptOffsets:[5000,9999]}
  ]});
  assert.deepEqual(r.initializationReplays,base.initializationReplays);
  assert.equal(r.summary.initializationGroupAttempts,2);
  assert.equal(r.summary.initializationGroupAdmissions,2);
  assert.equal(r.summary.initializationGroupDeliveries,2);
  assert.equal(r.summary.completedInitializationGroups,1);
  assert.equal(r.summary.rejectedInitializationGroups,1);
  assert.equal(r.initializationGroupReplays[0].status,"completed-projected-group");
  assert.equal(r.initializationGroupReplays[0].completeScene,false);
  assert.equal(r.initializationGroupReplays[1].reason,"missing-or-ambiguous-group-bindings");
  assert.equal(r.active,false);
  rom.fill(0,4096,4144);
  rom[4096]=0x1e;rom[4097]=1;rom.writeInt16LE(0,4098);rom.writeInt32LE(2,4100);
  rom[4120]=0xef;
  functions.scripts[0].spanCandidate.commands=readBoundedStationCommands(rom,{scriptOffset:4096,refOffset:4144},24).commands;
  const nestedOptions={...opts,scheduledMapContext:{mapId:2},projectSubstationSelections:true};
  const control=buildGroundConcurrentCatalogAudit(rom,functions,substations,nestedOptions);
  const nested=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...nestedOptions,
    scheduledReplayRequests:[{functionId:102,stationOffset:4500},{functionId:102,stationOffset:9999}]});
  assert.deepEqual(nested.probes,control.probes);
  assert.deepEqual(nested.initializationReplays,control.initializationReplays);
  assert.equal(nested.summary.scheduledReplayAttempts,2);
  assert.equal(nested.summary.scheduledReplayAdmissions,2);
  assert.equal(nested.summary.scheduledReplayDeliveries,2);
  assert.equal(nested.summary.scheduledReplayRestores,1);
  assert.equal(nested.summary.completedScheduledReplaySubsets,1);
  assert.equal(nested.scheduledInitializationReplays[0].completeScene,false);
  assert.equal(nested.scheduledInitializationReplays[1].reason,"missing-or-ambiguous-scheduled-target");
  assert.equal(nested.active,false);
  const limited=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...nestedOptions,
    replayMaxPhases:1,scheduledReplayRequests:[{functionId:102,stationOffset:4500}],
    initializationGroups:[{stationOffset:4500,scriptOffsets:[5000,5200]}]});
  assert.deepEqual(limited.probes,control.probes);
  assert.deepEqual(limited.initializationReplays,control.initializationReplays);
  assert.equal(limited.scheduledInitializationReplays[0].status,"phase-budget-exhausted");
  assert.equal(limited.initializationGroupReplays[0].status,"phase-budget-exhausted");
  assert.equal(limited.summary.scheduledReplayRestores,0);
  assert.throws(()=>buildGroundConcurrentCatalogAudit(rom,functions,substations,{...nestedOptions,replayMaxPhases:4097}),/invalid group replay phase budget/);

});

test("scheduled audit binds a reread station only through the resolved map header and first station reference",()=>{
  const {rom,functions,substations,entry}=fixture();
  const ptr=(at,v)=>rom.writeUInt32LE(0x08000000+v,at);
  const variableTable={status:"verified-native-regional-variable-table",rows:[]};
  const scriptMapTable={profile:"B24P-split-town-and-base",commandStride:24,verifiedAnchors:7,verifiedBaseEntries:96,
    offset:6400,bindings:[{nativeMapId:2,headerOffset:7000}]};
  const conversion={status:"verified-conversion-pattern",offset:6600,rows:[
    {nativeMapId:2,type:1,placeId:4,fileId:2,parameter:0,textPointer:0}
  ]};
  ptr(6408,7000);rom.writeInt16LE(1,6624);rom.writeInt16LE(4,6626);rom.writeInt16LE(2,6628);
  rom.writeUInt32LE(1,7000);ptr(7004,7040);
  rom.writeUInt32LE(2,7040);ptr(7044,7080);
  rom.writeUInt32LE(1,7152);ptr(7156,7200);
  ptr(7200,7220);rom.writeInt16LE(7,7222);ptr(7228,4500);
  Object.assign(entry,{headerOffset:7000,mapIdRaw:2,groupRaw:0,sectorSigned:1});
  Object.assign(entry.station,{refOffset:7220,boundaryOffset:4524,commandCount:1});
  rom.fill(0,4500,4548);rom[4500]=0xef;
  rom[4096]=0x1e;rom[4097]=1;rom.writeInt16LE(0,4098);rom.writeInt32LE(2,4100);
  functions.scripts[0].spanCandidate.commands=readBoundedStationCommands(rom,{scriptOffset:4096,refOffset:4144},24).commands;
  const opts={variableTable,scriptMapTable,conversion,scheduledMapContext:{mapId:2}};
  const r=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(r.summary.scheduledStationBindings,1);
  assert.equal(r.summary.isolatedSubstationEntries,1);
  assert.equal(r.summary.isolatedSubstationRestores,1);
  assert.equal(r.probes.find(p=>p.id==="function:102").status,"completed");
  variableTable.rows.push(...[[17,"GROUND_MAP",5,1],[18,"GROUND_PLACE",5,1],[57,"MAP_LOCAL",5,1],[58,"MAP_LOCAL_DOOR",1,8]].map(
    ([id,name,type,arrayLength])=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"})));
  rom.fill(0,4500,4572);
  rom[4500]=0x08;rom.writeInt32LE(2,4504);
  rom[4524]=0x0c;rom[4525]=255;rom.writeInt16LE(-1,4526);
  rom[4548]=0xef;
  Object.assign(entry.station,{boundaryOffset:4572,commandCount:3});
  const projected=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,projectSubstationSelections:true});
  assert.equal(projected.summary.isolatedSubstationMapResets,1);
  assert.equal(projected.summary.isolatedSubstationEntitySelections,1);
  assert.equal(projected.summary.isolatedSubstationRestores,1);
  assert.equal(projected.probes.find(p=>p.id==="function:102").status,"completed");
  const guarded=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(guarded.summary.isolatedSubstationMapResets,0);
  assert.equal(guarded.probes.find(p=>p.id==="function:102").boundary.reason,"requires-map-selection-runtime");
  entry.station.refOffset=7224;
  const q=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  assert.equal(q.summary.scheduledStationBindings,0);
  assert.equal(q.probes.find(p=>p.id==="function:102").boundary.reason,"missing-substation-target");
});

test("catalog exposes rescue cancellation only with the explicit isolated projection option",()=>{
  const {rom,functions,substations}=fixture();
  rom.fill(0,4096,4144);
  rom[4096]=0x07;rom.writeInt16LE(30,4098);rom.writeInt32LE(-1,4100);
  rom[4120]=0xef;
  functions.scripts[0].spanCandidate.commands=readBoundedStationCommands(rom,{scriptOffset:4096,refOffset:4144},24).commands;
  const variableTable={status:"verified-native-regional-variable-table",rows:[
    {id:20,name:"DUNGEON_ENTER",type:5,arrayLength:1,verification:"exact-native-name-type-length"}
  ]};
  const opts={variableTable,initialState:{DUNGEON_ENTER:-1}};
  const base=buildGroundConcurrentCatalogAudit(rom,functions,substations,opts);
  const projected=buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,projectRescueFlow:true});
  assert.equal(base.probes.find(p=>p.id==="function:102").boundary.opcode,7);
  assert.equal(base.summary.isolatedDungeonEntryCancellations,0);
  assert.equal(projected.probes.find(p=>p.id==="function:102").status,"completed");
  assert.equal(projected.summary.isolatedDungeonEntryCancellations,1);
  assert.equal(projected.summary.isolatedDungeonRequirementsRequests,0);
  assert.equal(projected.active,false);
  assert.throws(()=>buildGroundConcurrentCatalogAudit(rom,functions,substations,{...opts,projectRescueFlow:1}),/invalid rescue projection option/);
});
