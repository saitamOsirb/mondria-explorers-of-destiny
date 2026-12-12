import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {executeRedMove,redMoveHealing,type RedMoveActor,type RedMoveTarget,type RedMoveRollKind} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {parseRedMoveCatalog,type RedMoveCatalog,type RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";

const row=(id:number,symbol:string,effectKey:string,rangeID:string,basePP:number,basePower:number,accuracy2:number):RedMoveDefinition=>({
 id,symbol,effectKey,rangeID,basePP,basePower,accuracy2,accuracy1:100,type:"TYPE_NORMAL",nameKey:symbol,
 aiWeight:10,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0,critChance:12
});
const rows=[
 {...row(57,"MOVE_GUST","MoveDescriptionGust","MOVE_RANGE_FRONT_FOE",19,4,100),type:"TYPE_FLYING"},
 {...row(162,"MOVE_TWISTER","MoveDescriptionTwister","MOVE_RANGE_FRONT_FOE",15,8,100),type:"TYPE_DRAGON"},
 {...row(64,"MOVE_THUNDER","MoveDescriptionThunder","MOVE_RANGE_FRONT_FOE",9,24,100),type:"TYPE_ELECTRIC"},
 {...row(136,"MOVE_SKY_UPPERCUT","MoveDescriptionSkyUppercut","MOVE_RANGE_FRONT_FOE",12,16,100),type:"TYPE_FIGHTING"},
 {...row(219,"MOVE_SURF","MoveDescriptionSurf","MOVE_RANGE_FRONT_FOE",11,18,100),type:"TYPE_WATER"},
 {...row(32,"MOVE_WHIRLPOOL","MoveDescriptionWhirlpool","MOVE_RANGE_FRONT_FOE",17,2,100),type:"TYPE_WATER"},
 {...row(63,"MOVE_BITE","MoveDescriptionCringe","MOVE_RANGE_FRONT_FOE",19,7,90),type:"TYPE_DARK"},
 row(226,"MOVE_FAKE_OUT","MoveDescriptionFakeOut","MOVE_RANGE_TWO_TILES_FOE",17,8,88),
 row(125,"MOVE_BIND","MoveDescriptionConstriction","MOVE_RANGE_FRONT_FOE",17,4,78),
 {...row(291,"MOVE_FIRE_SPIN","MoveDescriptionFireSpin","MOVE_RANGE_FRONT_FOE",19,4,73),type:"TYPE_FIRE"},
 {...row(135,"MOVE_ABSORB","MoveDescriptionDrain","MOVE_RANGE_FRONT_FOE",18,1,88),type:"TYPE_GRASS"},
 {...row(13,"MOVE_CONFUSE_RAY","MoveDescriptionConfuseRay","MOVE_RANGE_FRONT_FOE",13,2,100),type:"TYPE_GHOST"},
 {...row(107,"MOVE_PSYBEAM","MoveDescriptionConfuseChanceDistance","MOVE_RANGE_STRAIGHT_LINE",17,12,84),type:"TYPE_PSYCHIC"},
 {...row(345,"MOVE_ICE_BEAM","MoveDescriptionIceBeam","MOVE_RANGE_STRAIGHT_LINE",8,15,88),type:"TYPE_ICE"},
 {...row(197,"MOVE_TOXIC","MoveDescriptionToxic","MOVE_RANGE_FRONT_FOE",12,2,90),type:"TYPE_POISON"},
 {...row(198,"MOVE_POISON_FANG","MoveDescriptionPoisonFang","MOVE_RANGE_FRONT_FOE",15,10,88),type:"TYPE_POISON"},
 {...row(101,"MOVE_POWDER_SNOW","MoveDescriptionFreezeChanceRoom","MOVE_RANGE_ROOM_FOES",17,4,90),type:"TYPE_ICE"},
 {...row(344,"MOVE_ICE_PUNCH","MoveDescriptionFreezeChanceRoom","MOVE_RANGE_FRONT_FOE",12,14,88),type:"TYPE_ICE"},
 {...row(262,"MOVE_EMBER","MoveDescriptionBurnChance","MOVE_RANGE_CUTS_CORNERS_FOE",18,7,100),type:"TYPE_FIRE"},
 {...row(199,"MOVE_POISONPOWDER","MoveDescriptionPoison","MOVE_RANGE_FRONT_FOE",22,2,100),type:"TYPE_POISON"},
 {...row(200,"MOVE_POISON_STING","MoveDescriptionPoisonChance","MOVE_RANGE_CUTS_CORNERS_FOE",19,3,100),type:"TYPE_POISON"},
 {...row(147,"MOVE_SMOG","MoveDescriptionPoisonChance","MOVE_RANGE_FRONT_FOE",17,4,100),type:"TYPE_POISON"},
 {...row(231,"MOVE_SLEEP_POWDER","MoveDescriptionSleepPowder","MOVE_RANGE_ONE_TILE_FOE",19,2,100),type:"TYPE_GRASS"},
 row(154,"MOVE_TACKLE","MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE",22,7,95),
 row(217,"MOVE_GROWL","MoveDescriptionGrowl","MOVE_RANGE_ROOM_FOES",20,2,100),
 row(122,"MOVE_TAIL_WHIP","MoveDescriptionLowerDefense","MOVE_RANGE_FRONT_FOE",22,2,100),
 {...row(92,"MOVE_LOW_KICK","MoveDescriptionLowKick","MOVE_RANGE_FRONT_FOE",22,7,90),type:"TYPE_FIGHTING"},
 {...row(307,"MOVE_WATER_SPORT","MoveDescriptionWaterSport","MOVE_RANGE_FLOOR_POKEMON",19,2,100),type:"TYPE_WATER"},
 row(185,"MOVE_HELPING_HAND","MoveDescriptionHelpingHand","MOVE_RANGE_ROOM_ONLY",17,2,100),
 {...row(188,"MOVE_THUNDERSHOCK","MoveDescriptionParalyzeChance","MOVE_RANGE_FRONT_FOE",17,1,88),type:"TYPE_ELECTRIC"},
 {...row(192,"MOVE_THUNDER_WAVE","MoveDescriptionParalyze","MOVE_RANGE_FRONT_FOE",17,2,100),type:"TYPE_ELECTRIC"}
];
const catalog:RedMoveCatalog={digest:"fixture",move(id){const r=rows.find(row=>row.id===id);if(!r)throw Error("unknown");return r;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:7,height:5,
 rows:["#######","#.....#","#.....#","#....>#","#######"],
 rooms:[{id:1,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:5,y:3}};
const actor:RedMoveActor={x:2,y:2,level:5,teamMember:true,attack:20,specialAttack:10,defense:10,specialDefense:20,types:["TYPE_GRASS","TYPE_NONE"]};
const target=(id:string,x:number,y:number,hp=30):RedMoveTarget=>({
 id,x,y,hp,maxHp:30,level:5,teamMember:false,attack:20,specialAttack:10,defense:10,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]
});
const front=target("front",3,2),rear=target("rear",1,3);
const rolls=(kind:RedMoveRollKind)=>kind==="variance"?8192:kind==="critical"?99:0;
const slots=(...ids:number[])=>ids.map(moveId=>({moveId,pp:catalog.move(moveId).basePP,maxPp:catalog.move(moveId).basePP}));
const fixture={catalog,floor,actor,dx:1,dy:0,slot:0,targets:[front,rear],roll:rolls};

test("damage resolver applies original fixed-point damage, spends one PP and marks landed damage",()=>{
 const moves=slots(154,217);
 const result=executeRedMove({...fixture,slots:moves});
 assert.ok(result.accepted);
 assert.equal(result.targets[0]?.hp,18);
 assert.equal(result.targets[0]?.redMoveHit,true);
 assert.equal(result.targets[1],rear);
 assert.deepEqual(result.outcomes,[{kind:"damage",targetId:"front",damage:12,critical:false,effectiveness:2}]);
 assert.deepEqual(result.slots.map(s=>s.pp),[21,20]);
 assert.equal(front.hp,30);assert.equal(moves[0]?.pp,22);
});
test("damage is capped at remaining HP and target stays at zero",()=>{
 const result=executeRedMove({...fixture,slots:slots(154),targets:[target("front",3,2,2)]});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.hp,0);
 assert.equal(result.outcomes[0]?.kind,"damage");
 if(result.outcomes[0]?.kind==="damage")assert.equal(result.outcomes[0].damage,2);
});
test("first accuracy miss consumes one PP without HP change or damage rolls",()=>{
 const seen:RedMoveRollKind[]=[];
 const result=executeRedMove({...fixture,actor:{...actor,accuracyStage:9},slots:slots(154),roll(kind){seen.push(kind);return 99;}});
 assert.ok(result.accepted);assert.deepEqual(seen,["accuracy1"]);
 assert.deepEqual(result.outcomes,[{kind:"miss",targetId:"front",check:1}]);
 assert.equal(result.targets[0],front);assert.equal(result.slots[0]?.pp,21);
});
test("second accuracy check occurs after damage rolls and a miss still spends PP",()=>{
 const seen:RedMoveRollKind[]=[];
 const result=executeRedMove({...fixture,slots:slots(154),roll(kind){seen.push(kind);return kind==="accuracy2"?95:rolls(kind);}});
 assert.ok(result.accepted);assert.deepEqual(seen,["accuracy1","critical","variance","accuracy2"]);
 assert.deepEqual(result.outcomes,[{kind:"miss",targetId:"front",check:2}]);
 assert.equal(result.targets[0]?.hp,30);assert.equal(result.targets[0]?.redMoveHit,undefined);
 assert.equal(result.slots[0]?.pp,21);
});
test("Growl changes physical attack on each target and spends only one PP for the room",()=>{
 const seen:RedMoveRollKind[]=[];
 const result=executeRedMove({...fixture,slots:slots(217),roll(kind){seen.push(kind);return 0;}});
 assert.ok(result.accepted);assert.deepEqual(seen,["accuracy1","accuracy1"]);
 assert.deepEqual(result.targets.map(t=>[t.hp,t.attackStage,t.redMoveHit]),[[30,9,undefined],[30,9,undefined]]);
 assert.deepEqual(result.outcomes.map(o=>o.kind),["stat-change","stat-change"]);
 assert.equal(result.slots[0]?.pp,19);
 assert.equal(front.attackStage,undefined);
});
test("per-target accuracy allows a partial room effect",()=>{
 const result=executeRedMove({...fixture,actor:{...actor,accuracyStage:9},slots:slots(217),roll(_kind,id){return id==="front"?0:99;}});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.attackStage,9);
 assert.equal(result.targets[1]?.attackStage,undefined);assert.equal(result.slots[0]?.pp,19);
});
test("Tail Whip changes defense only; the next damage action uses the changed stage",()=>{
 const moves=slots(122,154);
 const first=executeRedMove({...fixture,slots:moves});
 assert.ok(first.accepted);assert.equal(first.targets[0]?.defenseStage,9);assert.equal(first.targets[0]?.hp,30);
 const second=executeRedMove({...fixture,slot:1,slots:first.slots,targets:first.targets});
 assert.ok(second.accepted);assert.ok(second.targets[0]!.hp<18);
 assert.deepEqual(second.slots.map(s=>s.pp),[21,21]);
});
test("stat stages never fall below zero",()=>{
 const result=executeRedMove({...fixture,slots:slots(217),targets:[{...front,attackStage:0}]});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.attackStage,0);
 assert.deepEqual(result.outcomes,[{kind:"stat-change",targetId:"front",stat:"attack",previous:0,next:0}]);
});
test("rejected actions do not roll or mutate anything",()=>{
 const never=()=>{throw Error("unexpected-roll");};
 const moves=slots(92);
 assert.deepEqual(executeRedMove({...fixture,slots:moves,roll:never}),{accepted:false,reason:"unsupported"});
 assert.deepEqual(executeRedMove({...fixture,slots:slots(154),targets:[],roll:never}),{accepted:false,reason:"no-target"});
 assert.deepEqual(executeRedMove({...fixture,slots:[{...slots(154)[0]!,pp:0}],roll:never}),{accepted:false,reason:"no-pp"});
 assert.deepEqual(executeRedMove({...fixture,slots:slots(154),targets:[front,front],roll:never}),{accepted:false,reason:"invalid"});
 assert.equal(moves[0]?.pp,22);
});
const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("the real catalog resolves Tackle and Growl with the original PP and effects",{skip:!source},()=>{
 const original=parseRedMoveCatalog(readFileSync(source!));
 for(const id of [154,217]){
  const maxPp=original.move(id).basePP;
  const result=executeRedMove({...fixture,catalog:original,slots:[{moveId:id,pp:maxPp,maxPp}]});
  assert.ok(result.accepted);
  assert.equal(result.slots[0]?.pp,maxPp-1);
  assert.equal(result.outcomes[0]?.kind,id===154?"damage":"stat-change");
 }
});

