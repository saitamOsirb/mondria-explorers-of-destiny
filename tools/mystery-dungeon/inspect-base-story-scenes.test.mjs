import test from "node:test";
import assert from "node:assert/strict";
import {classifyBaseStoryStation,discoverBaseStoryStations} from "./inspect-base-story-scenes.mjs";
const c=(op,argByte=0,argShort=0,arg1=0,arg2=0)=>({op,argByte,argShort,arg1,arg2});
const formation=[c(0x3b,0x39,4),c(8,0,0,10),c(12,0,-1),c(0x44,0,0,1),c(0x22,1,30),c(0xe3,0,3),c(0x3b,0x39,1),c(0x48,0,120),c(0x23,1,60),c(0x26,1),c(0x2d,9,0,33),c(0x2d,9,1,34),c(0xdb,0,60),c(0x39),c(0x39),c(0x39),c(0x30),c(0xdb,0,1),c(0x25,1),c(0xef)];
const morning=[c(0xab,0,0,-1),...Array.from({length:4},()=>c(0xa6)),c(8,0,0,9),c(12,255,-1),c(0x44),c(0x22,1,30),c(0xe3,0,3),c(0x10),c(0xea,0,31,-1),c(0xef)];
test("matches base station semantics without fixed regional map or group IDs",()=>{
 assert.equal(classifyBaseStoryStation([c(0xf6),...formation])[0].status,"full-station-signature-candidate");
 assert.equal(classifyBaseStoryStation(morning)[0].name,"first-morning");
 assert.equal(classifyBaseStoryStation([c(12,0,-1),c(0xe3,0,3),c(0xaf,1,1),c(0xa9,0,3,3,6),c(4,0,30,1),c(0xef)])[0].name,"first-rescue-request");
 assert.deepEqual(classifyBaseStoryStation(formation.map((q,i)=>i===5?c(0xe3,0,6):q)),[]);
});
test("incomplete or regionally changed signatures remain prefix candidates",()=>{
 assert.equal(classifyBaseStoryStation(formation.slice(0,6),{complete:false})[0].status,"station-prefix-candidate");
 assert.equal(classifyBaseStoryStation([...formation.slice(0,-1),c(0xdb),c(0xef)])[0].status,"station-prefix-candidate");
 assert.deepEqual(classifyBaseStoryStation([c(12,255,-1),c(0xee)]),[]);
});
test("scans unique verified exterior headers and follows the morning's actual station operand",()=>{
 const rom=Buffer.alloc(2048);
 for(const id of [9,10,11])rom.writeUInt32LE(0x08000000+(id===9?400:800),id*4);
 const table={profile:"B24P-split-town-and-base",commandStride:24,offset:0,bindings:[{id:"TEAM_BASE_OUTSIDE_EU_VARIANT",nativeMapId:9,headerOffset:400},...[10,11].map(nativeMapId=>({id:"TEAM_BASE_OUTSIDE",nativeMapId,headerOffset:800}))]};
 const decode=(b,h)=>({groups:[{group:h===400?22:45,sectors:[{sector:0,stations:[{type:7,scriptOffset:h}]}]}]});
 const read=(b,ref)=>({status:"bounded",commands:ref.scriptOffset===400?morning:formation});
 const out=discoverBaseStoryStations(rom,table,{decode,read});
 assert.equal(out.uniqueHeaders,2);assert.equal(out.scannedStations,2);
 assert.deepEqual(out.candidates.map(c=>c.group),[22,45]);
 assert.deepEqual(out.targets.map(t=>[t.nativeMaps,t.groups]),[[[9],[22,31]],[[10],[45]]]);
 rom.writeUInt32LE(0,11*4);
 assert.throws(()=>discoverBaseStoryStations(rom,table,{decode,read}),/binding mismatch/);
});
