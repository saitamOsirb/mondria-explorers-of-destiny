import test from "node:test";
import assert from "node:assert/strict";
import {redMultiplierChange,redMultiplierPolicy,redMultiplierFields,redMultiplyQ8} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-stat-multipliers.js";
import {redStagePolicy,redStageChange,redStageFields,redDefensiveStages} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-stat-effects.js";
import {executeRedMove,redSelfStagePatch,type RedMoveActor,type RedMoveTarget,type RedMoveRollKind} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {redAccuracyCheck,redCalculateDamage,redScaledStat} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-damage-rules.js";
import {chooseRedCompanionMove} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-companion-ai.js";
import type {RedMoveDefinition,RedMoveCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
const move=(id:number,symbol:string,basePP:number,effectKey:string,rangeID:string,basePower=2,type="TYPE_NORMAL",accuracy1=125,accuracy2=90):RedMoveDefinition=>({id,symbol,basePP,effectKey,rangeID,basePower,type,accuracy1,accuracy2,nameKey:symbol,aiWeight:10,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0,critChance:0});
const user="MOVE_RANGE_USER",front="MOVE_RANGE_FRONT_FOE",corner="MOVE_RANGE_CUTS_CORNERS_FOE";
const rows=[
 move(42,"MOVE_AURORA_BEAM",17,"MoveDescriptionAuroraBeam","MOVE_RANGE_STRAIGHT_LINE",8,"TYPE_ICE"),
 move(181,"MOVE_SWORDS_DANCE",17,"MoveDescriptionSwordsDance",user),
 move(319,"MOVE_CALM_MIND",19,"MoveDescriptionCalmMind",user),
 move(265,"MOVE_BULK_UP",22,"MoveDescriptionBulkUp",user),
 move(56,"MOVE_DOUBLE_TEAM",17,"MoveDescriptionBoostEvasion",user),
 move(33,"MOVE_FAKE_TEARS",22,"MoveDescriptionFakeTears",front,2,"TYPE_DARK",100),
 move(83,"MOVE_METAL_SOUND",17,"MoveDescriptionMetalSound",corner,2,"TYPE_STEEL",100),
 move(142,"MOVE_SAND_ATTACK",22,"MoveDescriptionLowerAccuracy",corner,2,"TYPE_GROUND",80),
 move(1,"MOVE_IRON_TAIL",10,"MoveDescriptionLowerDefenseChance",front,20,"TYPE_STEEL"),
 move(109,"MOVE_PSYCHIC",10,"MoveDescriptionLowerSpecialDefenseChance",front,18,"TYPE_PSYCHIC"),
 move(154,"MOVE_TACKLE",22,"MoveDescriptionDamage",front,7),
 move(11,"MOVE_CHARM",22,"MoveDescriptionCharm",front),
 move(27,"MOVE_SCREECH",22,"MoveDescriptionScreech",corner)
];
const catalog:RedMoveCatalog={digest:"stage-fixture",move(id){const m=rows.find(r=>r.id===id);if(!m)throw Error("unknown");return m;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:7,height:5,rows:["#######","#.....#","#.....#","#....>#","#######"],rooms:[{id:1,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:5,y:3}};
const actor:RedMoveActor={x:2,y:2,level:5,teamMember:true,attack:25,specialAttack:25,defense:20,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]};
const foe:RedMoveTarget={...actor,id:"foe",x:3,y:2,hp:500,maxHp:500,teamMember:false};
const rolls=(kind:RedMoveRollKind)=>kind==="variance"?8192:kind==="critical"?99:0;
const slots=(id:number)=>[{moveId:id,pp:catalog.move(id).basePP,maxPp:catalog.move(id).basePP}];
const request=(id:number)=>({catalog,floor,actor,dx:1,dy:0,slot:0,slots:slots(id),targets:[foe],roll:rolls});
test("stage changes are independent, neutral at ten, capped at zero and twenty, and reject malformed input",()=>{
 assert.deepEqual(redStageChange({},"attack",2),{stat:"attack",previous:10,next:12,patch:{attackStage:12}});
 assert.equal(redStageChange({specialDefenseStage:1},"specialDefense",-3).next,0);
 assert.equal(redStageChange({evasionStage:19},"evasion",2).next,20);
 assert.throws(()=>redStageChange({accuracyStage:21},"accuracy",-1));
 assert.throws(()=>redStageChange({},"attack",0));
 assert.deepEqual(redStageFields({attackStage:0,accuracyStage:10}),{attackStage:0,accuracyStage:10});
 assert.deepEqual(redDefensiveStages({attackStage:0,specialAttackStage:12,accuracyStage:10}),{accuracyStage:10});
 assert.equal(redStagePolicy(catalog.move(11)),undefined);
 assert.equal(redStagePolicy(catalog.move(27)),undefined);
 assert.equal(redStagePolicy({...catalog.move(181),rangeID:front}),undefined);
});
test("self boosts work without enemies and preserve independent physical and special stages",()=>{
 const first=executeRedMove({...request(181),targets:[],roll(){throw Error("self move does not roll");}});
 assert.ok(first.accepted);assert.equal(first.slots[0]?.pp,16);assert.deepEqual(redSelfStagePatch(first),{attackStage:12});
 assert.deepEqual(first.targets,[]);
 const second=executeRedMove({...request(319),actor:{...actor,attackStage:12,specialAttackStage:14}});
 assert.ok(second.accepted);assert.deepEqual(redSelfStagePatch(second),{specialAttackStage:15,specialDefenseStage:11});
 assert.equal(second.targets[0],foe);
 const third=executeRedMove({...request(265),actor:{...actor,attackStage:20,defenseStage:19}});
 assert.ok(third.accepted);assert.deepEqual(redSelfStagePatch(third),{attackStage:20,defenseStage:20});
});
test("Fake Tears and Metal Sound lower only special defense, with original distinct stage amounts",()=>{
 for(const [id,next] of [[33,8],[83,7]] as const){
  const result=executeRedMove({...request(id),targets:[{...foe,defenseStage:13}]});
  assert.ok(result.accepted);assert.equal(result.targets[0]?.specialDefenseStage,next);
  assert.equal(result.targets[0]?.defenseStage,13);assert.equal(result.targets[0]?.hp,500);
  assert.deepEqual(redSelfStagePatch(result),{});
 }
 const failed=executeRedMove({...request(142),roll(kind){return kind==="accuracy1"?99:rolls(kind);}});
 assert.ok(failed.accepted);assert.equal(failed.slots[0]?.pp,21);assert.equal(failed.targets[0],foe);
});
test("Iron Tail and Psychic use original distinct secondary probabilities after damage",()=>{
 for(const [id,chance,key] of [[1,30,"defenseStage"],[109,10,"specialDefenseStage"]] as const){
  for(const n of [chance-1,chance]){
   const result=executeRedMove({...request(id),roll(kind){return kind==="secondary"?n:rolls(kind);}});
   assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<500);
   assert.equal(result.targets[0]?.[key],n<chance?9:undefined);
  }
 }
});
test("persisted accuracy and evasion are consumed by the shared accuracy formula",()=>{
 const lowered=executeRedMove(request(142));assert.ok(lowered.accepted);
 const boosted=executeRedMove(request(56));assert.ok(boosted.accepted);
 const a={...actor,accuracyStage:lowered.targets[0]!.accuracyStage!},t={...foe,...redSelfStagePatch(boosted)};
 const threshold=redAccuracyCheck({accuracy:90,accuracyStage:a.accuracyStage,evasionStage:t.evasionStage!,roll:0}).threshold;
 assert.ok(threshold<90);
 const result=executeRedMove({...request(154),actor:a,targets:[t],roll(kind){return kind==="accuracy2"?threshold:rolls(kind);}});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.hp,500);assert.equal(result.outcomes[0]?.kind,"miss");
});
test("AI accepts useful self buffs and debuffs but refuses capped stages and protected targets",()=>{
 const input={catalog,floor,actor,targets:[foe],slots:slots(181),allies:[],protectedIds:[],waterSport:false,roll:()=>0};
 assert.equal(chooseRedCompanionMove(input)?.plan.effect,"self-stage");
 assert.equal(chooseRedCompanionMove({...input,actor:{...actor,attackStage:20}}),undefined);
 assert.equal(chooseRedCompanionMove({...input,targets:[]}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(33),targets:[{...foe,specialDefenseStage:0}]}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(33),protectedIds:["foe"]}),undefined);
});
test("special defense reduction changes special damage and leaves physical damage unchanged",()=>{
 const result=executeRedMove(request(33));assert.ok(result.accepted);
 const damage=(target:RedMoveTarget,moveType:"TYPE_NORMAL"|"TYPE_PSYCHIC")=>redCalculateDamage({attacker:actor,target,moveType,power:18,critChance:0,critRoll:99,varianceRoll:8192}).damage;
 assert.ok(damage(result.targets[0]!,"TYPE_PSYCHIC")>damage(foe,"TYPE_PSYCHIC"));
 assert.equal(damage(result.targets[0]!,"TYPE_NORMAL"),damage(foe,"TYPE_NORMAL"));
});