test("Thundershock uses ten percent secondary chance only after positive nonlethal damage",()=>{
 for(const chance of [9,10]){
  const seen:RedMoveRollKind[]=[];
  const result=executeRedMove({...fixture,slots:slots(188),roll(kind){seen.push(kind);return kind==="secondary"?chance:rolls(kind);}});
  assert.ok(result.accepted);
  assert.deepEqual(seen,["accuracy1","critical","variance","accuracy2","secondary"]);
  assert.equal(result.targets[0]?.paralysisTurns,chance===9?2:undefined);
  assert.equal(result.outcomes.some(o=>o.kind==="status-applied"),chance===9);
  assert.equal(result.slots[0]?.pp,16);
 }
 const miss=executeRedMove({...fixture,slots:slots(188),roll(kind){if(kind==="secondary")throw Error("unexpected secondary");return kind==="accuracy2"?99:rolls(kind);}});
 assert.ok(miss.accepted);assert.equal(miss.targets[0]?.hp,30);
 const lethal=executeRedMove({...fixture,slots:slots(188),targets:[target("front",3,2,1)],roll(kind){if(kind==="secondary")throw Error("unexpected secondary");return rolls(kind);}});
 assert.ok(lethal.accepted);assert.equal(lethal.targets[0]?.hp,0);
});
test("Thunder Wave applies paralysis without damage or refreshing an existing condition",()=>{
 const result=executeRedMove({...fixture,slots:slots(192)});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.hp,30);assert.equal(result.targets[0]?.paralysisTurns,2);
 assert.equal(result.targets[0]?.redMoveHit,undefined);assert.equal(result.slots[0]?.pp,16);
 const repeated=executeRedMove({...fixture,slots:result.slots,targets:[{...front,paralysisTurns:1}]});
 assert.ok(repeated.accepted);assert.equal(repeated.targets[0]?.paralysisTurns,1);assert.deepEqual(repeated.outcomes,[]);
});

