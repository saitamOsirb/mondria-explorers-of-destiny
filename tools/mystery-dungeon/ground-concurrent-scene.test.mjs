import test from "node:test";
import assert from "node:assert/strict";
import {buildGroundConcurrentSceneCatalog,resolveConcurrentEntitySelection,annotateConcurrentMessages} from "./ground-concurrent-scene.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
import {simulateGroundConcurrentScripts as simulate} from "./ground-concurrent-script.mjs";

const row=(id,name,type,arrayLength=1)=>({id,name,type,arrayLength,verification:"exact-native-name-type-length"});
const variableTable={status:"verified-native-regional-variable-table",rows:[
  row(17,"GROUND_MAP",5),row(18,"GROUND_PLACE",5),row(57,"MAP_LOCAL",5),row(58,"MAP_LOCAL_DOOR",1,8)
]};
const mapCatalog=[{mapId:2,placeId:2,headerOffset:4096}];
function fixture(){
  const rom=Buffer.alloc(8192);
  const ptr=(at,v)=>rom.writeUInt32LE(0x08000000+v,at);
  rom.writeUInt32LE(1,4096);ptr(4100,4200);
  rom.writeUInt32LE(2,4200);ptr(4204,4300);
  // Second sector has one lives record and one object; other arrays empty.
  rom.writeUInt32LE(1,4340);ptr(4344,4500);
  rom.writeUInt32LE(1,4348);ptr(4352,4524);
  rom[4500]=7;rom[4501]=2;rom[4504]=4;rom[4505]=5;
  ptr(4508,5000);
  rom[4524]=9;rom[4525]=3;
  rom[5000]=0xf0;
  return rom;
}
function program(records,extra={}){
  return {id:"station",category:"map",...extra,commands:records.map(([op,argByte=0,argShort=0,arg1=0,arg2=0,trailingZero=true],i)=>({
    offset:256+i*24,op,argByte,argShort,arg1,arg2,trailingZero
  }))};
}
test("scene catalog decodes native records and deduplicates graphic aliases sharing a header",()=>{
  const rom=fixture();
  const catalog=buildGroundConcurrentSceneCatalog(rom,[...mapCatalog,{...mapCatalog[0],mapId:3}]);
  assert.equal(catalog.length,1);
  const sector=catalog[0].sectors[1];
  assert.equal(sector.group,0);assert.equal(sector.sector,1);
  assert.equal(sector.entities.lives[0].offset,4500);
  assert.equal(sector.entities.lives[0].kind,7);
  assert.equal(sector.entities.lives[0].position.x,32);
  assert.deepEqual(sector.entities.lives[0].scriptOffsets,[5000,null,null,null]);
  assert.equal(sector.entities.objects[0].offset,4524);
  rom.writeUInt32LE(257,4096);
  assert.deepEqual(buildGroundConcurrentSceneCatalog(rom,mapCatalog),[]);
});
test("0C projects exact sector entities with native signed defaults and no active actor creation",()=>{
  const sceneCatalog=buildGroundConcurrentSceneCatalog(fixture(),mapCatalog);
  const r=simulate([program([[0x08,0,0,2],[0x0c,255,-1],[0xef]],{scriptScope:{group:0,sector:1}})],
    {variableTable,mapCatalog,sceneCatalog});
  assert.equal(r.status,"completed");
  const e=r.presentationProjections.find(x=>x.kind==="entity-selection");
  assert.deepEqual(e.categories,["lives","objects","effects","events"]);
  assert.deepEqual([e.group,e.sector,e.mapId],[0,1,2]);
  assert.equal(e.entities.lives[0].offset,4500);
  assert.equal(e.requiresEntityCreation,true);
  assert.equal(e.active,false);
  assert.equal(r.actors.length,1);
  assert.equal(r.coordinator.contexts.length,0);
});
test("0D through 10 select only their designated entity category",()=>{
  const h=buildGroundConcurrentSceneCatalog(fixture(),mapCatalog)[0];
  for(const [i,k] of ["lives","objects","effects","events"].entries()){
    const c=program([[0x0d+i,1,0]]).commands[0];
    const selection=resolveConcurrentEntitySelection(c,h,null);
    assert.deepEqual(selection.categories,[k]);
    assert.deepEqual(Object.keys(selection.entities),[k]);
  }
});
test("unresolved default scope and absent sector remain explicit boundaries",()=>{
  const sceneCatalog=buildGroundConcurrentSceneCatalog(fixture(),mapCatalog);
  const opts={variableTable,mapCatalog,sceneCatalog};
  assert.equal(simulate([program([[0x0c,0,0],[0xef]])],opts).boundary.reason,"missing-selected-map");
  assert.equal(simulate([program([[0x08,0,0,2],[0x0c,255,-1],[0xef]])],opts).boundary.reason,"missing-script-selection-scope");
  assert.equal(simulate([program([[0x08,0,0,2],[0x0c,5,0],[0xef]])],opts).boundary.reason,"unverified-entity-sector");
});
test("2D modes 7 and 9 preserve formatting requests without inventing species or portraits",()=>{
  const p=program([[0x2d,7,0],[0x2d,9,1,34],[0xf0]],{id:"actor",category:"lives"});
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(e=>[e.mode,e.slot,e.actorKindRaw,e.requiresRuntimeResolution]),
    [[7,0,undefined,true],[9,1,34,true]]);
  assert.equal(simulate([program([[0x2d,7,0],[0xef]])],{presentation:{}}).boundary.opcode,0x2d);
  assert.equal(simulate([program([[0x2d,9,10,34],[0xef]])],{presentation:{}}).boundary.opcode,0x2d);
});
test("39 validates five native language records but never acknowledges message display",()=>{
  const rom=Buffer.alloc(8192);
  const p=program([[0x39,0,30,0,0,false],[0xe4,0,3],[0xef]]);
  rom[256]=0x39;rom.writeInt16LE(30,258);
  rom.writeUInt32LE(0x08001000,268);
  let at=4096;
  for(const [i,word] of ["Hello","Hallo","Salut","Ciao","Hola"].entries()){
    if(i)rom.writeUInt16LE(at-4096,272+(i-1)*2);
    at+=rom.write(word+"\0",at,"ascii");
  }
  p.commands=annotateConcurrentMessages(rom,p.commands);
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"blocked");
  assert.equal(r.boundary.reason,"requires-message-runtime");
  assert.deepEqual(r.presentationProjections[0].languages.map(l=>l.language),["en","de","fr","it","es"]);
  assert.equal(r.presentationProjections[0].mayWaitForTextboxClose,true);
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
  rom.writeUInt16LE(0,272);
  const clean=program([[0x39,0,30,0,0,false],[0xef]]);
  clean.commands=annotateConcurrentMessages(rom,clean.commands);
  assert.equal(simulate([clean],{presentation:{}}).boundary.reason,"unverified-background-message");
});

