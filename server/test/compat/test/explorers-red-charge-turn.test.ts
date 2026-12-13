import test from "node:test";
import assert from "node:assert/strict";
import {executeRedChargeTurn,type RedChargeTurnInput} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-charge-turn.js";
import {executeRedMove} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {configuredRedMoveCatalog,type RedMoveCatalog,type RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import {RED_CHARGE_PROFILES} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-charge-rules.js";

const catalog:RedMoveCatalog={digest:"fixture",move(id){
 const p=RED_CHARGE_PROFILES.find(p=>p.moveId===id);if(!p)throw Error("fixture move");
 return {id,symbol:"MOVE_"+p.kind.toUpperCase().replaceAll("-","_"),nameKey:p.kind,effectKey:p.kind,basePP:p.basePp,basePower:12,type:"TYPE_NORMAL",targetingFlags:0x74,aiTargetingFlags:0,aiWeight:15,accuracy1:125,accuracy2:100,aiConditionRandomChance:75,numberOfChainedHits:1,rangeID:[60,100,151].includes(id)?"MOVE_RANGE_CUTS_CORNERS":"MOVE_RANGE_USER_2",critChance:0} satisfies RedMoveDefinition;
},learnset(){throw Error("unused");}};
function fixture(id=153):RedChargeTurnInput{
 return {catalog,slots:[{moveId:id,pp:1,maxPp:catalog.move(id).basePP}],slot:0,pending:null,eligible:true,interrupted:false,weather:"clear",terrain:{isGround:true,isNormalTerrain:true},
 floor:{dungeonId:"fixture",number:1,width:7,height:5,rows:["#######","#.....#","#.....#","#....>#","#######"],rooms:[{id:1,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:5,y:3}},
 actor:{x:2,y:2,level:5,teamMember:true,attack:20,specialAttack:20,defense:10,specialDefense:10,types:["TYPE_NORMAL","TYPE_NONE"]},dx:1,dy:0,
 targets:[{id:"front",x:3,y:2,hp:500,maxHp:500,level:5,teamMember:false,attack:20,specialAttack:20,defense:10,specialDefense:10,types:["TYPE_NORMAL","TYPE_NONE"]}],
 roll:kind=>kind==="variance"?8192:kind==="critical"?99:0};
}
function start(input:RedChargeTurnInput){
 const result=executeRedChargeTurn(input);assert.equal(result.kind,"started");if(result.kind!=="started")throw Error("expected charge");return result;
}
test("charge start spends one PP without target, damage or RNG and records its slot",()=>{
 const input={...fixture(),targets:[],roll:()=>{throw Error("unexpected roll");}};
 const r=start(input);assert.deepEqual(r.pending,{moveId:153,slot:0});assert.equal(r.execution.slots[0]?.pp,0);
 assert.deepEqual(r.execution.outcomes,[]);assert.equal(input.slots[0]?.pp,1);
});
test("next eligible dispatch releases saved move at zero PP through shared damage executor",()=>{
 const input=fixture();const s=start(input);
 const saved=JSON.parse(JSON.stringify(s.pending));
 const r=executeRedChargeTurn({...input,slot:3,pending:saved,slots:s.execution.slots});
 assert.equal(r.kind,"released");if(r.kind!=="released")throw Error("expected release");
 assert.equal(r.pending,null);assert.equal(r.execution.slots[0]?.pp,0);assert.ok(r.execution.targets[0]!.hp<500);assert.equal(r.execution.targets[0]?.redMoveHit,true);
 assert.deepEqual(r.execution,executeRedMove({...input,slots:s.execution.slots,chargeMode:"release",chargeWeather:"clear"}));
});
test("ineligible opportunities keep the state; interruption or changed slot cancels without rolling",()=>{
 const input=fixture();const s=start(input);
 const next={...input,pending:s.pending,slots:s.execution.slots,roll:()=>{throw Error("unexpected roll");}};
 assert.deepEqual(executeRedChargeTurn({...next,eligible:false,interrupted:true}),{kind:"skipped",pending:s.pending});
 assert.deepEqual(executeRedChargeTurn({...next,interrupted:true}),{kind:"cancelled",pending:null});
 assert.deepEqual(executeRedChargeTurn({...next,slots:fixture(8).slots}),{kind:"cancelled",pending:null});
});
test("release reacquires the current direction and clears even when no target remains",()=>{
 const input=fixture();const s=start(input);
 const r=executeRedChargeTurn({...input,pending:s.pending,slots:s.execution.slots,dx:-1,roll:()=>{throw Error("unexpected roll");}});
 assert.equal(r.kind,"released");if(r.kind!=="released")throw Error("expected release");
 assert.equal(r.pending,null);assert.deepEqual(r.execution.outcomes,[]);assert.equal(r.execution.targets[0]?.hp,500);
});
test("sunny SolarBeam dispatches immediately with one PP; rain release does less damage",()=>{
 const input=fixture(151);
 const sunny=executeRedChargeTurn({...input,weather:"sunny"});assert.equal(sunny.kind,"immediate");
 if(sunny.kind!=="immediate")throw Error("expected immediate");
 const s=start(input);const rain=executeRedChargeTurn({...input,weather:"rain",pending:s.pending,slots:s.execution.slots});
 assert.equal(rain.kind,"released");if(rain.kind!=="released")throw Error("expected release");
 assert.equal(sunny.execution.slots[0]?.pp,0);assert.equal(rain.execution.slots[0]?.pp,0);
 assert.ok(sunny.execution.targets[0]!.hp<rain.execution.targets[0]!.hp);
});
test("terrain gates Dig and Dive and ordinary executor remains disabled for charge moves",()=>{
 assert.deepEqual(executeRedChargeTurn(fixture(156)),{kind:"rejected",pending:null,reason:"invalid"});
 assert.equal(executeRedChargeTurn({...fixture(156),terrain:{isGround:false,isNormalTerrain:false}}).kind,"started");
 assert.equal(executeRedChargeTurn({...fixture(8),terrain:{isGround:true,isNormalTerrain:false}}).kind,"rejected");
 assert.deepEqual(executeRedMove(fixture()),{accepted:false,reason:"unsupported"});
});
test("Sky Attack and Bounce roll their original secondary effects only after damage",()=>{
 for(const [id,chance,status] of [[100,25,"flinch"],[205,30,"paralysis"]] as const){
  const input=fixture(id);const s=start(input);
  for(const n of [chance-1,chance]){
   const r=executeRedChargeTurn({...input,pending:s.pending,slots:s.execution.slots,roll:(kind,key,upper)=>kind==="secondary"?n:input.roll(kind,key,upper)});
   assert.equal(r.kind,"released");if(r.kind!=="released")throw Error("expected release");
   assert.equal(r.execution.outcomes.some(o=>o.kind==="status-applied"&&o.status===status),n<chance);
  }
 }
});
test("real extracted catalog accepts all nine profiles through charge start and release",()=>{
 const real=configuredRedMoveCatalog();if(!real)return; // same optional local catalog convention as existing tests
 for(const p of RED_CHARGE_PROFILES){
  const input={...fixture(p.moveId),catalog:real,terrain:{isGround:p.kind!=="diving",isNormalTerrain:p.kind!=="diving"}};
  const s=start(input);
  const r=executeRedChargeTurn({...input,pending:s.pending,slots:s.execution.slots});
  assert.equal(r.kind,"released",String(p.moveId));
 }
});