test("Low Kick requires original Q8 weight and scales damage rather than base power",()=>{
 const attack=(weightQ8:number)=>executeRedMove({...fixture,slots:slots(92),targets:[{...front,hp:100,maxHp:100,weightQ8}]});
 const half=attack(128),full=attack(256),double=attack(512);
 assert.ok(half.accepted&&full.accepted&&double.accepted);
 const damages=[half,full,double].map(r=>100-r.targets[0]!.hp);
 assert.ok(damages[0]!<damages[1]!&&damages[1]!<damages[2]!);
 assert.ok(Math.abs(damages[1]!-2*damages[0]!)<=1);
 assert.ok(Math.abs(damages[2]!-2*damages[1]!)<=1);
 assert.equal(full.slots[0]?.pp,21);
});
test("Water Sport works on an empty floor, spends one PP and selects duration 10 or 11",()=>{
 for(const duration of [0,1]){
  const result=executeRedMove({...fixture,slots:slots(307),targets:[],roll(kind,_id,upper){assert.equal(kind,"floor-duration");assert.equal(upper,2);return duration;}});
  assert.ok(result.accepted);assert.deepEqual(result.outcomes,[{kind:"floor-effect",effect:"water-sport",turns:10+duration}]);
  assert.equal(result.slots[0]?.pp,18);
 }
});
test("Helping Hand boosts both offensive stages of a living nearby companion, never enemies or self",()=>{
 const result=executeRedMove({...fixture,slots:slots(185),companion:{x:2,y:3,hp:10,attackStage:19,specialAttackStage:20}});
 assert.ok(result.accepted);assert.deepEqual(result.outcomes,[{kind:"ally-boost",targetId:"story-companion",attackStage:20,specialAttackStage:20}]);
 assert.equal(result.targets[0],front);assert.equal(result.slots[0]?.pp,16);
 for(const companion of [{x:2,y:2,hp:10},{x:2,y:3,hp:0}]){
  assert.deepEqual(executeRedMove({...fixture,slots:slots(185),companion}),{accepted:false,reason:"no-target"});
 }
});