function observedMessage(records=[[0x39,0,30,0,0,false],[0xef]],extra={}){
  const p=program(records,extra);
  const rom=Buffer.alloc(8192);
  rom[256]=p.commands[0].op;
  rom.writeInt16LE(p.commands[0].argShort,258);
  rom.writeUInt32LE(0x08001000,268);
  let at=4096;
  for(const [i,word] of ["Hello","Hallo","Salut","Ciao","Hola"].entries()){
    if(i)rom.writeUInt16LE(at-4096,272+(i-1)*2);
    at+=rom.write(word+"\0",at,"ascii");
  }
  p.commands=annotateConcurrentMessages(rom,p.commands);
  return p;
}
const observation=(extra={})=>({actionId:"station",offset:256,phase:0,printed:true,textboxOpen:true,...extra});
test("background message resumes only after external close notification and visual idle",()=>{
  const p=observedMessage([[0x39,0,30,0,0,false],[0xe4,0,3],[0xef]]);
  const actor=program([[0xe3,0,3],[0xf0]],{id:"actor",category:"lives"});
  const r=simulate([p,actor],{presentation:{
    messageResults:[observation({closeNotifiedPhase:1})],visualIdleByPhase:[false,false,false,true]
  }});
  assert.equal(r.status,"completed");
  assert.equal(r.trace.find(x=>x.kind==="message-resume").phase,3);
  assert.equal(r.trace.find(x=>x.kind==="alert-cue").phase,3);
  assert.equal(r.trace.find(x=>x.kind==="cue-resume").phase,4);
  assert.equal(r.presentationProjections.length,1);
  assert.equal(r.active,false);
});
test("missing message observations and close notifications cannot release subsequent instructions",()=>{
  const p=observedMessage([[0x39,0,30,0,0,false],[0xe4,0,3],[0xef]]);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"requires-message-runtime");
  const r=simulate([p],{presentation:{messageResults:[observation()]}});
  assert.equal(r.boundary.reason,"missing-textbox-close-notification");
  assert.equal(r.trace.some(x=>x.kind==="alert-cue"),false);
  const q=simulate([p],{presentation:{messageResults:[observation({closeNotifiedPhase:0})]}});
  assert.equal(q.boundary.reason,"missing-visual-idle-sample");
  assert.equal(q.boundary.offset,256);
  assert.equal(q.boundary.phase,1);
});
test("immediately closed printed message resolves native zero branch; unsuccessful print falls through",()=>{
  const p=observedMessage([[0x39,0,30,0,0,false],[0xcc,0,1,0],[0x30],[0xf4,0,1],[0xef]]);
  const r=simulate([p],{presentation:{messageResults:[observation({textboxOpen:false})]}});
  assert.equal(r.status,"completed");
  assert.equal(r.phases,1);
  const q=simulate([observedMessage()],{presentation:{messageResults:[observation({printed:false,textboxOpen:false})]}});
  assert.equal(q.status,"completed");
  assert.equal(q.trace.some(x=>x.kind==="message-resume"),false);
});
test("negative background message argument does not await close and observations cannot be reused",()=>{
  const p=observedMessage([[0x39,0,-1,0,0,false],[0xef]]);
  assert.equal(simulate([p],{presentation:{messageResults:[observation()]}}).status,"completed");
  assert.throws(()=>simulate([p],{presentation:{messageResults:[observation(),observation()]}}),/duplicate message observation/);
  assert.throws(()=>simulate([p],{presentation:{messageResults:[observation({phase:2,closeNotifiedPhase:1})]}}),/invalid message observations/);
});
test("portrait configuration and BGM projection preserve raw parameters and unresolved story policy",()=>{
  const p=program([[0x2e,3,1],[0x44,0,0,7],[0x44,1,0,1],[0xef]]);
  const r=simulate([p],{presentation:{},projectAudio:true});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>[x.kind,x.slot,x.expressionRaw,x.flagsRaw]),
    [["portrait-info",1,0,3]]);
  assert.deepEqual(r.audioProjections.map(x=>[x.requestedId,x.storyPolicy,x.requiresRuntimeResolution,x.active]),
    [[7,true,true,false],[1,false,false,false]]);
  assert.equal(simulate([p],{presentation:{}}).boundary.opcode,0x44);
});

