import test from "node:test";
import assert from "node:assert/strict";
import {redCalculateDamage,redAccuracyCheck,redIsPhysical,redLowerStage,redStageMultiplierQ8,redTypeEffect,type RedDamageActor,type RedDamageInput} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-damage-rules.js";
const actor:RedDamageActor={level:5,teamMember:true,attack:20,specialAttack:10,defense:10,specialDefense:20,types:["TYPE_GRASS","TYPE_NONE"]};
const target:RedDamageActor={...actor,teamMember:false,types:["TYPE_NORMAL","TYPE_NONE"]};
const input:RedDamageInput={attacker:actor,target,moveType:"TYPE_NORMAL",power:7,critChance:12,critRoll:99,varianceRoll:8192};

test("source Q8 stages: neutral, distinct drops, and limits",()=>{
 for(const kind of ["attack","defense","accuracy","evasion"] as const)assert.equal(redStageMultiplierQ8(kind,10),256);
 assert.equal(redStageMultiplierQ8("attack",9),179);
 assert.equal(redStageMultiplierQ8("defense",9),222);
 assert.equal(redStageMultiplierQ8("attack",0),64);
 assert.equal(redStageMultiplierQ8("defense",20),512);
 assert.equal(redLowerStage(10),9);assert.equal(redLowerStage(0),0);
 assert.equal(redLowerStage(1,3),0);
 assert.throws(()=>redLowerStage(21));assert.throws(()=>redStageMultiplierQ8("attack",-1));
});
test("original fixed-point reference calculation and variance bounds",()=>{
 const result=redCalculateDamage(input);
 assert.equal(result.baseQ16,813029);assert.equal(result.attack,27);assert.equal(result.defense,10);
 assert.equal(result.damage,12);assert.equal(result.critical,false);
 assert.equal(redCalculateDamage({...input,varianceRoll:0}).damage,11);
 assert.equal(redCalculateDamage({...input,varianceRoll:16383}).damage,14);
});
test("team level and enemy raw attack terms differ; ordinary enemies cannot crit",()=>{
 const enemy={...actor,teamMember:false};
 assert.equal(redCalculateDamage({...input,attacker:enemy,critRoll:0}).damage,21);
 assert.equal(redCalculateDamage({...input,attacker:enemy,critRoll:0}).critical,false);
 assert.equal(redCalculateDamage({...input,attacker:{...enemy,level:99}}).damage,21);
});
test("stage reduction changes effective attack before damage",()=>{
 const result=redCalculateDamage({...input,attacker:{...actor,attackStage:redLowerStage(10)}});
 assert.equal(result.attack,18);assert.equal(result.damage,10);
 assert.ok(redCalculateDamage({...input,target:{...target,defenseStage:9}}).damage>12);
});
test("STAB and ordinary team critical multiply by 1.5",()=>{
 const attacker:RedDamageActor={...actor,types:["TYPE_NORMAL","TYPE_NONE"]};
 assert.equal(redCalculateDamage({...input,attacker}).damage,19);
 const crit=redCalculateDamage({...input,attacker,critRoll:11});
 assert.equal(crit.damage,28);assert.equal(crit.critical,true);
 assert.equal(redCalculateDamage({...input,attacker,critRoll:12}).critical,false);
});
test("original physical/special split and TYPE_NONE regular attack",()=>{
 assert.equal(redIsPhysical("TYPE_NORMAL"),true);
 assert.equal(redIsPhysical("TYPE_NONE"),true);
 assert.equal(redIsPhysical("TYPE_GRASS"),false);
 assert.equal(redIsPhysical("TYPE_GHOST"),true);
 const result=redCalculateDamage({...input,moveType:"TYPE_GRASS"});
 assert.equal(result.attack,17);assert.equal(result.defense,20);assert.equal(result.physical,false);
 assert.equal(redCalculateDamage({...input,moveType:"TYPE_NONE"}).stab,false);
});
test("original type chart uses 0.5 for immunity, Q16 resistance, and dual type multiplication",()=>{
 assert.deepEqual(redTypeEffect("TYPE_ELECTRIC",["TYPE_GROUND","TYPE_NONE"]),{effectiveness:0,multiplierQ16:32768});
 assert.deepEqual(redTypeEffect("TYPE_FIRE",["TYPE_WATER","TYPE_NONE"]),{effectiveness:1,multiplierQ16:58982});
 assert.deepEqual(redTypeEffect("TYPE_GRASS",["TYPE_WATER","TYPE_GROUND"]),{effectiveness:3,multiplierQ16:147456});
 assert.deepEqual(redTypeEffect("TYPE_NORMAL",["TYPE_GHOST","TYPE_NONE"]),{effectiveness:0,multiplierQ16:32768});
 assert.deepEqual(redTypeEffect("TYPE_NORMAL",["TYPE_GHOST","TYPE_NONE"],true),{effectiveness:2,multiplierQ16:65536});
});
test("base damage clamps before modifiers, not afterward",()=>{
 assert.equal(redCalculateDamage({...input,power:0,attacker:{...actor,attack:10,level:1},target:{...target,defense:255}}).baseQ16,65536);
 const high=redCalculateDamage({...input,power:200,attacker:{...actor,attack:155,attackStage:20,level:100},target:{...target,defense:0}});
 assert.equal(high.baseQ16,999*65536);
 assert.equal(high.damage,999);
});
test("accuracy truncates each stage, strict roll comparison and guaranteed accuracy",()=>{
 const check={accuracy:95,accuracyStage:9,evasionStage:11,roll:58};
 assert.deepEqual(redAccuracyCheck(check),{hit:true,threshold:59});
 assert.deepEqual(redAccuracyCheck({...check,roll:59}),{hit:false,threshold:59});
 assert.deepEqual(redAccuracyCheck({...check,targetExposed:true}),{hit:true,threshold:75});
 assert.equal(redAccuracyCheck({accuracy:125,accuracyStage:0,evasionStage:20,roll:99}).hit,true);
 assert.equal(redAccuracyCheck({accuracy:100,accuracyStage:0,evasionStage:20,roll:99}).hit,false);
});
test("malformed authoritative inputs are rejected",()=>{
 assert.throws(()=>redCalculateDamage({...input,varianceRoll:16384}));
 assert.throws(()=>redCalculateDamage({...input,critRoll:-1}));
 assert.throws(()=>redCalculateDamage({...input,attacker:{...actor,attack:256}}));
 assert.throws(()=>redAccuracyCheck({accuracy:100,accuracyStage:10,evasionStage:21,roll:0}));
});

test("Water Sport halves fire damage but leaves other types unchanged",()=>{
 const fire={...input,moveType:"TYPE_FIRE" as const,attacker:{...actor,specialAttack:40},target:{...target,specialDefense:5}};
 const normal=redCalculateDamage(fire).damage,wet=redCalculateDamage({...fire,waterSport:true}).damage;
 assert.ok(normal>2);assert.ok(Math.abs(normal-2*wet)<=1);
 assert.deepEqual(redCalculateDamage({...input,waterSport:true}),redCalculateDamage(input));
});