test("Ember deals damage, then burns at exactly ten percent and respects Fire immunity",()=>{
 for(const n of [9,10]){
  const result=executeRedMove({...fixture,slots:slots(262),roll(kind){return kind==="secondary"?n:rolls(kind);}});
  assert.ok(result.accepted);assert.equal(result.slots[0]?.pp,17);
  assert.ok(result.targets[0]!.hp<front.hp);assert.equal(result.targets[0]?.residualStatus,n===9?"burn":undefined);
 }
 const immune=executeRedMove({...fixture,slots:slots(262),targets:[{...front,types:["TYPE_FIRE","TYPE_NONE"]}]});
 assert.ok(immune.accepted);assert.equal(immune.targets[0]?.residualStatus,undefined);
});
test("Poisonpowder never damages directly; poison immunity and class replacement are enforced",()=>{
 const result=executeRedMove({...fixture,slots:slots(199),targets:[{...front,paralysisTurns:2}]});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.hp,front.hp);assert.equal(result.targets[0]?.residualStatus,"poison");
 assert.equal(result.targets[0]?.paralysisTurns,0);assert.equal(result.slots[0]?.pp,21);
 for(const type of ["TYPE_POISON","TYPE_STEEL"] as const){
  const immune=executeRedMove({...fixture,slots:slots(199),targets:[{...front,types:[type,"TYPE_NONE"]}]});
  assert.ok(immune.accepted);assert.equal(immune.targets[0]?.residualStatus,undefined);
 }
});
test("Poison Sting and Smog use their distinct cartridge secondary probabilities",()=>{
 for(const [id,chance] of [[200,18],[147,40]] as const){
  for(const n of [chance-1,chance]){
   const result=executeRedMove({...fixture,slots:slots(id),roll(kind){return kind==="secondary"?n:rolls(kind);}});
   assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<front.hp);
   assert.equal(result.targets[0]?.residualStatus,n<chance?"poison":undefined);
  }
 }
});
test("Sleep Powder affects all adjacent enemies and not allies or distant enemies, spending one PP",()=>{
 const other={...rear,residualStatus:"poison" as const,residualCountdown:7};
 const result=executeRedMove({...fixture,slots:slots(231),targets:[front,other,target("far",4,2),target("ally",2,3)],allies:[{x:2,y:3}],roll(kind){return kind==="status-duration"?3:rolls(kind);}});
 assert.ok(result.accepted);assert.deepEqual(result.targets.map(t=>t.sleepTurns),[6,6,undefined,undefined]);
 assert.equal(result.targets[1]?.residualStatus,"poison");assert.equal(result.slots[0]?.pp,18);
 assert.equal(result.outcomes.length,2);
});

