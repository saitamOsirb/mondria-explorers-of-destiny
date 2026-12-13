import test from "node:test";
import assert from "node:assert/strict";
import {matchesReunionSector,discoverPostRescueReunion} from "./ground-post-rescue-discovery.mjs";
const pos=(x,y)=>({xTiles:x,yTiles:y,xFlags:0,yFlags:2});
const sector=()=>({sector:0,lives:[[0,25,24,4],[34,29,24,4],[53,29,21,0],[54,25,21,0]].map(([kind,x,y,directionRaw])=>({kind,directionRaw,position:pos(x,y),scriptOffsets:[1200]})),
 effects:[{kind:0,position:pos(27,23)}],objects:[],events:[],stations:[{type:7,scriptOffset:1100,refOffset:1148}]});
const header=()=>({groups:[0,1,2,3].map(group=>({group,sectors:group===3?[sector()]:[]}))});
const table={profile:"B24P-split-town-and-base",commandStride:24,offset:0};
function fixture(){
 const rom=Buffer.alloc(2048);
 rom.writeUInt32LE(0x08000600,185*4);
 rom.writeUInt32LE(0x08000600,186*4);
 rom[1100]=8;rom.writeInt32LE(186,1104);rom[1124]=0xef;
 return rom;
}
test("reunion fingerprint checks raw actor identities, placement, direction and effect",()=>{
 assert.equal(matchesReunionSector(sector()),true);
 for(const mutate of [s=>s.lives[2].kind=12,s=>s.lives[0].directionRaw=0,s=>s.lives[3].position.xFlags=2,s=>s.effects=[],s=>s.stations[0].type=8]){
  const s=sector();mutate(s);assert.equal(matchesReunionSector(s),false);
 }
});
test("discovery groups native aliases and corroborates self-select without activating",()=>{
 const report=discoverPostRescueReunion(fixture(),table,{decode:()=>header()});
 assert.equal(report.status,"unique-placement-and-self-select-candidate");
 assert.equal(report.uniqueHeaders,1);
 assert.deepEqual(report.candidates[0].nativeMapIds,[185,186]);
 assert.deepEqual(report.candidates[0].selectedAliases,[186]);
 assert.equal(report.active,false);assert.equal(report.candidates[0].active,false);
});
test("ambiguous headers remain separate and invalid table fails closed",()=>{
 const rom=fixture();rom.writeUInt32LE(0x08000640,187*4);
 const report=discoverPostRescueReunion(rom,table,{decode:()=>header()});
 assert.equal(report.status,"ambiguous-placement-candidates");
 assert.equal(report.candidates.length,2);
 assert.equal(discoverPostRescueReunion(rom,{...table,commandStride:16}).status,"unverified-table");
});
test("missing and unreadable headers do not become candidates",()=>{
 const report=discoverPostRescueReunion(fixture(),table,{decode:()=>{throw Error("invalid");}});
 assert.equal(report.status,"no-reference-placement-match");
 assert.equal(report.unreadableHeaders,1);
 assert.deepEqual(report.candidates,[]);
});