test("30 and 31 project distinct native textbox clearing requests without inventing a close notification",()=>{
  const p=program([[0x30],[0x31],[0xef]]);
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>[x.kind,x.variant,x.active]),
    [["clear-textbox","ScriptClearTextbox",false],["clear-textbox","ScriptClearTextbox2",false]]);
  assert.equal(r.trace.some(x=>x.kind==="message-resume"),false);
  assert.equal(simulate([p]).boundary.opcode,0x30);
});
test("native message variants retain their text type and wait for notification even with a negative speaker argument",()=>{
  for(const [i,type] of ["instant","quiet","npc","letter","overheard","background-press","background-press-2"].entries()){
    const p=observedMessage([[0x32+i,0,-1,0,0,false],[0xef]]);
    const r=simulate([p],{presentation:{messageResults:[observation({closeNotifiedPhase:1})]}});
    assert.equal(r.status,"completed");
    assert.equal(r.phases,3);
    assert.equal(r.presentationProjections[0].messageType,type);
    assert.equal(r.presentationProjections[0].mayWaitForTextboxClose,true);
    assert.equal(r.trace.find(x=>x.kind==="message-resume").source,"explicit-textbox-notification");
  }
});
test("NPC text requires verified localization and explicit observations",()=>{
  const p=observedMessage([[0x34,0,1,0,0,false],[0xef]]);
  const r=simulate([p],{presentation:{}});
  assert.equal(r.boundary.reason,"requires-message-runtime");
  assert.equal(r.presentationProjections[0].argumentRaw,1);
  assert.equal(simulate([program([[0x34,0,1,0,0,false],[0xef]])],{presentation:{}}).boundary.reason,"unverified-native-message");
});
test("another action cannot clear the shared textbox while an observed close is pending",()=>{
  const p=observedMessage();
  const actor=program([[0x30],[0xf0]],{id:"actor",category:"lives"});
  const r=simulate([p,actor],{presentation:{messageResults:[observation({closeNotifiedPhase:1})]}});
  assert.equal(r.boundary.reason,"requires-shared-textbox-runtime");
  assert.equal(r.boundary.actionId,"actor");
  assert.equal(r.trace.some(x=>x.kind==="message-resume"),false);
  assert.equal(r.presentationProjections.filter(x=>x.kind==="clear-textbox").length,0);
});