test("Toxic does not directly damage and Poison Fang inflicts severe poison at thirty percent",()=>{
 const toxic=executeRedMove({...fixture,slots:slots(197)});
 assert.ok(toxic.accepted);assert.equal(toxic.targets[0]?.hp,front.hp);assert.equal(toxic.targets[0]?.residualStatus,"bad-poison");assert.equal(toxic.slots[0]?.pp,11);
 for(const n of [29,30]){
  const result=executeRedMove({...fixture,slots:slots(198),roll(kind){return kind==="secondary"?n:rolls(kind);}});
  assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<front.hp);
  assert.equal(result.targets[0]?.residualStatus,n===29?"bad-poison":undefined);
 }
});
test("Powder Snow freezes eligible room targets independently at ten percent and spends one PP",()=>{
 const result=executeRedMove({...fixture,slots:slots(101),targets:[front,{...rear,types:["TYPE_ICE","TYPE_NONE"]}],roll(kind){return kind==="secondary"?9:kind==="status-duration"?1:rolls(kind);}});
 assert.ok(result.accepted);assert.equal(result.targets[0]?.frozenTurns,5);assert.equal(result.targets[1]?.frozenTurns,undefined);assert.equal(result.slots[0]?.pp,16);
 const noFreeze=executeRedMove({...fixture,slots:slots(101),roll(kind){return kind==="secondary"?10:rolls(kind);}});
 assert.ok(noFreeze.accepted);assert.ok(noFreeze.targets.every(t=>!t.frozenTurns));
});
test("frozen target blocks ordinary moves; Ember thaws even when second accuracy check misses",()=>{
 const frozen={...front,frozenTurns:5};
 const blocked=executeRedMove({...fixture,slots:slots(154),targets:[frozen]});
 assert.ok(blocked.accepted);assert.equal(blocked.targets[0],frozen);assert.equal(blocked.slots[0]?.pp,21);
 assert.deepEqual(blocked.outcomes,[{kind:"status-blocked",targetId:"front",status:"freeze"}]);
 const missCatalog={...catalog,move(id:number){const m=catalog.move(id);return id===262?{...m,accuracy2:90}:m;}};
 const thaw=executeRedMove({...fixture,catalog:missCatalog,slots:slots(262),targets:[frozen],roll(kind){return kind==="accuracy2"?99:rolls(kind);}});
 assert.ok(thaw.accepted);assert.equal(thaw.targets[0]?.frozenTurns,0);assert.equal(thaw.targets[0]?.hp,front.hp);assert.equal(thaw.slots[0]?.pp,17);
 assert.deepEqual(thaw.outcomes,[{kind:"status-ended",targetId:"front",status:"freeze"},{kind:"miss",targetId:"front",check:2}]);
});

