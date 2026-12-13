import test from "node:test";
import assert from "node:assert/strict";
import {redChainKind,redChainCount,redChainModifierQ8} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-multi-hit.js";
import {executeRedMove,type RedMoveActor,type RedMoveTarget,type RedMoveRollKind} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {redCalculateDamage} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-damage-rules.js";
import type {RedMoveCatalog,RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
const move=(id:number,symbol:string,effectKey:string,rangeID:string,numberOfChainedHits:number,basePP:number,basePower:number,type="TYPE_NORMAL"):RedMoveDefinition=>({id,symbol,effectKey,rangeID,numberOfChainedHits,basePP,basePower,type,nameKey:symbol,accuracy1:125,accuracy2:78,critChance:0,aiWeight:10,aiConditionRandomChance:75,targetingFlags:0,aiTargetingFlags:0});
const rows=[
 move(312,"MOVE_FURY_SWIPES","MoveDescriptionMultiHit","MOVE_RANGE_FRONT_FOE",0,19,4),
 move(163,"MOVE_BULLET_SEED","MoveDescriptionMultiHitDistance","MOVE_RANGE_STRAIGHT_LINE",0,10,10,"TYPE_GRASS"),
 move(222,"MOVE_DOUBLE_KICK","MoveDescriptionHitTwice","MOVE_RANGE_FRONT_FOE",2,14,6,"TYPE_FIGHTING"),
 move(210,"MOVE_TRIPLE_KICK","MoveDescriptionTripleKick","MOVE_RANGE_FRONT_FOE",3,15,8,"TYPE_FIGHTING"),
 move(105,"MOVE_ROLLOUT","MoveDescriptionMultiHitUntilMiss","MOVE_RANGE_FRONT_FOE",5,14,1,"TYPE_ROCK"),
 move(2,"MOVE_ICE_BALL","MoveDescriptionMultiHitUntilMiss","MOVE_RANGE_CUTS_CORNERS_FOE",5,15,1,"TYPE_ICE"),
 move(164,"MOVE_TWINEEDLE","MoveDescriptionTwineedle","MOVE_RANGE_STRAIGHT_LINE",2,15,6,"TYPE_BUG")
];
const catalog:RedMoveCatalog={digest:"multi-hit-fixture",move(id){const m=rows.find(r=>r.id===id);if(!m)throw Error("unknown");return m;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:15,height:5,rows:["###############","#.............#","#.............#","#............>#","###############"],rooms:[{id:1,x:1,y:1,width:13,height:3}],spawn:{x:1,y:2},stairs:{x:13,y:3}};
const actor:RedMoveActor={x:1,y:2,level:5,teamMember:true,attack:20,specialAttack:10,defense:10,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]};
const target=(id:string,x:number,hp=500):RedMoveTarget=>({...actor,id,x,hp,maxHp:500,teamMember:false});
const front=target("front",2);
const rolls=(kind:RedMoveRollKind)=>kind==="variance"?8192:kind==="critical"?99:0;
const request=(id:number)=>({catalog,floor,actor,dx:1,dy:0,slot:0,slots:[{moveId:id,pp:catalog.move(id).basePP,maxPp:catalog.move(id).basePP}],targets:[front],roll:rolls});
const hits=(outcomes:readonly import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js").RedMoveOutcome[])=>outcomes.flatMap(o=>o.kind==="damage"?[o.damage]:[]);
const index=(key:string)=>JSON.parse(key)[1];
test("original chain counts are uniform 2..5, fixed counts avoid random sampling, malformed definitions are rejected",()=>{
 assert.deepEqual([0,1,2,3].map(n=>redChainCount("random",()=>n)),[2,3,4,5]);
 assert.throws(()=>redChainCount("random",()=>4));
 for(const [kind,n] of [["double",2],["twineedle",2],["triple-kick",3],["rolling",5]] as const)assert.equal(redChainCount(kind,()=>{throw Error("unexpected roll");}),n);
 assert.equal(redChainKind({...catalog.move(312),numberOfChainedHits:3}),undefined);
 assert.equal(redChainKind({...catalog.move(312),effectKey:"wrong"}),undefined);
 assert.equal(redChainKind({...catalog.move(312),symbol:"MOVE_OUTRAGE"}),undefined);
});
test("five-hit random chain spends one PP, uses independent deterministic roll keys and leaves input immutable",()=>{
 const calls:string[]=[];
 const input=request(312);
 const result=executeRedMove({...input,roll(kind,key){if(kind==="chain-count")return 3;if(kind==="accuracy2")calls.push(key);return rolls(kind);}});
 assert.ok(result.accepted);assert.equal(result.slots[0]?.pp,18);assert.equal(input.slots[0]?.pp,19);assert.equal(front.hp,500);
 assert.equal(hits(result.outcomes).length,5);assert.equal(new Set(calls).size,5);
 assert.equal(result.targets[0]?.hp,500-hits(result.outcomes).reduce((a,b)=>a+b,0));
 assert.equal(result.targets[0]?.redMoveHit,true);
});
test("ordinary double and random chains continue after a miss with separate rolls",()=>{
 for(const id of [222,312]){
  const result=executeRedMove({...request(id),roll(kind,key){if(kind==="chain-count")return 0;if(kind==="accuracy2"&&index(key)===0)return 99;return rolls(kind);}});
  assert.ok(result.accepted);assert.equal(result.outcomes.length,2);assert.equal(result.outcomes[0]?.kind,"miss");assert.equal(result.outcomes[1]?.kind,"damage");
 }
});
test("Triple Kick uses original 1x,2x,3x damage modifiers, not increasing base power",()=>{
 const input=request(210),m=catalog.move(210);
 const result=executeRedMove(input);assert.ok(result.accepted);
 const modifiers=[256,512,768];
 assert.deepEqual(modifiers.map((_,i)=>redChainModifierQ8("triple-kick",i)),modifiers);
 const expected=modifiers.map(moveModifierQ8=>redCalculateDamage({attacker:actor,target:front,moveType:"TYPE_FIGHTING",power:m.basePower,critChance:0,critRoll:99,varianceRoll:8192,moveModifierQ8}).damage);
 assert.deepEqual(hits(result.outcomes),expected);assert.equal(result.slots[0]?.pp,14);
});
test("Rollout and Ice Ball increase damage by half steps and stop at the first miss",()=>{
 assert.deepEqual([0,1,2,3,4].map(i=>redChainModifierQ8("rolling",i)),[256,384,512,640,768]);
 for(const id of [105,2]){
  const result=executeRedMove({...request(id),roll(kind,key){if(kind==="accuracy2"&&index(key)===1)return 99;return rolls(kind);}});
  assert.ok(result.accepted);assert.deepEqual(result.outcomes.map(o=>o.kind),["damage","miss"]);assert.equal(result.slots[0]?.pp,catalog.move(id).basePP-1);
 }
});
test("chain stops when its original target faints, no overkill or spillover to protected bodies",()=>{
 const first=target("first",2,1),second=target("second",3);
 const result=executeRedMove({...request(163),targets:[first,second],roll(kind){return kind==="chain-count"?3:rolls(kind);}});
 assert.ok(result.accepted);assert.deepEqual(hits(result.outcomes),[1]);assert.equal(result.targets[0]?.hp,0);assert.equal(result.targets[1],second);
});
test("Bullet Seed reaches ten tiles, but walls and allies block the initial acquisition without PP",()=>{
 const far=target("far",11),input={...request(163),targets:[far]};
 const result=executeRedMove(input);assert.ok(result.accepted);assert.equal(hits(result.outcomes).length,2);
 assert.deepEqual(executeRedMove({...input,allies:[{x:5,y:2}]}),{accepted:false,reason:"no-target"});
 const wall={...floor,rows:floor.rows.map((r,i)=>i===2?r.slice(0,5)+"#"+r.slice(6):r)};
 assert.deepEqual(executeRedMove({...input,floor:wall}),{accepted:false,reason:"no-target"});
});
test("Twineedle rolls 20 percent poison on second dispatch after either strike lands",()=>{
 for(const n of [19,20]){
  const result=executeRedMove({...request(164),roll(kind,key){if(kind==="accuracy2"&&index(key)===1)return 99;if(kind==="secondary")return n;return rolls(kind);}});
  assert.ok(result.accepted);assert.equal(hits(result.outcomes).length,1);assert.equal(result.targets[0]?.residualStatus,n===19?"poison":undefined);
 }
 const allMiss=executeRedMove({...request(164),roll(kind){if(kind==="accuracy2")return 99;if(kind==="secondary")throw Error("unexpected poison");return rolls(kind);}});
 assert.ok(allMiss.accepted);assert.equal(allMiss.targets[0]?.hp,500);assert.equal(allMiss.targets[0]?.residualStatus,undefined);
 const immune=executeRedMove({...request(164),targets:[{...front,types:["TYPE_STEEL","TYPE_NONE"]}]});
 assert.ok(immune.accepted);assert.equal(immune.targets[0]?.residualStatus,undefined);
});