test("all ten native portrait and name format slots are addressable without inventing resolved names",()=>{
  const p=program([[0x2d,7,2],[0x2d,7,3],[0x2d,7,5],[0x2d,9,9,34],[0x2e,3,9],[0xf0]],{id:"actor",category:"lives"});
  const r=simulate([p],{presentation:{}});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>x.slot),[2,3,5,9,9]);
  assert.ok(r.presentationProjections.every(x=>x.requiresRuntimeResolution===true));
  assert.equal(simulate([program([[0x2e,3,10],[0xef]])],{presentation:{}}).boundary.opcode,0x2e);
});

function conditionalFixture(){
  const p=program([[0xcf,2,40,1],[0xd0,0,1,0,0,false],[0xd0,0,2,0,0,false],
    [0xd0,0,1,0,0,false],[0xd1,0,0,0,0,false],[0xd1,0,0,0,0,false],[0xef]]);
  const rom=Buffer.alloc(8192);
  for(const [i,c] of p.commands.entries()){
    const at=c.offset;
    rom[at]=c.op;rom[at+1]=c.argByte;rom.writeInt16LE(c.argShort,at+2);
    rom.writeInt32LE(c.arg1,at+4);rom.writeInt32LE(c.arg2,at+8);
    if(![0xd0,0xd1].includes(c.op))continue;
    const base=4096+i*128;
    rom.writeUInt32LE(0x08000000+base,at+12);
    let cursor=base;
    for(const [j,word] of ["Hello","Hallo","Salut","Ciao","Hola"].entries()){
      if(j)rom.writeUInt16LE(cursor-base,at+16+(j-1)*2);
      cursor+=rom.write(word+"\0",cursor,"ascii");
    }
  }
  p.commands=annotateConcurrentMessages(rom,p.commands);
  const table={...variableTable,rows:[...variableTable.rows,row(40,"PARTNER_TALK_KIND",3)]};
  return {p,rom,table};
}
const conditionalSample=(offset,phase=0,extra={})=>({actionId:"station",offset,phase,printed:true,textboxOpen:false,...extra});
test("CF selects every matching D0 in native order and skips other cases and defaults",()=>{
  const {p,table}=conditionalFixture();
  const r=simulate([p],{variableTable:table,initialState:{PARTNER_TALK_KIND:1},presentation:{
    messageResults:[conditionalSample(280,0,{textboxOpen:true,closeNotifiedPhase:1}),conditionalSample(328,2)]
  }});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>x.offset),[280,328]);
  assert.deepEqual(r.trace.find(x=>x.kind==="conditional-message-selection").selectedOffsets,[280,328]);
  assert.equal(r.presentationProjections[0].formatModeRaw,2);
  assert.equal(r.trace.find(x=>x.kind==="message-resume").phase,2);
  assert.equal(r.active,false);
});
test("CF no matching D0 executes consecutive D1 fallback records; absent state blocks",()=>{
  const {p,table}=conditionalFixture();
  const missing=simulate([p],{variableTable:table,presentation:{}});
  assert.equal(missing.boundary.reason,"missing-initial-variable");
  assert.equal(missing.boundary.variable,"PARTNER_TALK_KIND");
  const r=simulate([p],{variableTable:table,initialState:{PARTNER_TALK_KIND:9},presentation:{
    messageResults:[conditionalSample(352),conditionalSample(376)]
  }});
  assert.equal(r.status,"completed");
  assert.deepEqual(r.presentationProjections.map(x=>x.offset),[352,376]);
  assert.equal(r.trace.find(x=>x.kind==="conditional-message-selection").fallback,true);
});
test("CF never acknowledges unobserved messages or admits orphan conditional records",()=>{
  const {p,rom,table}=conditionalFixture();
  const r=simulate([p],{variableTable:table,initialState:{PARTNER_TALK_KIND:1},presentation:{}});
  assert.equal(r.boundary.reason,"requires-message-runtime");
  assert.equal(r.boundary.offset,280);
  assert.equal(simulate([p],{variableTable:table,initialState:{PARTNER_TALK_KIND:-1},presentation:{}}).boundary.reason,
    "unsupported-negative-message-discriminant");
  const orphan={...p,commands:annotateConcurrentMessages(rom,p.commands.slice(1))};
  assert.equal(simulate([orphan],{presentation:{}}).boundary.opcode,0xd0);
});
test("control-only text is structural evidence only and arbitrary programs cannot opt in through annotation",()=>{
  const rom=Buffer.alloc(8192),p=program([[0x33,0,-1,0,0,false],[0xef]]);
  rom[256]=0x33;rom.writeInt16LE(-1,258);rom.writeUInt32LE(0x08001000,268);
  for(let i=0;i<5;i++){if(i)rom.writeUInt16LE(i*2,272+(i-1)*2);rom[4096+i*2]=46;}
  assert.equal(readEuropeanMessageBlock(rom,256).status,"invalid-localized-block");
  const block=readEuropeanMessageBlock(rom,256,rom.length,{allowControlOnly:true});
  assert.equal(block.status,"validated-five-language-structural-block");
  assert.equal(block.translations.length,5);
  p.commands=annotateConcurrentMessages(rom,p.commands);
  assert.equal(simulate([p],{presentation:{}}).boundary.reason,"unverified-native-message");
  rom[4097]=46;
  assert.equal(readEuropeanMessageBlock(rom,256,rom.length,{allowControlOnly:true}).status,"invalid-localized-block");
});