test("Confuse Ray applies direct confusion and Psybeam damages then confuses at ten percent",()=>{
 const direct=executeRedMove({...fixture,slots:slots(13),roll(kind){return kind==="status-duration"?5:rolls(kind);}});
 assert.ok(direct.accepted);assert.equal(direct.targets[0]?.hp,front.hp);assert.equal(direct.targets[0]?.confusionTurns,12);assert.equal(direct.slots[0]?.pp,12);
 for(const n of [9,10]){
  const result=executeRedMove({...fixture,slots:slots(107),targets:[target("far",5,2)],roll(kind){return kind==="secondary"?n:rolls(kind);}});
  assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<30);assert.equal(result.targets[0]?.confusionTurns,n===9?7:undefined);
 }
});
test("Ice Beam reaches a distant target, freezes after damage, and cannot shoot through allies",()=>{
 const request={...fixture,slots:slots(345),targets:[target("far",5,2)]};
 const result=executeRedMove(request);assert.ok(result.accepted);assert.equal(result.targets[0]?.frozenTurns,4);assert.equal(result.slots[0]?.pp,7);
 assert.deepEqual(executeRedMove({...request,allies:[{x:4,y:2}]}),{accepted:false,reason:"no-target"});
 const empty=executeRedMove({...request,allies:[{x:4,y:2}],allowEmptyTarget:true});
 assert.ok(empty.accepted);assert.equal(empty.slots[0]?.pp,7);assert.deepEqual(empty.outcomes,[]);assert.equal(empty.targets[0]?.hp,30);
});