test("direct Q8 multipliers stack independently of stages and clamp at the original bounds",()=>{
 let state={attackMultiplierQ8:256,defenseMultiplierQ8:256};
 for(const expected of [128,64,32,16,8,4,2,2]){
  const change=redMultiplierChange(state,"attack",128);
  assert.equal(change.next,expected);state={...state,...change.patch};
 }
 assert.equal(state.defenseMultiplierQ8,256);
 assert.equal(redMultiplierChange({},"defense",64).next,64);
 assert.equal(redMultiplierChange({defenseMultiplierQ8:64},"defense",64).next,16);
 assert.equal(redMultiplyQ8(3,128),2);
 assert.equal(redMultiplierChange({attackMultiplierQ8:25597},"attack",512).next,25597);
 assert.throws(()=>redMultiplierChange({attackMultiplierQ8:0},"attack",128));
 assert.deepEqual(redMultiplierFields({attackMultiplierQ8:2}),{attackMultiplierQ8:2});
 assert.equal(redMultiplierPolicy({...catalog.move(11),rangeID:user}),undefined);
});
test("Charm and Screech preserve stage levels and do not deal damage",()=>{
 const first=executeRedMove({...request(11),targets:[{...foe,attackStage:14}]});assert.ok(first.accepted);
 assert.equal(first.targets[0]?.attackMultiplierQ8,128);assert.equal(first.targets[0]?.attackStage,14);
 assert.equal(first.targets[0]?.hp,500);assert.equal(first.slots[0]?.pp,21);
 const second=executeRedMove({...request(27),targets:first.targets});assert.ok(second.accepted);
 assert.equal(second.targets[0]?.defenseMultiplierQ8,64);assert.equal(second.targets[0]?.attackMultiplierQ8,128);
 assert.deepEqual(second.outcomes,[{kind:"multiplier-change",targetId:"foe",stat:"defense",previousQ8:256,nextQ8:64}]);
});
test("Aurora Beam is a ten-tile projectile and applies a 60 percent direct attack reduction after damage",()=>{
 for(const n of [59,60]){
  const result=executeRedMove({...request(42),targets:[{...foe,x:5}],roll(kind){return kind==="secondary"?n:rolls(kind);}});
  assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<500);
  assert.equal(result.targets[0]?.attackMultiplierQ8,n===59?128:undefined);assert.equal(result.slots[0]?.pp,16);
 }
 const miss=executeRedMove({...request(42),roll(kind){if(kind==="secondary")throw Error("unexpected secondary");return kind==="accuracy2"?99:rolls(kind);}});
 assert.ok(miss.accepted);assert.equal(miss.targets[0],foe);
});
test("damage uses Q8 stage and multiplier before truncating and preserves physical special split",()=>{
 assert.equal(redScaledStat(39,"attack",11,128),25);
 assert.equal(redScaledStat(20,"defense",10,64),5);
 const baseline={attacker:{...actor,attack:80},target:{...foe,defense:20},moveType:"TYPE_NORMAL" as const,power:7,critChance:0,critRoll:99,varianceRoll:8192};
 const normal=redCalculateDamage(baseline);
 const weaker=redCalculateDamage({...baseline,attacker:{...baseline.attacker,attackMultiplierQ8:128}});
 assert.equal(weaker.attack,43);assert.ok(weaker.damage<normal.damage);
 const exposed=redCalculateDamage({...baseline,target:{...baseline.target,defenseMultiplierQ8:64}});
 assert.equal(exposed.defense,5);assert.ok(exposed.damage>normal.damage);
 const special={...baseline,moveType:"TYPE_PSYCHIC" as const};
 assert.deepEqual(redCalculateDamage({...special,attacker:{...baseline.attacker,attackMultiplierQ8:128},target:{...baseline.target,defenseMultiplierQ8:64}}),redCalculateDamage(special));
});
test("AI rejects redundant direct multiplier drops at the original minimum",()=>{
 const input={catalog,floor,actor,targets:[foe],slots:slots(11),allies:[],protectedIds:[],waterSport:false,roll:()=>0};
 assert.equal(chooseRedCompanionMove(input)?.plan.effect,"target-multiplier");
 assert.equal(chooseRedCompanionMove({...input,targets:[{...foe,attackMultiplierQ8:2}]}),undefined);
});