function substationSelectionFixture(records=[[0x08,0,0,2],[0x0c,255,-1],[0xef]]){
  const sceneCatalog=buildGroundConcurrentSceneCatalog(fixture(),mapCatalog);
  const parent=program([[0x1e,1,0,2],[0xef]],{
    groundContext:{state:2,currentMapId:2,scriptMapId:2,group:0,sector:0},
    scriptScope:{group:0,sector:0}
  });
  const station=program(records).commands.map(c=>({...c,offset:c.offset+1024}));
  const options={variableTable,mapCatalog,sceneCatalog,
    stations:[{mapId:2,group:0,sector:1,commands:station}],
    initialState:{MAP_LOCAL:7,MAP_LOCAL_DOOR:Array(8).fill(1)}};
  return {parent,options};
}
test("opt-in same-map state-5 reset projects native writes and selection while preserving the parent",()=>{
  const {parent,options}=substationSelectionFixture();
  const control=simulate([parent],options);
  assert.equal(control.boundary.reason,"requires-map-selection-runtime");
  assert.equal(control.narrativeState.writes.length,0);
  const r=simulate([parent],{...options,projectSubstationSelections:true});
  assert.equal(r.status,"completed");
  const [reset,selection]=r.presentationProjections;
  assert.equal(reset.substationProjection,true);
  assert.equal(reset.entitiesNotExecuted,true);
  assert.equal(selection.substationProjection,true);
  assert.deepEqual([selection.group,selection.sector],[0,1]);
  assert.equal(selection.entities.lives[0].offset,4500);
  assert.deepEqual(r.narrativeState.values.MAP_LOCAL_DOOR,Array(8).fill(0));
  assert.equal(r.narrativeState.values.MAP_LOCAL,0);
  assert.equal(r.narrativeState.writes.length,4);
  assert.equal(r.trace.find(x=>x.kind==="restore-secondary").continuationOffset,280);
  assert.deepEqual(r.actors[0].scriptScope,{group:0,sector:0});
  assert.equal(r.actors[0].groundContext.state,2);
  assert.equal(r.actors.length,1);
  assert.equal(r.active,false);
});
test("state-5 projection does not manufacture a cue from an unexecuted entity",()=>{
  const {parent,options}=substationSelectionFixture([[0x08,0,0,2],[0x0c,255,-1],[0xe3,0,3],[0xef]]);
  const r=simulate([parent],{...options,projectSubstationSelections:true});
  assert.equal(r.status,"unresolved-cue-wait");
  assert.equal(r.actors[0].secondary.state,2);
  assert.equal(r.trace.some(x=>x.kind==="restore-secondary"),false);
  assert.equal(r.trace.flatMap(x=>x.delivered??[]).length,0);
});
test("state-5 projection rejects a different map, absent header and live concurrent entities before writes",()=>{
  const {parent,options}=substationSelectionFixture([[0x08,0,0,4],[0xef]]);
  const opts={...options,projectSubstationSelections:true,mapCatalog:[...mapCatalog,{mapId:4,placeId:4,headerOffset:4096}]};
  const cross=simulate([parent],opts);
  assert.equal(cross.boundary.reason,"requires-map-selection-runtime");
  assert.equal(cross.narrativeState.writes.length,0);
  const same=substationSelectionFixture();
  const missing=simulate([same.parent],{...same.options,sceneCatalog:[],projectSubstationSelections:true});
  assert.equal(missing.boundary.reason,"requires-map-selection-runtime");
  const entity=program([[0xf0]],{id:"actor",category:"lives"});
  const concurrent=simulate([same.parent,entity],{...same.options,projectSubstationSelections:true});
  assert.equal(concurrent.boundary.reason,"requires-map-selection-runtime");
  assert.equal(concurrent.narrativeState.writes.length,0);
});