test("Bite and two-tile Fake Out use distinct original flinch chances",()=>{
 for(const [id,chance] of [[63,20],[226,35]] as const){
  for(const n of [chance-1,chance]){
   const result=executeRedMove({...fixture,slots:slots(id),targets:[{...front,x:id===226?4:3,hp:100,maxHp:100}],roll(kind){return kind==="secondary"?n:rolls(kind);}});
   assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<100);assert.equal(result.targets[0]?.flinchTurns,n<chance?2:undefined);
  }
 }
});
test("Bind applies constriction at ten percent and chooses four to six opportunities",()=>{
 for(const n of [9,10]){
  const result=executeRedMove({...fixture,slots:slots(125),targets:[{...front,hp:100,maxHp:100}],roll(kind){return kind==="secondary"?n:kind==="status-duration"?2:rolls(kind);}});
  assert.ok(result.accepted);assert.equal(result.slots[0]?.pp,16);
  assert.equal(result.targets[0]?.constrictionTurns,n===9?6:undefined);
 }
});
test("Fire Spin thaws then attacks a frozen target, while Bind cannot damage it",()=>{
 const frozen={...front,hp:100,maxHp:100,frozenTurns:5};
 const bind=executeRedMove({...fixture,slots:slots(125),targets:[frozen]});
 assert.ok(bind.accepted);assert.equal(bind.targets[0],frozen);
 const fire=executeRedMove({...fixture,slots:slots(291),targets:[frozen]});
 assert.ok(fire.accepted);assert.equal(fire.targets[0]?.frozenTurns,0);assert.equal(fire.targets[0]?.constrictionTurns,4);
 assert.ok(fire.outcomes.some(o=>o.kind==="status-ended"&&o.status==="freeze"));
});
test("drain uses half calculated damage even on lethal hit, caps healing, and misses cannot heal",()=>{
 const request={...fixture,slots:slots(135),targets:[{...front,hp:100,maxHp:100}]};
 const result=executeRedMove(request);assert.ok(result.accepted);
 const hit=result.outcomes.find(o=>o.kind==="damage");assert.ok(hit);
 const expected=Math.max(1,Math.floor(hit.damage/2));
 assert.equal(redMoveHealing(result,0,100),expected);assert.equal(redMoveHealing(result,99,100),1);assert.equal(redMoveHealing(result,100,100),0);
 const lethal=executeRedMove({...request,targets:[{...front,hp:1,maxHp:100}]});
 assert.ok(lethal.accepted);assert.equal(lethal.targets[0]?.hp,0);assert.equal(redMoveHealing(lethal,0,100),expected);
 const miss=executeRedMove({...request,roll(kind){return kind==="accuracy2"?99:rolls(kind);}});
 assert.ok(miss.accepted);assert.equal(redMoveHealing(miss,0,100),0);
});

test("semi-invulnerability blocks ordinary damage and status effects after first accuracy without further rolls",()=>{
 for(const id of [154,192,217]){
  const seen:RedMoveRollKind[]=[];
  const airborne={...front,activeChargeMoveId:153};
  const r=executeRedMove({...fixture,slots:slots(id),targets:[airborne],roll(kind){seen.push(kind);return 0;}});
  assert.ok(r.accepted);assert.deepEqual(seen,["accuracy1"]);
  assert.deepEqual(r.outcomes,[{kind:"status-blocked",targetId:"front",status:"charge"}]);
  assert.equal(r.targets[0],airborne);assert.equal(r.slots[0]?.pp,catalog.move(id).basePP-1);
 }
});
test("aerial exceptions preserve damage modifiers and ordinary charge grants no immunity",()=>{
 const getDamage=(id:number,activeChargeMoveId?:number)=>{
  const r=executeRedMove({...fixture,slots:slots(id),targets:[{...front,hp:500,maxHp:500,...(activeChargeMoveId!==undefined?{activeChargeMoveId}:{})}],roll:kind=>kind==="secondary"?99:rolls(kind)});
  assert.ok(r.accepted);const o=r.outcomes.find(o=>o.kind==="damage");assert.ok(o);return o.damage;
 };
 for(const id of [57,162]){
  const normal=getDamage(id);
  for(const active of [153,205])assert.ok(Math.abs(getDamage(id,active)-2*normal)<=1);
 }
 for(const id of [64,136])for(const active of [153,205])assert.equal(getDamage(id,active),getDamage(id));
 assert.equal(getDamage(154,151),getDamage(154));
 for(const id of [32,219])assert.ok(Math.abs(getDamage(id,156)-2*getDamage(id))<=1);
});
test("Twister and Thunder use source secondary probabilities, 15 and 20 percent",()=>{
 for(const [id,chance,status] of [[162,15,"flinch"],[64,20,"paralysis"]] as const){
  for(const n of [chance-1,chance]){
   const r=executeRedMove({...fixture,slots:slots(id),targets:[{...front,hp:500,maxHp:500,activeChargeMoveId:153}],roll:kind=>kind==="secondary"?n:rolls(kind)});
   assert.ok(r.accepted);assert.equal(r.outcomes.some(o=>o.kind==="status-applied"&&o.status===status),n<chance);
  }
 }
});
