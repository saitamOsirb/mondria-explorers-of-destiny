import test from "node:test";
import {executeRedMove,redSpeedPatches} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {advanceRedMoveLearning,redCanEquip} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-learning.js";
import assert from "node:assert/strict";
import {beginSkyDungeon,stepSkyDungeon} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import {redPilotRoll,initializeRedMovePilot,resolveRedPilotHeroMove,redNaturePartnerConditions,resolveRedPilotLearningChoice,type RedMovePilotContext} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-pilot.js";
import type {RedSpecies,RedCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
import type {RedMoveDefinition,RedMoveCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonRun,DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
function profile(id:number):RedSpecies{
 return {pmdId:id,dexId:id,baseHp:20,attack:5,defense:2,specialAttack:4,specialDefense:2,expYield:23,bodySize:1,friendArea:1,friendAreaException:false,recruitRate:125,
 growth:Array.from({length:100},(_,i)=>({level:i+1,experience:i*100,hp:i===0?0:2,attack:i===0?0:1,defense:i===0?0:1,specialAttack:i===0?0:1,specialDefense:i===0?0:1}))};
}
const red:RedCatalog={digest:"species-fixture",byDex:profile,byPmd:profile};
const move=(id:number,symbol:string,pp:number,power:number,effectKey:string,rangeID:string):RedMoveDefinition=>({
 id,symbol,nameKey:symbol,basePP:pp,basePower:power,effectKey,rangeID,type:"TYPE_NORMAL",accuracy1:125,accuracy2:125,aiWeight:10,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0,critChance:0
});
const rows=[
 {...move(124,"MOVE_STUN_SPORE",17,2,"MoveDescriptionStunSpore","MOVE_RANGE_ONE_TILE_FOE"),type:"TYPE_GRASS",targetingFlags:0x20},
 {...move(145,"MOVE_SWIFT",8,10,"MoveDescriptionNeverMiss","MOVE_RANGE_CUTS_CORNERS_FOE"),targetingFlags:0x80},
 {...move(251,"MOVE_RAZOR_LEAF",17,4,"MoveDescriptionHighCriticalDistance","MOVE_RANGE_STRAIGHT_LINE"),type:"TYPE_GRASS",targetingFlags:0x52},
 {...move(118,"MOVE_EARTHQUAKE",10,5,"MoveDescriptionEarthquake","MOVE_RANGE_ROOM_EXCEPT_USER"),type:"TYPE_GROUND",targetingFlags:0x35},
 {...move(296,"MOVE_MAGNITUDE",15,2,"MoveDescriptionMagnitude","MOVE_RANGE_ROOM_EXCEPT_USER"),type:"TYPE_GROUND",targetingFlags:0x35},
 move(119,"MOVE_NATURE_POWER",27,2,"MoveDescriptionNaturePower","MOVE_RANGE_SPECIAL"),
 {...move(205,"MOVE_BOUNCE",11,16,"MoveDescriptionBounce","MOVE_RANGE_USER_2"),type:"TYPE_FLYING",targetingFlags:0x74},
 {...move(8,"MOVE_DIG",12,12,"MoveDescriptionDig","MOVE_RANGE_USER_2"),type:"TYPE_GROUND",targetingFlags:0x74},
 {...move(156,"MOVE_DIVE",12,12,"MoveDescriptionDive","MOVE_RANGE_USER_2"),type:"TYPE_WATER",targetingFlags:0x74},
 {...move(57,"MOVE_GUST",19,4,"MoveDescriptionGust","MOVE_RANGE_FRONT_FOE"),type:"TYPE_FLYING"},
 {...move(151,"MOVE_SOLARBEAM",9,24,"MoveDescriptionSolarbeam","MOVE_RANGE_CUTS_CORNERS"),type:"TYPE_GRASS",targetingFlags:0x74},
 {...move(153,"MOVE_FLY",12,14,"MoveDescriptionFly","MOVE_RANGE_USER_2"),type:"TYPE_FLYING",targetingFlags:0x74},
 move(294,"MOVE_WRAP",22,2,"MoveDescriptionWrap","MOVE_RANGE_FRONT_FOE"),
 {...move(233,"MOVE_INGRAIN",22,2,"MoveDescriptionIngrain","MOVE_RANGE_USER"),type:"TYPE_GRASS"},
 {...move(329,"MOVE_LEECH_SEED",17,2,"MoveDescriptionLeechSeed","MOVE_RANGE_CUTS_CORNERS_FOE"),type:"TYPE_GRASS"},
 move(194,"MOVE_BLOCK",12,2,"MoveDescriptionBlock","MOVE_RANGE_FRONT_FOE"),
 move(89,"MOVE_MEAN_LOOK",12,2,"MoveDescriptionLegHolder","MOVE_RANGE_FRONT_FOE"),
 move(86,"MOVE_SPIDER_WEB",16,2,"MoveDescriptionLegHolder","MOVE_RANGE_CUTS_CORNERS_FOE"),
 move(95,"MOVE_AGILITY",22,2,"MoveDescriptionAgility","MOVE_RANGE_ROOM_ALLIES"),
 move(343,"MOVE_DRAGON_DANCE",22,2,"MoveDescriptionDragonDance","MOVE_RANGE_USER"),
 move(106,"MOVE_SCARY_FACE",14,2,"MoveDescriptionLowerSpeed","MOVE_RANGE_FRONT_FOE"),
 move(16,"MOVE_BUBBLE",15,4,"MoveDescriptionLowerSpeedChanceDistance","MOVE_RANGE_STRAIGHT_LINE"),
 move(97,"MOVE_ICY_WIND",13,6,"MoveDescriptionIcyWind","MOVE_RANGE_STRAIGHT_LINE"),
 move(11,"MOVE_CHARM",22,2,"MoveDescriptionCharm","MOVE_RANGE_FRONT_FOE"),
 move(27,"MOVE_SCREECH",22,2,"MoveDescriptionScreech","MOVE_RANGE_CUTS_CORNERS_FOE"),
 move(181,"MOVE_SWORDS_DANCE",17,2,"MoveDescriptionSwordsDance","MOVE_RANGE_USER"),
 move(56,"MOVE_DOUBLE_TEAM",17,2,"MoveDescriptionBoostEvasion","MOVE_RANGE_USER"),
 move(319,"MOVE_CALM_MIND",19,2,"MoveDescriptionCalmMind","MOVE_RANGE_USER"),
 move(33,"MOVE_FAKE_TEARS",22,2,"MoveDescriptionFakeTears","MOVE_RANGE_FRONT_FOE"),
 move(142,"MOVE_SAND_ATTACK",22,2,"MoveDescriptionLowerAccuracy","MOVE_RANGE_CUTS_CORNERS_FOE"),
 {...move(312,"MOVE_FURY_SWIPES",19,4,"MoveDescriptionMultiHit","MOVE_RANGE_FRONT_FOE"),numberOfChainedHits:0},
 {...move(222,"MOVE_DOUBLE_KICK",14,6,"MoveDescriptionHitTwice","MOVE_RANGE_FRONT_FOE"),type:"TYPE_FIGHTING",numberOfChainedHits:2},
 {...move(63,"MOVE_BITE",19,7,"MoveDescriptionCringe","MOVE_RANGE_FRONT_FOE"),type:"TYPE_DARK"},
 move(125,"MOVE_BIND",17,4,"MoveDescriptionConstriction","MOVE_RANGE_FRONT_FOE"),
 {...move(135,"MOVE_ABSORB",18,1,"MoveDescriptionDrain","MOVE_RANGE_FRONT_FOE"),type:"TYPE_GRASS"},
 {...move(13,"MOVE_CONFUSE_RAY",13,2,"MoveDescriptionConfuseRay","MOVE_RANGE_FRONT_FOE"),type:"TYPE_GHOST"},
 {...move(345,"MOVE_ICE_BEAM",8,15,"MoveDescriptionIceBeam","MOVE_RANGE_STRAIGHT_LINE"),type:"TYPE_ICE"},
 {...move(197,"MOVE_TOXIC",12,2,"MoveDescriptionToxic","MOVE_RANGE_FRONT_FOE"),type:"TYPE_POISON"},
 {...move(344,"MOVE_ICE_PUNCH",12,14,"MoveDescriptionFreezeChanceRoom","MOVE_RANGE_FRONT_FOE"),type:"TYPE_ICE"},
 {...move(262,"MOVE_EMBER",18,7,"MoveDescriptionBurnChance","MOVE_RANGE_CUTS_CORNERS_FOE"),type:"TYPE_FIRE"},
 {...move(199,"MOVE_POISONPOWDER",22,2,"MoveDescriptionPoison","MOVE_RANGE_FRONT_FOE"),type:"TYPE_POISON"},
 {...move(47,"MOVE_WILL_O_WISP",17,2,"MoveDescriptionWillOWisp","MOVE_RANGE_CUTS_CORNERS_FOE"),type:"TYPE_FIRE"},
 {...move(111,"MOVE_HYPNOSIS",17,2,"MoveDescriptionSleep","MOVE_RANGE_CUTS_CORNERS_FOE"),type:"TYPE_PSYCHIC"},
 move(154,"MOVE_TACKLE",22,7,"MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE"),
 move(217,"MOVE_GROWL",20,2,"MoveDescriptionGrowl","MOVE_RANGE_ROOM_FOES"),
 {...move(188,"MOVE_THUNDERSHOCK",17,1,"MoveDescriptionParalyzeChance","MOVE_RANGE_FRONT_FOE"),type:"TYPE_ELECTRIC"},
 {...move(192,"MOVE_THUNDER_WAVE",17,2,"MoveDescriptionParalyze","MOVE_RANGE_FRONT_FOE"),type:"TYPE_ELECTRIC"},
 {...move(92,"MOVE_LOW_KICK",22,7,"MoveDescriptionLowKick","MOVE_RANGE_FRONT_FOE"),type:"TYPE_FIGHTING"},
 {...move(307,"MOVE_WATER_SPORT",19,2,"MoveDescriptionWaterSport","MOVE_RANGE_FLOOR_POKEMON"),type:"TYPE_WATER"},
 move(185,"MOVE_HELPING_HAND",17,2,"MoveDescriptionHelpingHand","MOVE_RANGE_ROOM_ONLY")];
const moves:RedMoveCatalog={digest:"move-fixture",move(id){const row=rows.find(r=>r.id===id);if(!row)throw Error("unknown");return row;},
 learnset(pmdId){return {pmdId,speciesKey:"fixture",tmHm:[],levelUp:pmdId===54?[{moveId:307,level:1}]:pmdId===133?[{moveId:185,level:1}]:pmdId===66?[{moveId:92,level:1}]:pmdId===25?[{moveId:188,level:1},{moveId:192,level:4}]:[{moveId:154,level:1},{moveId:217,level:4}]};}};
const context:RedMovePilotContext={moves,types:{digest:"types-fixture",speciesDigest:red.digest,byPmd:id=>id===1?["TYPE_GRASS","TYPE_POISON"]:["TYPE_NORMAL","TYPE_NONE"]}};
const options={redCatalog:red,rescueTeamRules:true,redMoveCombat:context};
function fixture(speciesId=1):DungeonRun{
 const run=beginSkyDungeon({runId:"original-moves-test",seed:123,stageId:"tiny-woods",pokemon:{individualId:"hero",speciesId}},red);
 const floor:DungeonFloor={dungeonId:"tiny-woods",number:1,width:5,height:5,rows:["#####","#...#","#...#","#..>#","#####"],rooms:[{id:0,x:1,y:1,width:3,height:3}],spawn:{x:1,y:2},stairs:{x:3,y:3}};
 return {...run,floor,totalFloors:4,hero:{...run.hero,...floor.spawn},
 enemies:[{id:"enemy",x:2,y:2,speciesId:16,redPmdId:16,redLevel:3,hp:100,maxHp:100,attack:20,defense:10}],groundItems:[],traps:[]};
}
test("explicit initialization replaces Dungeon Strike only in a fresh compatible pilot",()=>{
 const base=fixture();
 const run=initializeRedMovePilot(base,red,context);
 assert.deepEqual(run.redMovePilot?.heroMoveIds,[154,217]);
 assert.deepEqual(run.hero.moves.map(m=>[m.name,m.pp]),[["Tackle",22],["Growl",20]]);
 assert.equal(base.hero.moves[0]?.name,"Dungeon Strike");
 assert.throws(()=>initializeRedMovePilot({...base,revision:1},red,context));
 assert.throws(()=>initializeRedMovePilot(fixture(66),red,context));
 assert.equal(initializeRedMovePilot(fixture(25),red,context).hero.moves[0]?.name,"Thundershock");
});
test("original move passes through the actual turn reducer with persistent PP and replay-safe results",()=>{
 const run=initializeRedMovePilot(fixture(),red,context);
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const first=stepSkyDungeon(run,action,options);
 assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,21);
 assert.equal(first.run.enemies[0]?.redMoveHit,true);
 assert.ok(first.run.enemies[0]!.hp<100);
 assert.equal(first.run.revision,1);
 assert.deepEqual(first,stepSkyDungeon(run,action,options));
 const saved: DungeonRun=JSON.parse(JSON.stringify(first.run));
 const replay=stepSkyDungeon(saved,action,options);
 assert.equal(replay.accepted,false);assert.equal(replay.run,saved);
 assert.equal(saved.hero.moves[0]?.pp,21);
});
test("Growl persists stage without damage and weakens the enemy in the same turn",()=>{
 const run=initializeRedMovePilot(fixture(),red,context);
 const baseline=stepSkyDungeon(run,{type:"wait",expectedRevision:0},options);
 const result=stepSkyDungeon(run,{type:"move",slot:1,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(result.accepted);assert.ok(baseline.accepted);
 assert.equal(result.run.enemies[0]?.attackStage,9);
 assert.equal(result.run.enemies[0]?.hp,100);
 assert.equal(result.run.enemies[0]?.redMoveHit,undefined);
 assert.equal(result.run.hero.moves[1]?.pp,19);
 assert.ok(result.run.hero.hp>baseline.run.hero.hp);
 assert.ok(result.events.some(e=>e.type==="stat-changed"));
 assert.equal(run.enemies[0]?.attackStage,undefined);
});
test("PP persists through staircase changes and enemies spawn without previous stat stages",()=>{
 const run=initializeRedMovePilot(fixture(),red,context);
 const first=stepSkyDungeon(run,{type:"move",slot:1,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(first.accepted);
 const next=stepSkyDungeon({...first.run,hero:{...first.run.hero,...first.run.floor.stairs}},{type:"stairs",expectedRevision:1},options);
 assert.ok(next.accepted);assert.equal(next.run.floorNumber,2);
 assert.equal(next.run.hero.moves[1]?.pp,19);
 assert.ok(next.run.enemies.every(e=>e.attackStage===undefined));
 assert.deepEqual(next.run.redMovePilot,run.redMovePilot);
});
test("stale, depleted and targetless turns cannot spend PP or advance the run",()=>{
 const run=initializeRedMovePilot(fixture(),red,context);
 const exhausted={...run,hero:{...run.hero,moves:run.hero.moves.map((m,i)=>i===0?{...m,pp:0}:m)}};
 const cases=[{run,action:{type:"move",slot:0,dx:1,dy:0,expectedRevision:9}},
 {run:exhausted,action:{type:"move",slot:0,dx:1,dy:0,expectedRevision:0}},
 {run,action:{type:"move",slot:0,dx:0,dy:-1,expectedRevision:0}}] as const;
 for(const item of cases){const r=stepSkyDungeon(item.run,item.action,options);assert.equal(r.accepted,false);assert.equal(r.run,item.run);}
});
test("catalog identity is required for enabled pilots; ordinary progression stays unchanged",()=>{
 const base=fixture(),run=initializeRedMovePilot(base,red,context);
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{redCatalog:red}));
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...options,redMoveCombat:{...context,moves:{...moves,digest:"wrong"}}}));
 const result=stepSkyDungeon(base,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(result.accepted);assert.equal(result.run.hero.moves[0]?.name,"Dungeon Strike");
 assert.equal(result.run.redMovePilot,undefined);
});

test("paralysis prevents two enemy attacks, expires and then allows attacks again",()=>{
 const run=initializeRedMovePilot(fixture(25),red,context);
 const result=stepSkyDungeon(run,{type:"move",slot:1,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(result.accepted);assert.equal(result.run.enemies[0]?.paralysisTurns,1);
 assert.ok(result.events.some(e=>e.type==="status-applied"));
 assert.ok(!result.events.some(e=>e.type==="enemy-hit"));
 const next=stepSkyDungeon(result.run,{type:"wait",expectedRevision:1},options);
 assert.ok(next.accepted);assert.equal(next.run.enemies[0]?.paralysisTurns,0);
 assert.ok(next.events.some(e=>e.type==="status-ended"));assert.ok(!next.events.some(e=>e.type==="enemy-hit"));
 const final=stepSkyDungeon(next.run,{type:"wait",expectedRevision:2},options);
 assert.ok(final.accepted);assert.ok(final.events.some(e=>e.type==="enemy-hit"));
 assert.equal(final.run.hero.moves[1]?.pp,16);
});

test("Machop pilot binds original weight digest and rejects different weights",()=>{
 const weighted={...context,weights:{digest:"weights-fixture",speciesDigest:red.digest,byPmd:()=>256}};
 const run=initializeRedMovePilot(fixture(66),red,weighted);
 assert.equal(run.hero.moves[0]?.name,"Low Kick");assert.equal(run.redMovePilot?.weightDigest,"weights-fixture");
 const result=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},{...options,redMoveCombat:weighted});
 assert.ok(result.accepted);assert.equal(result.run.hero.moves[0]?.pp,21);
 assert.ok(result.run.enemies[0]!.hp<100);
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},options));
});
test("Water Sport persists and expires on turn boundaries or floor transition",()=>{
 const run=initializeRedMovePilot({...fixture(54),enemies:[]},red,context);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(first.accepted);assert.equal(first.run.hero.moves[0]?.pp,18);
 assert.ok([9,10].includes(first.run.redWaterSportTurns!));
 let next=first.run;
 while(next.redWaterSportTurns!>0){
  const turn=stepSkyDungeon(next,{type:"wait",expectedRevision:next.revision},options);
  assert.ok(turn.accepted);next=turn.run;
 }
 assert.equal(next.redWaterSportTurns,0);
 const stairs=stepSkyDungeon({...first.run,hero:{...first.run.hero,...first.run.floor.stairs}},{type:"stairs",expectedRevision:1},options);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redWaterSportTurns,0);assert.equal(stairs.run.hero.moves[0]?.pp,18);
});
test("Helping Hand persists both companion stages and resets at stairs",()=>{
 const run=initializeRedMovePilot({...fixture(133),enemies:[],storyCompanionPosition:{x:2,y:2},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}},red,context);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);
 assert.ok(first.accepted);assert.deepEqual(first.run.redCompanionOffense,{attackStage:11,specialAttackStage:11});
 assert.equal(first.run.hero.moves[0]?.pp,16);
 const stairs=stepSkyDungeon({...first.run,hero:{...first.run.hero,...first.run.floor.stairs}},{type:"stairs",expectedRevision:1},options);
 assert.ok(stairs.accepted);assert.deepEqual(stairs.run.redCompanionOffense,{attackStage:10,specialAttackStage:10});
});

const learningRows=[
 move(260,"MOVE_SCRATCH",22,8,"MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE"),
 move(250,"MOVE_POUND",22,8,"MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE"),
 move(190,"MOVE_QUICK_ATTACK",13,4,"MoveDescriptionTwoTilesAhead","MOVE_RANGE_TWO_TILES_FOE"),
 move(1,"MOVE_MEMENTO",10,2,"MoveDescriptionMemento","MOVE_RANGE_FRONT_FOE")
];
const learningCatalog:RedMoveCatalog={digest:"learning-fixture",move(id){return learningRows.find(m=>m.id===id)??moves.move(id);},learnset(id){
 const original=moves.learnset(id);
 return {...original,levelUp:[...original.levelUp,...(id===1?
 [{level:6,moveId:1},{level:6,moveId:260},{level:6,moveId:250},{level:6,moveId:190}]:
 id===4?[{level:6,moveId:250},{level:6,moveId:260},{level:6,moveId:190}]:[])]};
}};
const learningContext={...context,moves:learningCatalog};
const learningOptions={...options,redMoveCombat:learningContext};
function learningFixture(){
 const base=fixture();
 return initializeRedMovePilot({...base,hero:{...base.hero,dungeonExperience:495},enemies:[{...base.enemies[0]!,hp:1}],
 companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:495}},red,learningContext);
}
test("actual EXP award learns moves for hero and companion independently and retains consumed PP",()=>{
 const run=learningFixture();
 assert.deepEqual(run.redMovePilot?.companionLearning?.slots.map(s=>s.moveId),[154,217]);
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const result=stepSkyDungeon(run,action,learningOptions);assert.ok(result.accepted);
 assert.equal(result.run.hero.dungeonLevel,6);assert.equal(result.run.companionProgress?.dungeonLevel,6);
 assert.deepEqual(result.run.redMovePilot?.heroMoveIds,[154,217,260,250]);
 assert.deepEqual(result.run.hero.moves.map(m=>m.pp),[21,20,22,22]);
 assert.deepEqual(result.run.redMovePilot?.heroLearning,{pending:[190],deferred:[1]});
 assert.deepEqual(result.run.redMovePilot?.companionLearning?.slots.map(s=>s.moveId),[154,217,250,260]);
 assert.ok(result.events.some(e=>e.type==="move-learning"&&e.role==="companion"&&e.moveId===250));
 assert.deepEqual(result,stepSkyDungeon(run,action,learningOptions));
 assert.equal(run.hero.moves[0]?.pp,22);
});
test("learning decisions are revision-only, preserve all unrelated state and reject replay or arbitrary moves",()=>{
 const earned=stepSkyDungeon(learningFixture(),{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},learningOptions);
 assert.ok(earned.accepted);
 const saved:DungeonRun=JSON.parse(JSON.stringify(earned.run));
 const request={expectedRevision:saved.revision,role:"hero",moveId:190,choice:{kind:"replace",slot:1}} as const;
 const wrong=resolveRedPilotLearningChoice(saved,{...request,moveId:1},red,learningContext);
 assert.equal(wrong.accepted,false);assert.equal(wrong.run,saved);
 const chosen=resolveRedPilotLearningChoice(saved,request,red,learningContext);assert.ok(chosen.accepted);
 assert.equal(chosen.run.turn,saved.turn);assert.equal(chosen.run.revision,saved.revision+1);
 assert.equal(chosen.run.belly,saved.belly);assert.deepEqual(chosen.run.enemies,saved.enemies);
 assert.deepEqual(chosen.run.redMovePilot?.heroMoveIds,[154,190,260,250]);
 assert.deepEqual(chosen.run.hero.moves.map(m=>m.pp),[21,13,22,22]);
 assert.deepEqual(chosen.run.redMovePilot?.heroLearning,{pending:[],deferred:[1]});
 assert.deepEqual(chosen.run.redMovePilot?.companionLearning,saved.redMovePilot?.companionLearning);
 const stale=resolveRedPilotLearningChoice(chosen.run,request,red,learningContext);
 assert.equal(stale.accepted,false);assert.equal(stale.run,chosen.run);
 const stairs=stepSkyDungeon({...chosen.run,hero:{...chosen.run.hero,...chosen.run.floor.stairs}},{type:"stairs",expectedRevision:chosen.run.revision},learningOptions);
 assert.ok(stairs.accepted);assert.deepEqual(stairs.run.redMovePilot,chosen.run.redMovePilot);assert.deepEqual(stairs.run.hero.moves,chosen.run.hero.moves);
});

test("companion can decline or replace its own pending move without altering the leader",()=>{
 const earned=stepSkyDungeon(learningFixture(),{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},learningOptions);
 assert.ok(earned.accepted);
 const run=earned.run;
 assert.deepEqual(run.redMovePilot?.companionLearning?.pending,[190]);
 const request={expectedRevision:run.revision,role:"companion",moveId:190} as const;
 const declined=resolveRedPilotLearningChoice(run,{...request,choice:{kind:"decline"}},red,learningContext);
 assert.ok(declined.accepted);assert.equal(declined.run.hero,run.hero);
 assert.deepEqual(declined.run.redMovePilot?.companionLearning?.pending,[]);
 const replaced=resolveRedPilotLearningChoice(run,{...request,choice:{kind:"replace",slot:3}},red,learningContext);
 assert.ok(replaced.accepted);assert.equal(replaced.run.hero,run.hero);
 assert.deepEqual(replaced.run.redMovePilot?.companionLearning?.slots.map(s=>s.moveId),[154,217,250,190]);
 assert.equal(replaced.run.redMovePilot?.companionLearning?.slots[3]?.pp,13);
 assert.deepEqual(replaced.run.redMovePilot?.heroLearning,run.redMovePilot?.heroLearning);
});

function companionCombatFixture(speciesId=4){
 const base=fixture();
 const run=initializeRedMovePilot({...base,storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId,dungeonLevel:5,dungeonExperience:400}},red,context);
 const partner=run.redMovePilot!.companionLearning!;
 return {...run,redMovePilot:{...run.redMovePilot!,companionLearning:{...partner,slots:[{moveId:154,pp:22,maxPp:22}]}}};
}
test("companion uses an original move once per turn, spends its own PP and marks move EXP",()=>{
 const run=companionCombatFixture();
 const action={type:"wait",expectedRevision:0} as const;
 const result=stepSkyDungeon(run,action,options);
 assert.ok(result.accepted);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 assert.deepEqual(result.run.storyCompanionPosition,run.storyCompanionPosition);
 assert.equal(result.run.enemies[0]?.redMoveHit,true);
 assert.equal(result.events.filter(e=>e.type==="companion-move").length,1);
 assert.equal(result.events.filter(e=>e.type==="companion-hit").length,1);
 assert.deepEqual(result,stepSkyDungeon(run,action,options));
 const stale=stepSkyDungeon(result.run,action,options);assert.equal(stale.accepted,false);
 const stairs=stepSkyDungeon({...result.run,hero:{...result.run.hero,...result.run.floor.stairs}},{type:"stairs",expectedRevision:result.run.revision},options);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
});
test("depleted companion PP uses basic melee without spending leader PP",()=>{
 const run=companionCombatFixture(),pilot=run.redMovePilot!,partner=pilot.companionLearning!;
 const exhausted={...run,redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:154,pp:0,maxPp:22}]}}};
 const result=stepSkyDungeon(exhausted,{type:"wait",expectedRevision:0},options);
 assert.ok(result.accepted);assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,0);
 assert.ok(result.events.some(e=>e.type==="companion-hit"));assert.ok(!result.events.some(e=>e.type==="companion-move"));
 assert.equal(result.run.enemies[0]?.redMoveHit,undefined);
});
test("companion miss still spends one PP and prevents basic attack or movement",()=>{
 const run=companionCombatFixture();
 const missCatalog:RedMoveCatalog={...moves,digest:"miss-fixture",move(id){const def=moves.move(id);return id===154?{...def,accuracy2:0}:def;}};
 const state={...run,redMovePilot:{...run.redMovePilot!,moveDigest:missCatalog.digest}};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},{...options,redMoveCombat:{...context,moves:missCatalog}});
 assert.ok(result.accepted);assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.equal(result.run.enemies[0]?.hp,100);assert.deepEqual(result.run.storyCompanionPosition,state.storyCompanionPosition);
 assert.ok(result.events.some(e=>e.type==="move-missed"));assert.ok(!result.events.some(e=>e.type==="companion-hit"));
});
test("companion cannot attack protected bosses or take a second action after swapping",()=>{
 const run=companionCombatFixture();
 const guarded={...run,enemies:run.enemies.map(e=>({...e,boss:true}))};
 const result=stepSkyDungeon(guarded,{type:"wait",expectedRevision:0},options);
 assert.ok(result.accepted);assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,22);
 assert.ok(!result.events.some(e=>e.type==="companion-move"||e.type==="companion-hit"));
 const swapped=stepSkyDungeon(run,{type:"walk",dx:1,dy:1,expectedRevision:0},options);
 assert.ok(swapped.accepted);assert.equal(swapped.run.redMovePilot?.companionLearning?.slots[0]?.pp,22);
 assert.ok(!swapped.events.some(e=>e.type==="companion-move"||e.type==="companion-hit"));
});
test("companion Helping Hand raises leader physical and special attack and resets at stairs",()=>{
 const run=companionCombatFixture(133),pilot=run.redMovePilot!,partner=pilot.companionLearning!;
 const state={...run,redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:185,pp:17,maxPp:17}]}}};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);
 assert.ok(result.accepted);assert.deepEqual(result.run.redHeroOffense,{attackStage:11,specialAttackStage:11});
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,16);
 assert.ok(result.events.some(e=>e.type==="ally-boost"&&e.entityId===run.hero.individualId));
 assert.ok(!result.events.some(e=>e.type==="companion-hit"));
 const stairs=stepSkyDungeon({...result.run,hero:{...result.run.hero,...result.run.floor.stairs}},{type:"stairs",expectedRevision:result.run.revision},options);
 assert.ok(stairs.accepted);assert.deepEqual(stairs.run.redHeroOffense,{attackStage:10,specialAttackStage:10});
});

test("companion finishing with a move awards full original EXP to both team members",()=>{
 const run=companionCombatFixture();
 const state={...run,enemies:run.enemies.map(e=>({...e,hp:1}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);
 assert.ok(result.accepted);assert.equal(result.run.enemies.length,0);
 assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience+27);
 assert.equal(result.run.companionProgress?.dungeonExperience,427);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
});

function hostileFixture(id=154,speedClock=false){
 const catalog:RedMoveCatalog={...moves,digest:"hostile-"+id,learnset(pmdId){
  return pmdId===16?{pmdId,speciesKey:"hostile",tmHm:[],levelUp:[{moveId:id,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...context,moves:catalog,enemyMovesEnabled:true,...(speedClock?{speedClockEnabled:true as const}:{})};
 const base=fixture();
 const run=initializeRedMovePilot({...base,hero:{...base.hero,hp:100,maxHp:100},enemies:[{...base.enemies[0]!,attack:5}]},red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx}};
}
test("hostile pilot initializes enemy moves and spends only enemy PP through shared damage",()=>{
 const {run,opts}=hostileFixture();
 assert.deepEqual(run.enemies[0]?.redMoves,[{moveId:154,pp:22,maxPp:22}]);
 const action={type:"wait",expectedRevision:0} as const;
 const result=stepSkyDungeon(run,action,opts);assert.ok(result.accepted);
 assert.ok(result.run.hero.hp<run.hero.hp);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,21);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,1);
 assert.equal(result.events.filter(e=>e.type==="enemy-hit").length,1);
 assert.equal(result.run.enemies[0]?.redMoveHit,undefined);
 assert.deepEqual(result,stepSkyDungeon(run,action,opts));
 assert.equal(stepSkyDungeon(result.run,action,opts).accepted,false);
});
test("hostile Growl applies a physical attack stage without damage and persists in JSON",()=>{
 const {run,opts}=hostileFixture(217);
 const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.deepEqual(result.run.redHeroOffense,{attackStage:9,specialAttackStage:10});
 assert.equal(result.run.hero.hp,100);assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,19);
 assert.ok(result.events.some(e=>e.type==="stat-changed"&&e.entityId===run.hero.individualId));
 const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
 const stairs=stepSkyDungeon({...saved,hero:{...saved.hero,...saved.floor.stairs}},{type:"stairs",expectedRevision:saved.revision},opts);
 assert.ok(stairs.accepted);assert.deepEqual(stairs.run.redHeroOffense,{attackStage:10,specialAttackStage:10});
 assert.ok(stairs.run.enemies.every(e=>e.redMoves!==undefined));
});
test("hostile Thunder Wave prevents two leader attacks and does not consume leader PP",()=>{
 const {run,opts}=hostileFixture(192);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.paralysisTurns,2);
 const depleted={...first.run,enemies:first.run.enemies.map(e=>({...e,redMoves:e.redMoves?.map(m=>({...m,pp:0}))??[]}))};
 const second=stepSkyDungeon(depleted,{type:"move",slot:0,dx:1,dy:0,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.hero.moves[0]?.pp,22);assert.equal(second.run.redHeroConditions?.paralysisTurns,1);
 assert.ok(!second.events.some(e=>e.type==="hit"));
 const third=stepSkyDungeon(second.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:2},opts);assert.ok(third.accepted);
 assert.equal(third.run.hero.moves[0]?.pp,22);assert.equal(third.run.redHeroConditions?.paralysisTurns,0);
 assert.ok(third.events.some(e=>e.type==="status-ended"&&e.entityId===run.hero.individualId));
 const fourth=stepSkyDungeon(third.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:3},opts);assert.ok(fourth.accepted);
 assert.equal(fourth.run.hero.moves[0]?.pp,21);
});
test("hostile attack can target companion independently and mandatory faint ends run",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,x:1,y:1},storyCompanionPosition:{x:3,y:2},storyCompanionVitals:{hp:1,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}};
 // The leader is blocked by the wall from the test actor's preferred direction;
 // restrict legal enemy target to the companion by placing the leader two tiles away.
 const positioned={...state,hero:{...state.hero,x:1,y:3},enemies:state.enemies.map(e=>({...e,x:3,y:1}))};
 const result=stepSkyDungeon(positioned,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.storyCompanionVitals?.hp,0);assert.equal(result.run.status,"fainted");
 assert.ok(result.events.some(e=>e.type==="enemy-hit-companion"));
 assert.ok(result.events.some(e=>e.type==="companion-fainted"));
 assert.equal(result.run.hero.hp,100);
});
test("hostile slots do not refill after a miss or depletion; legacy pilots remain unchanged",()=>{
 const {run,ctx,opts}=hostileFixture();
 const catalog:RedMoveCatalog={...ctx.moves,digest:"hostile-miss",move(id){const m=ctx.moves.move(id);return id===154?{...m,accuracy2:0}:m;}};
 const state={...run,redMovePilot:{...run.redMovePilot!,moveDigest:catalog.digest}};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:{...ctx,moves:catalog}});assert.ok(result.accepted);
 assert.equal(result.run.hero.hp,100);assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,21);
 assert.ok(result.events.some(e=>e.type==="move-missed"));assert.ok(!result.events.some(e=>e.type==="enemy-hit"));
 assert.deepEqual(result.run.enemies[0]&&{x:result.run.enemies[0].x,y:result.run.enemies[0].y},{x:2,y:2});
 assert.equal(initializeRedMovePilot(fixture(),red,context).enemies[0]?.redMoves,undefined);
});

test("enemy with depleted PP falls back to basic attack without resetting its slots",()=>{
 const {run,opts}=hostileFixture();
 const state={...run,enemies:run.enemies.map(e=>({...e,redMoves:e.redMoves!.map(m=>({...m,pp:0}))}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,0);
 assert.ok(result.events.some(e=>e.type==="enemy-hit"));assert.ok(!result.events.some(e=>e.type==="enemy-move"));
});
test("hostile room debuff affects both team members independently",()=>{
 const {run,opts}=hostileFixture(217);
 const state:DungeonRun={...run,storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redHeroOffense?.attackStage,9);assert.equal(result.run.redCompanionOffense?.attackStage,9);
 assert.equal(result.run.hero.hp,100);assert.equal(result.run.storyCompanionVitals?.hp,28);
 assert.equal(result.events.filter(e=>e.type==="stat-changed").length,2);
});
test("hostile Helping Hand buffs an allied enemy rather than the player",()=>{
 const {run,opts}=hostileFixture(185);
 const state={...run,enemies:[run.enemies[0]!,{...run.enemies[0]!,id:"ally",x:2,y:3,redMoves:[]}]};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,16);
 assert.equal(result.run.enemies[1]?.attackStage,11);assert.equal(result.run.enemies[1]?.specialAttackStage,11);
 assert.ok(result.events.some(e=>e.type==="ally-boost"&&e.entityId==="ally"));
 assert.equal(result.run.redHeroOffense?.attackStage,10);
});

test("hostile Will-O-Wisp persists burn on hero with first residual tick and no duplicate refresh",()=>{
 const {run,opts}=hostileFixture(47);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.hp,95);assert.equal(first.run.redHeroConditions?.residualStatus,"burn");
 assert.equal(first.run.redHeroConditions?.residualCountdown,20);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,16);
 assert.ok(first.events.some(e=>e.type==="residual-damage"&&e.status==="burn"&&e.amount===5));
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redHeroConditions?.residualCountdown,19);assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,16);
 assert.ok(!second.events.some(e=>e.type==="status-applied"&&e.status==="burn"));
});
test("hostile Hypnosis blocks leader actions without PP expenditure until sleep expires",()=>{
 const {run,opts}=hostileFixture(111);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const duration=first.run.redHeroConditions?.sleepTurns??0;assert.ok(duration>=3&&duration<=6);
 let next:DungeonRun={...first.run,enemies:[]};
 for(let i=0;i<duration;i++){
  const step=stepSkyDungeon(next,{type:"move",slot:0,dx:1,dy:0,expectedRevision:next.revision},opts);assert.ok(step.accepted);
  assert.equal(step.run.hero.moves[0]?.pp,22);assert.equal(step.run.redHeroConditions?.sleepTurns,duration-i-1);
  assert.equal(step.events.some(e=>e.type==="status-ended"&&e.status==="sleep"),i===duration-1);
  next=step.run;
 }
 assert.equal(next.redHeroConditions?.sleepTurns,0);
});
test("hero Poisonpowder ticks enemy HP and persists through save; residual conditions clear at stairs",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Poisonpowder",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[199]}};
 const step=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);
 assert.ok(step.accepted);assert.equal(step.run.hero.moves[0]?.pp,21);
 assert.equal(step.run.enemies[0]?.hp,96);assert.equal(step.run.enemies[0]?.residualStatus,"poison");
 assert.equal(step.run.enemies[0]?.residualCountdown,10);
 assert.ok(step.events.some(e=>e.type==="residual-damage"&&e.entityId==="enemy"));
 const saved:DungeonRun=JSON.parse(JSON.stringify({...step.run,redHeroConditions:{residualStatus:"poison",residualCountdown:5,sleepTurns:2}}));
 const stairs=stepSkyDungeon({...saved,hero:{...saved.hero,...saved.floor.stairs}},{type:"stairs",expectedRevision:saved.revision},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redHeroConditions?.residualStatus,undefined);
 assert.equal(stairs.run.redHeroConditions?.sleepTurns,undefined);
});
test("poison prevents passive regeneration and can faint the mandatory companion",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:50},enemies:[],recoveryCarry:199,redHeroConditions:{residualStatus:"poison",residualCountdown:5},storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:3,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400},redCompanionConditions:{residualStatus:"poison",residualCountdown:0}};
 const step=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(step.accepted);
 assert.equal(step.run.hero.hp,50);assert.equal(step.run.storyCompanionVitals?.hp,0);assert.equal(step.run.status,"fainted");
 assert.ok(step.events.some(e=>e.type==="companion-fainted"));
});

test("enemy faint from residual damage does not grant EXP or permit an action",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,hp:3,residualStatus:"poison" as const,residualCountdown:0,redMoveHit:true as const}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.ok(result.events.some(e=>e.type==="enemy-fainted"));assert.ok(!result.events.some(e=>e.type==="enemy-move"||e.type==="enemy-hit"));
});

test("frozen enemy is immune to basic attack, cannot act, and regains action after expiration",()=>{
 const {run,opts}=hostileFixture();
 const state={...run,enemies:run.enemies.map(e=>({...e,frozenTurns:2}))};
 const result=stepSkyDungeon(state,{type:"attack",dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.hp,100);assert.equal(result.run.enemies[0]?.frozenTurns,1);assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,22);
 assert.ok(result.events.some(e=>e.type==="status-blocked"));
 const second=stepSkyDungeon(result.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.frozenTurns,0);assert.ok(second.events.some(e=>e.type==="status-ended"&&e.status==="freeze"));
 assert.ok(!second.events.some(e=>e.type==="enemy-move"));
 const third=stepSkyDungeon(second.run,{type:"wait",expectedRevision:2},opts);assert.ok(third.accepted);
 assert.equal(third.run.enemies[0]?.redMoves?.[0]?.pp,21);
});
test("frozen hero loses action without PP and blocks non-fire attacks during remaining freeze",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,redHeroConditions:{frozenTurns:3}};
 const step=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(step.accepted);
 assert.equal(step.run.hero.moves[0]?.pp,22);assert.equal(step.run.hero.hp,100);assert.equal(step.run.redHeroConditions?.frozenTurns,2);
 assert.equal(step.run.enemies[0]?.redMoves?.[0]?.pp,22);
 const stairs=stepSkyDungeon({...step.run,hero:{...step.run.hero,...step.run.floor.stairs}},{type:"stairs",expectedRevision:1},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redHeroConditions?.frozenTurns,undefined);
});
test("severe poison on the team prevents passive healing and damages every two turns",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,enemies:[],hero:{...run.hero,hp:60},recoveryCarry:199,redHeroConditions:{residualStatus:"bad-poison",residualCountdown:0}};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.hp,54);assert.equal(first.run.redHeroConditions?.residualCountdown,2);
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);assert.equal(second.run.hero.hp,54);
 const third=stepSkyDungeon(second.run,{type:"wait",expectedRevision:2},opts);assert.ok(third.accepted);assert.equal(third.run.hero.hp,48);
});

test("hostile Confuse Ray persists confusion and redirected empty attacks spend PP without hitting allies",()=>{
 const {run,opts}=hostileFixture(13);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const duration=first.run.redHeroConditions?.confusionTurns??0;assert.ok(duration>=7&&duration<=12);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,12);
 const state:DungeonRun={...first.run,enemies:[]};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:1} as const;
 const result=stepSkyDungeon(state,action,opts);assert.ok(result.accepted);
 assert.equal(result.run.hero.moves[0]?.pp,21);assert.equal(result.run.redHeroConditions?.confusionTurns,duration-1);
 assert.ok(result.events.some(e=>e.type==="confused-action"&&e.entityId==="hero"));
 assert.ok(!result.events.some(e=>e.type==="hit"));
 assert.deepEqual(result,stepSkyDungeon(state,action,opts));assert.equal(stepSkyDungeon(result.run,action,opts).accepted,false);
});
test("confused leader cannot swap with a companion, ticks on wait and clears at stairs",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,enemies:[],redHeroConditions:{confusionTurns:1},storyCompanionPosition:{x:2,y:2},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}};
 const step=stepSkyDungeon(state,{type:"walk",dx:1,dy:0,expectedRevision:0},opts);assert.ok(step.accepted);
 assert.notDeepEqual({x:step.run.hero.x,y:step.run.hero.y},state.storyCompanionPosition);
 assert.equal(step.run.redHeroConditions?.confusionTurns,0);assert.ok(step.events.some(e=>e.type==="status-ended"&&e.status==="confusion"));
 const stairs=stepSkyDungeon({...step.run,hero:{...step.run.hero,...step.run.floor.stairs},redHeroConditions:{confusionTurns:7}},{type:"stairs",expectedRevision:1},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redHeroConditions?.confusionTurns,undefined);
});
test("confused enemy on the original seventy-percent skip branch wanders instead of attacking",()=>{
 const {run,opts}=hostileFixture();
 const seed=Array.from({length:100},(_,i)=>i).find(seed=>redPilotRoll({...run,seed},"confusion-ai","enemy",100)<70)!;
 assert.notEqual(seed,undefined);
 const state:DungeonRun={...run,seed,enemies:run.enemies.map(e=>({...e,confusionTurns:2}))};
 const step=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(step.accepted);
 assert.equal(step.run.hero.hp,100);assert.equal(step.run.enemies[0]?.redMoves?.[0]?.pp,22);
 assert.equal(step.run.enemies[0]?.confusionTurns,1);
 assert.ok(step.events.some(e=>e.type==="confused-action"&&e.entityId==="enemy"));
 assert.ok(!step.events.some(e=>e.type==="enemy-move"||e.type==="enemy-hit"));
 assert.notDeepEqual({x:step.run.enemies[0]?.x,y:step.run.enemies[0]?.y},{x:run.hero.x,y:run.hero.y});
});
test("confused companion on skip branch takes only a safe step and keeps independent PP",()=>{
 const ctx:RedMovePilotContext={...context,enemyMovesEnabled:true};
 const base=initializeRedMovePilot({...fixture(),storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}},red,ctx);
 const seed=Array.from({length:100},(_,i)=>i).find(seed=>redPilotRoll({...base,seed},"confusion-ai","story-companion",100)<70)!;
 assert.notEqual(seed,undefined);
 const state:DungeonRun={...base,seed,redCompanionConditions:{confusionTurns:2},enemies:base.enemies.map(e=>({...e,sleepTurns:3}))};
 const step=stepSkyDungeon(state,{type:"wait",expectedRevision:0},{...options,redMoveCombat:ctx});assert.ok(step.accepted);
 assert.deepEqual(step.run.redMovePilot?.companionLearning?.slots,base.redMovePilot?.companionLearning?.slots);
 assert.equal(step.run.redCompanionConditions?.confusionTurns,1);assert.ok(step.events.some(e=>e.type==="confused-action"&&e.entityId==="story-companion"));
 assert.ok(!step.events.some(e=>e.type==="companion-hit"||e.type==="companion-move"));
 assert.notDeepEqual(step.run.storyCompanionPosition,{x:state.hero.x,y:state.hero.y});
});

test("Ice Beam travels ten tiles in the real reducer and cannot pass a companion",()=>{
 const {run,opts}=hostileFixture();
 const floor:DungeonFloor={...run.floor,width:15,height:5,rows:["###############","#.............#","#.............#","#............>#","###############"],rooms:[{id:0,x:1,y:1,width:13,height:3}],spawn:{x:1,y:2},stairs:{x:13,y:3}};
 const state:DungeonRun={...run,floor,hero:{...run.hero,...floor.spawn,moves:[{name:"Ice Beam",pp:8,maxPp:8,power:15,range:10}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[345]},enemies:run.enemies.map(e=>({...e,x:11,y:2,redMoves:[]}))};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const result=stepSkyDungeon(state,action,opts);assert.ok(result.accepted);
 assert.equal(result.run.hero.moves[0]?.pp,7);assert.ok(result.run.enemies[0]!.hp<100);
 assert.ok(result.events.some(e=>e.type==="hit"&&e.entityId==="enemy"));
 const blocked:DungeonRun={...state,storyCompanionPosition:{x:5,y:2}};
 const rejected=stepSkyDungeon(blocked,action,opts);assert.equal(rejected.accepted,false);assert.equal(rejected.run,blocked);
 assert.equal(rejected.run.hero.moves[0]?.pp,8);
});

test("hostile flinch prevents leader attacks without PP and expires on two opportunities",()=>{
 const {run,opts}=hostileFixture(63);
 const seed=Array.from({length:100},(_,i)=>i).find(seed=>redPilotRoll({...run,seed},"secondary",JSON.stringify(["enemy",JSON.stringify(["enemy","hero"])]),100)<20)!;
 assert.notEqual(seed,undefined);
 const first=stepSkyDungeon({...run,seed},{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.flinchTurns,2);
 let state:DungeonRun={...first.run,enemies:[]};
 for(let i=0;i<2;i++){
  const step=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:state.revision},opts);assert.ok(step.accepted);
  assert.equal(step.run.hero.moves[0]?.pp,22);assert.equal(step.run.redHeroConditions?.flinchTurns,1-i);
  assert.equal(step.events.some(e=>e.type==="status-ended"&&e.status==="flinch"),i===1);state=step.run;
 }
});
test("bound leader cannot walk but can use moves, and receives residual constriction ticks",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:80},redHeroConditions:{constrictionTurns:5,constrictionCountdown:0},enemies:run.enemies.map(e=>({...e,sleepTurns:6}))};
 const first=stepSkyDungeon(state,{type:"walk",dx:0,dy:1,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.deepEqual({x:first.run.hero.x,y:first.run.hero.y},{x:state.hero.x,y:state.hero.y});
 assert.equal(first.run.redHeroConditions?.constrictionTurns,4);assert.equal(first.run.redHeroConditions?.constrictionCountdown,2);
 assert.ok(first.events.some(e=>e.type==="residual-damage"&&e.status==="constriction"&&e.amount===5));
 const second=stepSkyDungeon(first.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.hero.moves[0]?.pp,21);assert.ok(second.events.some(e=>e.type==="hit"));
 assert.equal(second.run.redHeroConditions?.constrictionCountdown,1);
 const stairs=stepSkyDungeon({...second.run,hero:{...second.run.hero,...second.run.floor.stairs}},{type:"stairs",expectedRevision:2},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redHeroConditions?.constrictionTurns,undefined);
});
test("bound enemy cannot approach and a residual KO does not grant EXP",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,x:3,y:2,constrictionTurns:5,constrictionCountdown:0}))};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.enemies[0]?.x,3);assert.equal(first.run.enemies[0]?.hp,95);assert.equal(first.run.enemies[0]?.constrictionTurns,4);
 const lethal={...first.run,enemies:first.run.enemies.map(e=>({...e,hp:3,constrictionCountdown:0,redMoveHit:true as const}))};
 const second=stepSkyDungeon(lethal,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies.length,0);assert.equal(second.run.hero.dungeonExperience,state.hero.dungeonExperience);
 assert.ok(second.events.some(e=>e.type==="enemy-fainted"));
});
test("leader drain heals only missing HP and reports one healing event",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:99,moves:[{name:"Absorb",pp:18,maxPp:18,power:1,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[135]},enemies:run.enemies.map(e=>({...e,sleepTurns:3}))};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.hero.hp,100);assert.equal(result.run.hero.moves[0]?.pp,17);
 assert.deepEqual(result.events.filter(e=>e.type==="move-heal"),[{type:"move-heal",entityId:"hero",moveId:135,amount:1}]);
});
test("companion drain heals its own HP and hostile drain heals only the enemy",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,storyCompanionVitals:{hp:1,maxHp:28},redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:135,pp:18,maxPp:18}]}},enemies:base.enemies.map(e=>({...e,sleepTurns:3}))};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(first.accepted);
 assert.ok(first.run.storyCompanionVitals!.hp>1);assert.equal(first.run.redMovePilot?.companionLearning?.slots[0]?.pp,17);
 assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="story-companion"));
 const {run,opts}=hostileFixture(135);
 const enemyState={...run,enemies:run.enemies.map(e=>({...e,hp:50}))};
 const second=stepSkyDungeon(enemyState,{type:"wait",expectedRevision:0},opts);assert.ok(second.accepted);
 assert.ok(second.run.enemies[0]!.hp>50);assert.ok(second.run.hero.hp<100);assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,17);
 assert.ok(second.events.some(e=>e.type==="move-heal"&&e.entityId==="enemy"));
});

test("leader multi-hit consumes one PP and turn, marks hit history and replays deterministically",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Fury Swipes",pp:19,maxPp:19,power:4,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[312]},enemies:run.enemies.map(e=>({...e,hp:500,maxHp:500,sleepTurns:3}))};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const result=stepSkyDungeon(state,action,opts);assert.ok(result.accepted);
 const hits=result.events.flatMap(e=>e.type==="hit"?[e.amount]:[]);
 assert.ok(hits.length>=2&&hits.length<=5);
 assert.equal(result.run.enemies[0]?.hp,500-hits.reduce((a,b)=>a+b,0));
 assert.equal(result.run.enemies[0]?.redMoveHit,true);
 assert.equal(result.run.hero.moves[0]?.pp,18);assert.equal(result.run.turn,state.turn+1);assert.equal(result.run.revision,state.revision+1);
 assert.deepEqual(result,stepSkyDungeon(state,action,opts));assert.equal(stepSkyDungeon(result.run,action,opts).accepted,false);
});
test("chain KO grants EXP only once, even with several remaining planned strikes",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Double Kick",pp:14,maxPp:14,power:6,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[222]},enemies:run.enemies.map(e=>({...e,hp:1,sleepTurns:3}))};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const result=stepSkyDungeon(state,action,opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);assert.equal(result.events.filter(e=>e.type==="hit").length,1);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
 const single=stepSkyDungeon({...run,enemies:state.enemies},action,opts);assert.ok(single.accepted);
 assert.equal(result.run.hero.dungeonExperience,single.run.hero.dungeonExperience);
 assert.equal(result.run.hero.moves[0]?.pp,13);
});
test("companion and hostile double attacks use independent PP and one action per actor",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:222,pp:14,maxPp:14}]}},enemies:base.enemies.map(e=>({...e,hp:500,maxHp:500,sleepTurns:3}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(result.accepted);
 assert.equal(result.events.filter(e=>e.type==="companion-hit").length,2);
 assert.equal(result.events.filter(e=>e.type==="companion-move").length,1);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,13);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 const {run,opts}=hostileFixture(222);
 const enemy=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(enemy.accepted);
 assert.equal(enemy.events.filter(e=>e.type==="enemy-move").length,1);
 assert.equal(enemy.events.filter(e=>e.type==="enemy-hit").length,2);
 assert.equal(enemy.run.enemies[0]?.redMoves?.[0]?.pp,13);
 assert.equal(enemy.run.hero.moves[0]?.pp,22);
});

test("leader self boosts work on an empty floor, persist in JSON and clear at stairs",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,enemies:[],hero:{...run.hero,moves:[{name:"Swords Dance",pp:17,maxPp:17,power:0,range:1},{name:"Double Team",pp:17,maxPp:17,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[181,56]}};
 const first=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroOffense?.attackStage,12);assert.equal(first.run.hero.moves[0]?.pp,16);
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const next=stepSkyDungeon(saved,{type:"move",slot:1,dx:1,dy:0,expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.redHeroOffense?.attackStage,12);assert.equal(next.run.redHeroConditions?.evasionStage,11);
 assert.ok(next.events.some(e=>e.type==="stat-changed"&&e.entityId==="hero"&&e.stat==="evasion"));
 const stairs=stepSkyDungeon({...next.run,hero:{...next.run.hero,...next.run.floor.stairs}},{type:"stairs",expectedRevision:2},opts);assert.ok(stairs.accepted);
 assert.equal(stairs.run.redHeroOffense?.attackStage,10);assert.equal(stairs.run.redHeroConditions?.evasionStage??10,10);
});
test("hostile self buff affects only the enemy and spends its own PP",()=>{
 const {run,opts}=hostileFixture(319);
 const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.specialAttackStage,11);assert.equal(result.run.enemies[0]?.specialDefenseStage,11);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,18);assert.equal(result.run.hero.hp,100);
 assert.equal(result.run.redHeroOffense?.specialAttackStage??10,10);
 assert.equal(result.events.filter(e=>e.type==="stat-changed"&&e.entityId==="enemy").length,2);
});
test("hostile Fake Tears and Sand Attack persist separate target stages through consecutive turns",()=>{
 const {run,opts}=hostileFixture(33);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.specialDefenseStage,8);assert.equal(first.run.hero.hp,100);
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const second=stepSkyDungeon({...saved,enemies:saved.enemies.map(e=>({...e,redMoves:[{moveId:142,pp:22,maxPp:22}]}))},{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redHeroConditions?.accuracyStage,9);assert.equal(second.run.redHeroConditions?.specialDefenseStage,8);
 assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,21);
});
test("companion Calm Mind persists both stages without raising the leader stats",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:319,pp:19,maxPp:19}]}},enemies:base.enemies.map(e=>({...e,sleepTurns:3}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(result.accepted);
 assert.equal(result.run.redCompanionOffense?.specialAttackStage,11);assert.equal(result.run.redCompanionConditions?.specialDefenseStage,11);
 assert.equal(result.run.redHeroOffense?.specialAttackStage??10,10);assert.equal(result.run.redHeroConditions?.specialDefenseStage??10,10);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,18);
 assert.equal(result.events.filter(e=>e.type==="stat-changed"&&e.entityId==="story-companion").length,2);
});

test("hostile Charm halves leader attack cumulatively, persists through JSON, and resets at stairs",()=>{
 const {run,opts}=hostileFixture(11);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.attackMultiplierQ8,128);assert.equal(first.run.hero.hp,100);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,21);
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const second=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redHeroConditions?.attackMultiplierQ8,64);assert.equal(second.run.redHeroOffense?.attackStage??10,10);
 assert.ok(second.events.some(e=>e.type==="stat-multiplier-changed"&&e.entityId==="hero"&&e.previousQ8===128&&e.nextQ8===64));
 const stairs=stepSkyDungeon({...second.run,hero:{...second.run.hero,...second.run.floor.stairs}},{type:"stairs",expectedRevision:2},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redHeroConditions?.attackMultiplierQ8??256,256);
});
test("leader Screech and companion Charm preserve independent target multipliers in actual reducer",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,hero:{...base.hero,moves:[{name:"Screech",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...pilot,heroMoveIds:[27],companionLearning:{...partner,slots:[{moveId:11,pp:22,maxPp:22}]}},enemies:base.enemies.map(e=>({...e,sleepTurns:3}))};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.defenseMultiplierQ8,64);assert.equal(result.run.enemies[0]?.attackMultiplierQ8,128);
 assert.equal(result.run.hero.moves[0]?.pp,21);assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.equal(result.run.enemies[0]?.hp,state.enemies[0]?.hp);
 assert.equal(result.events.filter(e=>e.type==="stat-multiplier-changed").length,2);
});

const speedUp={up:[10,0,0,0,0],down:[0,0,0,0,0]};
const speedDown={up:[0,0,0,0,0],down:[8,0,0,0,0]};
test("fractional clock is opt-in at initialization and cannot silently migrate between contexts",()=>{
 const legacy=hostileFixture(217),speed=hostileFixture(217,true);
 assert.equal(legacy.run.redSpeedPhase,undefined);assert.equal(speed.run.redSpeedPhase,3);
 assert.throws(()=>stepSkyDungeon(speed.run,{type:"wait",expectedRevision:0},legacy.opts),/red-speed-context-mismatch/);
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...context,speedClockEnabled:true}),/red-speed-requires-hostile-pilot/);
 const a={type:"wait",expectedRevision:0} as const;
 const result=stepSkyDungeon(speed.run,a,speed.opts);assert.ok(result.accepted);
 assert.equal(result.run.redSpeedPhase,7);assert.equal(result.run.revision,1);assert.equal(result.run.turn,1);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,1);
});
test("fast enemy acts twice between leader inputs with one public revision and one hunger charge",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,redSpeed:speedUp}))};
 const action={type:"wait",expectedRevision:0} as const;
 const result=stepSkyDungeon(state,action,opts);assert.ok(result.accepted);
 assert.equal(result.run.redSpeedPhase,7);assert.equal(result.run.turn,1);assert.equal(result.run.revision,1);
 assert.equal(result.run.belly,100);assert.equal(result.run.bellyDebtTenths,1);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,18);
 assert.equal(result.run.enemies[0]?.redSpeed?.up[0],8);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,2);
 assert.equal(result.run.redHeroOffense?.attackStage,8);
 assert.deepEqual(result,stepSkyDungeon(state,action,opts));
 const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
 assert.deepEqual(stepSkyDungeon(saved,action,opts),{accepted:false,reason:"stale",run:saved});
 assert.deepEqual(state.enemies[0]?.redSpeed,speedUp);
});
test("fast leader gets a separate input and PP per eligible phase while normal enemy waits",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,redHeroConditions:{redSpeed:speedUp}};
 const first=stepSkyDungeon(state,{type:"move",slot:1,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redSpeedPhase,5);assert.equal(first.run.hero.moves[1]?.pp,19);
 assert.equal(first.events.filter(e=>e.type==="enemy-move").length,1);
 const second=stepSkyDungeon(first.run,{type:"move",slot:1,dx:1,dy:0,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redSpeedPhase,7);assert.equal(second.run.hero.moves[1]?.pp,18);
 assert.equal(second.events.filter(e=>e.type==="enemy-move").length,0);
 assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,19);
 assert.equal(second.run.redHeroConditions?.redSpeed?.up[0],8);
 assert.equal(second.run.revision,2);assert.equal(second.run.turn,2);assert.equal(second.run.bellyDebtTenths,2);
});
test("slow leader yields two normal hostile opportunities, and slow enemy does not tick on skipped phases",()=>{
 const {run,opts}=hostileFixture(217,true);
 const slow:DungeonRun={...run,redSpeedPhase:7,redHeroConditions:{redSpeed:speedDown}};
 const result=stepSkyDungeon(slow,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redSpeedPhase,15);assert.equal(result.run.redHeroConditions?.redSpeed?.down[0],7);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,2);
 const enemySlow:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,redSpeed:speedDown,sleepTurns:3}))};
 const first=stepSkyDungeon(enemySlow,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.enemies[0]?.sleepTurns,3);assert.equal(first.run.enemies[0]?.redSpeed?.down[0],8);
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.sleepTurns,2);assert.equal(second.run.enemies[0]?.redSpeed?.down[0],7);
});
test("autonomous poison KO awards no EXP and emits only one faint event",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,hp:3,redSpeed:speedUp,sleepTurns:4,residualStatus:"poison" as const,residualCountdown:2,redMoveHit:true as const}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);
 assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
 assert.equal(result.events.filter(e=>e.type==="residual-damage").length,1);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,0);
 assert.equal(result.run.turn,1);assert.equal(result.run.revision,1);
});
test("fast companion spends its own PP twice, and inactive slow companion cannot be swapped",()=>{
 const {run,opts}=hostileFixture(217,true);
 const partner=companionCombatFixture().redMovePilot!.companionLearning!;
 const state:DungeonRun={...run,storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400},redMovePilot:{...run.redMovePilot!,companionLearning:partner},redCompanionConditions:{redSpeed:speedUp},enemies:run.enemies.map(e=>({...e,hp:500,maxHp:500,sleepTurns:5}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.events.filter(e=>e.type==="companion-move").length,2);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,20);
 assert.equal(result.run.redCompanionConditions?.redSpeed?.up[0],8);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 const slow:DungeonRun={...state,storyCompanionPosition:{x:1,y:3},redCompanionConditions:{redSpeed:speedDown}};
 const blocked=stepSkyDungeon(slow,{type:"walk",dx:0,dy:1,expectedRevision:0},opts);
 assert.deepEqual(blocked,{accepted:false,reason:"blocked",run:slow});
});
test("expired speed timers change the next leader phase and stairs reset the clock",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,redSpeedPhase:5,redHeroConditions:{redSpeed:{...speedUp,up:[1,0,0,0,0]}}};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redHeroConditions?.redSpeed?.up[0],0);assert.equal(result.run.redSpeedPhase,7);
 const stairs=stepSkyDungeon({...result.run,hero:{...result.run.hero,...result.run.floor.stairs}},{type:"stairs",expectedRevision:1},opts);
 assert.ok(stairs.accepted);assert.equal(stairs.run.redSpeedPhase,3);
 assert.equal(stairs.run.redHeroConditions?.redSpeed,undefined);
 assert.equal(stairs.run.hero.moves[0]?.pp,22);
});

test("autonomous hostile KO ends the run at the current public turn without another input",()=>{
 const {run,opts}=hostileFixture(154,true);
 const state:DungeonRun={...run,hero:{...run.hero,hp:1},enemies:run.enemies.map(e=>({...e,redSpeed:speedUp,sleepTurns:1}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.status,"fainted");assert.equal(result.run.hero.hp,0);
 assert.equal(result.run.turn,1);assert.equal(result.run.revision,1);
 assert.deepEqual(result.events.filter(e=>e.type==="fainted"),[{type:"fainted",value:1}]);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,1);
});
test("invalid actions never advance the fractional clock, counters, PP, or hunger",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,redHeroConditions:{redSpeed:speedUp}};
 const invalid=stepSkyDungeon(state,{type:"move",slot:99,dx:1,dy:0,expectedRevision:0},opts);
 assert.deepEqual(invalid,{accepted:false,reason:"invalid",run:state});
 assert.equal(state.redSpeedPhase,3);assert.equal(state.redHeroConditions?.redSpeed?.up[0],10);
 assert.equal(state.hero.moves[0]?.pp,22);assert.equal(state.belly,100);
});

test("leader Agility accelerates itself and nearby companion with one PP and earlier next input",()=>{
 const {run,opts}=hostileFixture(217,true),partner=companionCombatFixture().redMovePilot!.companionLearning!;
 const state:DungeonRun={...run,enemies:[],hero:{...run.hero,moves:[{name:"Agility",pp:22,maxPp:22,power:0,range:1}]},storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400},redMovePilot:{...run.redMovePilot!,heroMoveIds:[95],companionLearning:partner}};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.ok((result.run.redHeroConditions?.redSpeed?.up[0]??0)>=9);
 assert.ok((result.run.redCompanionConditions?.redSpeed?.up[0]??0)>=9);
 assert.equal(result.run.hero.moves[0]?.pp,21);assert.equal(result.run.redSpeedPhase,5);
 assert.equal(result.run.revision,1);assert.equal(result.run.bellyDebtTenths,1);
 assert.deepEqual(result.events.filter(e=>e.type==="speed-changed").map(e=>e.entityId),["hero","story-companion"]);
});
test("Dragon Dance increases only own physical attack and speed",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,enemies:[],hero:{...run.hero,moves:[{name:"Dragon Dance",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[343]}};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redHeroOffense?.attackStage,11);assert.equal(result.run.redHeroOffense?.specialAttackStage,10);
 assert.ok((result.run.redHeroConditions?.redSpeed?.up[0]??0)>=9);assert.equal(result.run.redSpeedPhase,5);
 assert.equal(result.run.hero.moves[0]?.pp,21);
});
test("hostile Scary Face slows leader and changes subsequent input frequency",()=>{
 const {run,opts}=hostileFixture(106,true);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redSpeedPhase,7);assert.ok((first.run.redHeroConditions?.redSpeed?.down[0]??0)>=7);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,13);
 assert.equal(first.run.hero.hp,100);
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const second=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redSpeedPhase,15);assert.equal(second.run.revision,2);
 assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,13);
});
test("Icy Wind applies speed reduction through damage and keeps enemy from acting on skipped phase",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Icy Wind",pp:13,maxPp:13,power:6,range:10}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[97]}};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.ok(result.run.enemies[0]!.hp<100);
 assert.ok((result.run.enemies[0]?.redSpeed?.down[0]??0)>=7);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,20);
 assert.equal(result.run.hero.moves[0]?.pp,12);
 assert.equal(result.events.filter(e=>e.type==="enemy-move").length,0);
});
test("hostile Agility buffs only same-room enemy faction and never the hero",()=>{
 const {run,opts}=hostileFixture(95,true);
 const state:DungeonRun={...run,enemies:[run.enemies[0]!,{...run.enemies[0]!,id:"ally-enemy",x:3,y:2,redMoves:[],sleepTurns:5}]};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.ok((result.run.enemies[0]?.redSpeed?.up[0]??0)>0);
 assert.ok((result.run.enemies[1]?.redSpeed?.up[0]??0)>0);
 assert.equal(result.run.redHeroConditions?.redSpeed,undefined);
 assert.ok(result.events.some(e=>e.type==="speed-changed"&&e.entityId==="ally-enemy"));
 assert.ok(!result.events.some(e=>e.type==="speed-changed"&&e.entityId==="hero"));
});
test("legacy hostile spawn excludes speed moves and cannot execute injected speed slot",()=>{
 const legacy=hostileFixture(106);
 assert.deepEqual(legacy.run.enemies[0]?.redMoves,[]);
 const state:DungeonRun={...legacy.run,hero:{...legacy.run.hero,moves:[{name:"Scary Face",pp:14,maxPp:14,power:0,range:1}]},redMovePilot:{...legacy.run.redMovePilot!,heroMoveIds:[106]}};
 assert.deepEqual(stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},legacy.opts),{accepted:false,reason:"invalid",run:state});
});

test("Bubble checks ten percent only after damage and Icy Wind always slows without a secondary roll",()=>{
 const base=fixture(),actor={...base.hero,level:5,teamMember:true,specialAttack:10,specialDefense:10,types:["TYPE_NORMAL","TYPE_NONE"] as const};
 const target={...base.enemies[0]!,hp:500,maxHp:500,level:3,teamMember:false,specialAttack:5,specialDefense:5,types:["TYPE_NORMAL","TYPE_NONE"] as const};
 const request={catalog:moves,floor:base.floor,actor,targets:[target],dx:1,dy:0,slot:0,hasSpeed:true};
 for(const n of [9,10]){
  const result=executeRedMove({...request,slots:[{moveId:16,pp:15,maxPp:15}],roll(kind){return kind==="secondary"?n:kind==="variance"?8192:0;}});
  assert.ok(result.accepted);assert.ok(result.targets[0]!.hp<500);
  assert.equal(result.targets[0]?.redSpeed?.down[0],n===9?7:undefined);
 }
 const wind=executeRedMove({...request,slots:[{moveId:97,pp:13,maxPp:13}],roll(kind){if(kind==="secondary")throw Error("guaranteed effect");return kind==="variance"?8192:0;}});
 assert.ok(wind.accepted);assert.equal(wind.targets[0]?.redSpeed?.down[0],7);
});
test("Agility selects only living same-room allies and avoids refreshing capped speed",()=>{
 const base=fixture(),actor={...base.hero,level:5,teamMember:true,specialAttack:10,specialDefense:10,types:["TYPE_NORMAL","TYPE_NONE"] as const};
 const floor:DungeonFloor={...base.floor,width:8,rows:["########","#......#","#......#","#..>...#","########"],rooms:[{id:0,x:1,y:1,width:3,height:3},{id:1,x:5,y:1,width:2,height:3}]};
 const result=executeRedMove({catalog:moves,floor,actor,targets:[],dx:1,dy:0,slot:0,hasSpeed:true,slots:[{moveId:95,pp:22,maxPp:22}],speedAllies:[{id:"near",x:2,y:3,hp:10},{id:"far",x:5,y:2,hp:10},{id:"dead",x:2,y:1,hp:0},{id:"capped",x:3,y:2,hp:10,redSpeed:{up:[8,8,8,0,0],down:[0,0,0,0,0]}}],roll:()=>0});
 assert.ok(result.accepted);assert.equal(result.slots[0]?.pp,21);
 assert.deepEqual(redSpeedPatches(result).allies.map(a=>a.id),["near"]);
 assert.equal(redSpeedPatches(result).self?.up[0],9);
});
test("speed learning is deferred in ordinary pilot and equipped in temporal pilot",()=>{
 const catalog:RedMoveCatalog={...moves,learnset(pmdId){return {pmdId,speciesKey:"speed-fixture",tmHm:[],levelUp:[{moveId:95,level:5}]};}};
 const input={catalog,pmdId:1,state:{slots:[],pending:[],deferred:[]},fromLevel:4,toLevel:5,hasWeights:false};
 assert.equal(redCanEquip(catalog,95,false),false);assert.equal(redCanEquip(catalog,95,false,true),true);
 assert.deepEqual(advanceRedMoveLearning(input).state.deferred,[95]);
 assert.deepEqual(advanceRedMoveLearning({...input,hasSpeed:true}).state.slots,[{moveId:95,pp:22,maxPp:22}]);
});
test("companion Agility applies actual speed patches to itself and leader without spending leader PP",()=>{
 const {run,opts}=hostileFixture(217,true),partner=companionCombatFixture().redMovePilot!.companionLearning!;
 const state:DungeonRun={...run,storyCompanionPosition:{x:2,y:3},storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400},redMovePilot:{...run.redMovePilot!,companionLearning:{...partner,slots:[{moveId:95,pp:22,maxPp:22}]}},enemies:run.enemies.map(e=>({...e,sleepTurns:3}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redSpeedPhase,5);assert.equal(result.run.hero.moves[0]?.pp,22);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.ok((result.run.redHeroConditions?.redSpeed?.up[0]??0)>=9);
 assert.ok((result.run.redCompanionConditions?.redSpeed?.up[0]??0)>=9);
});

test("leader Leech Seed spends one PP and drains periodically across save and reload",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:50,moves:[{name:"Leech Seed",pp:17,maxPp:17,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[329]},enemies:run.enemies.map(e=>({...e,sleepTurns:6}))};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const first=stepSkyDungeon(state,action,opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,16);assert.equal(first.run.enemies[0]?.hp,90);
 assert.equal(first.run.enemies[0]?.leechSeed?.sourceId,"hero");assert.equal(first.run.enemies[0]?.leechSeed?.countdown,2);
 assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="hero"&&e.amount===10));
 assert.deepEqual(first,stepSkyDungeon(state,action,opts));
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const second=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);assert.equal(second.run.enemies[0]?.hp,90);
 const third=stepSkyDungeon(second.run,{type:"wait",expectedRevision:2},opts);assert.ok(third.accepted);assert.equal(third.run.enemies[0]?.hp,80);
 assert.equal(third.run.hero.moves[0]?.pp,16);
});
test("seed KO awards no combat EXP and heals source by fixed amount",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:50},enemies:run.enemies.map(e=>({...e,hp:3,sleepTurns:4,redMoveHit:true as const,leechSeed:{sourceId:"hero",turns:11,countdown:0}}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
 assert.ok(result.events.some(e=>e.type==="move-heal"&&e.entityId==="hero"&&e.amount===10));
 assert.ok(result.events.some(e=>e.type==="residual-damage"&&e.status==="leech-seed"&&e.amount===3));
});
test("hostile Leech Seed transfers HP only to enemy and releases on stairs or missing source",()=>{
 const {run,opts}=hostileFixture(329);
 const state:DungeonRun={...run,hero:{...run.hero,speciesId:4},enemies:run.enemies.map(e=>({...e,hp:50}))};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.leechSeed?.sourceId,"enemy");
 assert.equal(first.run.enemies[0]?.hp,60);assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,16);
 assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="enemy"&&e.amount===10));
 const absent=stepSkyDungeon({...first.run,enemies:[]},{type:"wait",expectedRevision:1},opts);assert.ok(absent.accepted);
 assert.equal(absent.run.redHeroConditions?.leechSeed,null);
 assert.ok(absent.events.some(e=>e.type==="status-ended"&&e.status==="leech-seed"));
 const stairs=stepSkyDungeon({...first.run,hero:{...first.run.hero,...first.run.floor.stairs}},{type:"stairs",expectedRevision:1},opts);assert.ok(stairs.accepted);
 assert.equal(stairs.run.redHeroConditions?.leechSeed,undefined);
});
test("hostile Block stops walking but permits attacks and does not cause residual damage",()=>{
 const {run,opts}=hostileFixture(194);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.ok((first.run.redHeroConditions?.immobilizedTurns??0)>=3);
 const second=stepSkyDungeon({...first.run,enemies:first.run.enemies.map(e=>({...e,sleepTurns:6}))},{type:"walk",dx:0,dy:1,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.hero.x,first.run.hero.x);assert.equal(second.run.hero.y,first.run.hero.y);
 assert.ok(!second.events.some(e=>e.type==="residual-damage"));
 const third=stepSkyDungeon(second.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:2},opts);assert.ok(third.accepted);
 assert.equal(third.run.hero.moves[0]?.pp,21);assert.ok(third.events.some(e=>e.type==="hit"));
});
test("slow seeded enemy does not drain on a skipped phase",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,sleepTurns:6,redSpeed:speedDown,leechSeed:{sourceId:"hero",turns:11,countdown:0}}))};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.enemies[0]?.hp,100);assert.equal(first.run.enemies[0]?.leechSeed?.turns,11);
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.hp,90);assert.equal(second.run.enemies[0]?.leechSeed?.turns,10);
});

test("companion Leech Seed heals the companion rather than leader",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,storyCompanionVitals:{hp:1,maxHp:28},redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:329,pp:17,maxPp:17}]}},enemies:base.enemies.map(e=>({...e,sleepTurns:6}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.leechSeed?.sourceId,"story-companion");
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,16);
 assert.ok(result.events.some(e=>e.type==="move-heal"&&e.entityId==="story-companion"&&e.amount===10));
 assert.ok(!result.events.some(e=>e.type==="move-heal"&&e.entityId==="hero"));
});

test("leader Wrap creates reciprocal locks and spends only one PP across JSON reload and expiration",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Wrap",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[294]}};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const first=stepSkyDungeon(state,action,opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,21);
 assert.equal(first.run.redHeroConditions?.wrap?.role,"source");assert.equal(first.run.redHeroConditions?.wrap?.peerId,"enemy");
 assert.equal(first.run.enemies[0]?.wrap?.role,"target");assert.equal(first.run.enemies[0]?.hp,94);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,22);
 assert.deepEqual(first,stepSkyDungeon(state,action,opts));
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const next=stepSkyDungeon(saved,{...action,expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.hero.moves[0]?.pp,21);assert.equal(next.run.enemies[0]?.hp,94);
 assert.equal(next.events.filter(e=>e.type==="enemy-move").length,0);
 let current=next.run;
 while(current.redHeroConditions?.wrap){const turn=stepSkyDungeon(current,{type:"wait",expectedRevision:current.revision},opts);assert.ok(turn.accepted);current=turn.run;assert.ok(current.turn<=5);}
 assert.equal(current.redHeroConditions?.wrap,null);assert.equal(current.enemies[0]?.wrap,null);
});
test("hostile Wrap immobilizes both leader and hostile source without spending further PP",()=>{
 const {run,opts}=hostileFixture(294);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroConditions?.wrap?.peerId,"enemy");assert.equal(first.run.redHeroConditions?.wrap?.role,"target");
 assert.equal(first.run.enemies[0]?.wrap?.role,"source");assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,21);
 assert.ok(first.events.some(e=>e.type==="residual-damage"&&e.status==="wrap"&&e.entityId==="hero"&&e.amount===6));
 const next=stepSkyDungeon(first.run,{type:"walk",dx:0,dy:1,expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.hero.x,run.hero.x);assert.equal(next.run.hero.y,run.hero.y);assert.equal(next.run.enemies[0]?.redMoves?.[0]?.pp,21);
 const attack=stepSkyDungeon(next.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:2},opts);assert.ok(attack.accepted);
 assert.equal(attack.run.hero.moves[0]?.pp,22);
});
test("companion Wrap in ordinary pilot blocks enemy action and its own next move",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:294,pp:22,maxPp:22}]}}};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(first.accepted);
 assert.equal(first.run.redCompanionConditions?.wrap?.role,"source");
 assert.equal(first.run.enemies[0]?.wrap?.peerId,"story-companion");
 assert.equal(first.run.enemies[0]?.hp,94);
 assert.ok(!first.events.some(e=>e.type==="enemy-hit"||e.type==="enemy-hit-companion"));
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},options);assert.ok(second.accepted);
 assert.equal(second.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.ok(!second.events.some(e=>e.type==="companion-move"||e.type==="companion-hit"));
});
test("Wrap residual KO grants no combat EXP and releases leader immediately",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Wrap",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[294]},enemies:run.enemies.map(e=>({...e,hp:3,redMoveHit:true as const}))};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);assert.equal(result.run.redHeroConditions?.wrap,null);
 assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
});
test("replacement by Block releases a Wrap pair in the same committed turn",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,hero:{...base.hero,moves:[{name:"Wrap",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...pilot,heroMoveIds:[294],companionLearning:{...partner,slots:[{moveId:194,pp:12,maxPp:12}]}}};
 const result=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);assert.ok(result.accepted);
 assert.equal(result.run.redHeroConditions?.wrap,null);assert.equal(result.run.enemies[0]?.wrap,null);
 assert.ok((result.run.enemies[0]?.immobilizedTurns??0)>0);
 assert.ok(!result.events.some(e=>e.type==="residual-damage"&&e.status==="wrap"));
});
test("Wrap victim skipped by temporal clock neither takes damage nor loses timer until eligible",()=>{
 const {run,opts}=hostileFixture(217,true);
 const state:DungeonRun={...run,hero:{...run.hero,moves:[{name:"Wrap",pp:22,maxPp:22,power:0,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[294]},enemies:run.enemies.map(e=>({...e,redSpeed:speedDown}))};
 const first=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.enemies[0]?.hp,100);const turns=first.run.enemies[0]?.wrap?.turns;assert.ok(turns&&turns>=3);
 const second=stepSkyDungeon(first.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.hp,94);assert.equal(second.run.enemies[0]?.wrap?.turns,turns-1);
 assert.equal(second.run.hero.moves[0]?.pp,21);
});
test("leader Ingrain heals on an empty floor, blocks walking, permits moves, and resets at stairs",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,hp:50,moves:[{name:"Ingrain",pp:22,maxPp:22,power:0,range:1},{name:"Tackle",pp:22,maxPp:22,power:7,range:1}]},redMovePilot:{...run.redMovePilot!,heroMoveIds:[233,154]},enemies:[]};
 const first=stepSkyDungeon(state,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,21);assert.ok(first.run.redHeroConditions?.ingrain);
 assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="hero"&&e.moveId===233&&e.amount===10));
 const second=stepSkyDungeon(first.run,{type:"walk",dx:0,dy:1,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.hero.x,state.hero.x);assert.equal(second.run.hero.y,state.hero.y);
 const third=stepSkyDungeon({...second.run,enemies:run.enemies.map(e=>({...e,sleepTurns:3}))},{type:"move",slot:1,dx:1,dy:0,expectedRevision:2},opts);assert.ok(third.accepted);
 assert.equal(third.run.hero.moves[1]?.pp,21);assert.ok(third.events.some(e=>e.type==="hit"));
 const stairs=stepSkyDungeon({...third.run,hero:{...third.run.hero,...third.run.floor.stairs}},{type:"stairs",expectedRevision:3},opts);assert.ok(stairs.accepted);
 assert.equal(stairs.run.redHeroConditions?.ingrain,undefined);
});
test("hostile Ingrain heals the enemy alone, keeps its own PP, and prevents distant approach",()=>{
 const {run,opts}=hostileFixture(233);
 const state:DungeonRun={...run,enemies:run.enemies.map(e=>({...e,x:3,y:2,hp:40}))};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.enemies[0]?.hp,50);assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,21);
 assert.ok(first.run.enemies[0]?.ingrain);assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="enemy"&&e.moveId===233&&e.amount===10));
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.x,3);assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,21);
});

test("companion Ingrain heals itself, spends independent PP, and prevents swapping",()=>{
 const base=companionCombatFixture(),pilot=base.redMovePilot!,partner=pilot.companionLearning!;
 const state:DungeonRun={...base,storyCompanionVitals:{hp:1,maxHp:28},redMovePilot:{...pilot,companionLearning:{...partner,slots:[{moveId:233,pp:22,maxPp:22}]}}};
 const first=stepSkyDungeon(state,{type:"wait",expectedRevision:0},options);assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,22);assert.equal(first.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.ok(first.run.redCompanionConditions?.ingrain);
 assert.ok(first.events.some(e=>e.type==="move-heal"&&e.entityId==="story-companion"&&e.moveId===233&&e.amount===10));
 const adjacent:DungeonRun={...first.run,storyCompanionPosition:{x:1,y:3}};
 assert.deepEqual(stepSkyDungeon(adjacent,{type:"walk",dx:0,dy:1,expectedRevision:1},options),{accepted:false,reason:"blocked",run:adjacent});
});
test("Leech Seed KO of wrapping source releases surviving victim in the same turn",()=>{
 const {run,opts}=hostileFixture(294);
 const state:DungeonRun={...run,redHeroConditions:{wrap:{peerId:"enemy",role:"target",turns:4,countdown:2}},enemies:run.enemies.map(e=>({...e,hp:3,wrap:{peerId:"hero",role:"source" as const,turns:127,countdown:0},leechSeed:{sourceId:"hero",turns:11,countdown:0}}))};
 const result=stepSkyDungeon(state,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies.length,0);assert.equal(result.run.redHeroConditions?.wrap,null);
 assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
});
test("floor transition discards both ends of Wrap and does not spend additional move PP",()=>{
 const {run,opts}=hostileFixture();
 const state:DungeonRun={...run,hero:{...run.hero,...run.floor.stairs},redHeroConditions:{wrap:{peerId:"enemy",role:"source",turns:127,countdown:0}},enemies:run.enemies.map(e=>({...e,wrap:{peerId:"hero",role:"target" as const,turns:4,countdown:2}}))};
 const result=stepSkyDungeon(state,{type:"stairs",expectedRevision:0},opts);assert.ok(result.accepted);
 assert.equal(result.run.redHeroConditions?.wrap,undefined);
 assert.ok(result.run.enemies.every(e=>!e.wrap));
 assert.equal(result.run.hero.moves[0]?.pp,run.hero.moves[0]?.pp);
});

function leaderChargeFixture(chargeId=151,hostileId?:number){
 const catalog:RedMoveCatalog={...moves,digest:"leader-charge-fixture",learnset(pmdId){
  return pmdId===1?{pmdId,speciesKey:"charge",tmHm:[],levelUp:[{moveId:chargeId,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...context,moves:catalog,enemyMovesEnabled:true,speedClockEnabled:true,heroChargeEnabled:true};
 const base=fixture();
 const run=initializeRedMovePilot({...base,hero:{...base.hero,hp:100,maxHp:100},enemies:[{...base.enemies[0]!,hp:500,maxHp:500,attack:1,redMoves:hostileId===undefined?[]:[{moveId:hostileId,pp:catalog.move(hostileId).basePP,maxPp:catalog.move(hostileId).basePP}]}]},red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx}};
}
test("leader charge starts in the actual reducer and releases persisted direction at zero PP",()=>{
 const {run,opts}=leaderChargeFixture();
 const initial={...run,hero:{...run.hero,moves:run.hero.moves.map(m=>({...m,pp:1}))}};
 const a={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const first=stepSkyDungeon(initial,a,opts);assert.ok(first.accepted);
 assert.deepEqual(first.run.redHeroCharge,{moveId:151,slot:0,dx:1,dy:0});
 assert.equal(first.run.hero.moves[0]?.pp,0);assert.equal(first.run.enemies[0]?.hp,500);
 assert.equal(first.run.revision,1);assert.equal(first.run.turn,1);
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 assert.equal(stepSkyDungeon(saved,a,opts).accepted,false);
 const second=stepSkyDungeon(saved,{type:"walk",dx:0,dy:1,expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redHeroCharge,null);assert.equal(second.run.hero.moves[0]?.pp,0);
 assert.equal(second.run.hero.x,saved.hero.x);assert.equal(second.run.hero.y,saved.hero.y);
 assert.ok(second.run.enemies[0]!.hp<500);assert.equal(second.run.revision,2);
});
test("charge survives autonomous fractional phases without spending another PP",()=>{
 const {run,opts}=leaderChargeFixture();
 const initial={...run,enemies:run.enemies.map(e=>({...e,redSpeed:{up:[10,0,0,0,0],down:[0,0,0,0,0]}}))};
 const first=stepSkyDungeon(initial,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.hero.moves[0]?.pp,8);assert.equal(first.run.redHeroCharge?.moveId,151);
 assert.equal(first.run.enemies[0]?.hp,500);assert.equal(first.run.revision,1);
});
test("sleep interrupts a pending leader charge without second PP or damage",()=>{
 const {run,opts}=leaderChargeFixture();
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 const sleeping={...first.run,redHeroConditions:{...first.run.redHeroConditions,sleepTurns:3}};
 const next=stepSkyDungeon(sleeping,{type:"wait",expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.redHeroCharge,null);assert.equal(next.run.hero.moves[0]?.pp,8);assert.equal(next.run.enemies[0]?.hp,500);
});
test("charge flag is bound to the temporal pilot; terrain-dependent moves stay disabled",()=>{
 const {run,ctx,opts}=leaderChargeFixture();
 const {heroChargeEnabled:_flag,...legacy}=ctx;
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:legacy}),/red-charge-context-mismatch/);
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...context,heroChargeEnabled:true}),/red-charge-requires-speed-pilot/);
 assert.equal(redCanEquip(ctx.moves,151,false,true,true),true);
 assert.equal(redCanEquip(ctx.moves,151,false,true),false);
 assert.equal(redCanEquip(ctx.moves,153,false,true,true),true);
 assert.equal(redCanEquip(ctx.moves,205,false,true,true),true);
 assert.equal(redCanEquip(ctx.moves,8,false,true,true),false);
 assert.equal(redCanEquip(ctx.moves,156,false,true,true),false);
});
test("invalid inputs and inventory or stairs cannot skip a pending dispatch",()=>{
 const {run,opts}=leaderChargeFixture();
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 for(const a of [{type:"move",slot:3,dx:1,dy:0,expectedRevision:1},{type:"walk",dx:0,dy:0,expectedRevision:1},{type:"stairs",expectedRevision:1}] as const){
  const r=stepSkyDungeon(first.run,a,opts);assert.equal(r.accepted,false);assert.equal(r.run,first.run);
 }
});
test("leader charge releases on an empty direction and never automatically attacks a different target",()=>{
 const {run,opts}=leaderChargeFixture();
 const first=stepSkyDungeon({...run,enemies:[]},{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 const next=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.redHeroCharge,null);assert.equal(next.run.hero.moves[0]?.pp,8);
 assert.equal(next.events.some(e=>e.type==="hit"),false);
});

test("Fly and Bounce block basic enemy attacks on the start phase and release before the next enemy action",()=>{
 for(const chargeId of [153,205]){
  const {run,opts}=leaderChargeFixture(chargeId);
  const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
  assert.equal(first.run.redHeroCharge?.moveId,chargeId);
  assert.ok(first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"));
  assert.equal(first.events.some(e=>e.type==="enemy-hit"),false);
  const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
  assert.equal(second.run.redHeroCharge,null);assert.equal(second.run.hero.moves[0]?.pp,opts.redMoveCombat.moves.move(chargeId).basePP-1);
  assert.ok(second.events.some(e=>e.type==="enemy-hit"));
 }
});
test("hostile ordinary move spends its PP but cannot damage an airborne leader",()=>{
 const {run,opts}=leaderChargeFixture(153,154);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroCharge?.moveId,153);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,21);
 assert.ok(first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"));
 assert.equal(first.events.some(e=>e.type==="enemy-hit"),false);
});
test("Gust can hit a charging airborne leader on the very first phase",()=>{
 const {run,opts}=leaderChargeFixture(153,57);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroCharge?.moveId,153);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,18);
 assert.ok(first.events.some(e=>e.type==="enemy-hit"&&(e.amount??0)>0));
 assert.equal(first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"),false);
});


function leaderRoomFixture(id=296,partnerHp=28,enemyHp=500,enabled=true,nature=false){
 const catalog:RedMoveCatalog={...moves,digest:"leader-room-fixture-"+id,learnset(pmdId){
  return pmdId===1?{pmdId,speciesKey:"room",tmHm:[],levelUp:[{moveId:id,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...context,moves:catalog,enemyMovesEnabled:true,speedClockEnabled:true,...(enabled?{heroRoomEnabled:true as const}:{}),...(nature?{heroNatureEnabled:true as const}:{})};
 const base=fixture();
 const state:DungeonRun={...base,hero:{...base.hero,hp:100,maxHp:100},storyCompanionPosition:{x:3,y:3},
  storyCompanionVitals:{hp:partnerHp,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:495},
  enemies:[{...base.enemies[0]!,hp:enemyHp,maxHp:500,attack:1,redMoves:[]}]};
 const run=initializeRedMovePilot(state,red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx}};
}
const roomAction={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
test("leader room moves require explicit saved temporal gate; Nature Power and AI learning remain disabled",()=>{
 const {run,ctx,opts}=leaderRoomFixture();
 const {heroRoomEnabled:_flag,...legacy}=ctx;
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:legacy}),/red-room-context-mismatch/);
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...context,heroRoomEnabled:true}),/red-room-requires-speed-pilot/);
 assert.throws(()=>leaderRoomFixture(296,28,500,false),/unsupported-red-pilot-starter-move/);
 for(const id of [118,296]){
  assert.equal(redCanEquip(ctx.moves,id,false,true,false,true),true);
  assert.equal(redCanEquip(ctx.moves,id,false,true),false);
 }
 assert.equal(redCanEquip(ctx.moves,119,false,true,false,true),false);
});
test("leader room attacks update actual companion and enemy HP and spend only one PP",()=>{
 for(const id of [118,296]){
  const {run,opts}=leaderRoomFixture(id,100);
  // Keep the companion away from ordinary melee and ensure it cannot act.
  const initial={...run,storyCompanionVitals:{hp:100,maxHp:100},redCompanionConditions:{sleepTurns:3},enemies:run.enemies.map(e=>({...e,sleepTurns:3}))};
  const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
  const ally=result.events.find(e=>e.type==="hit"&&e.entityId==="story-companion");
  const enemy=result.events.find(e=>e.type==="hit"&&e.entityId==="enemy");
  assert.ok(ally&&enemy);
  assert.equal(result.run.storyCompanionVitals?.hp,Math.max(0,100-ally.amount!));
  assert.equal(result.run.enemies[0]?.hp,500-enemy.amount!);
  assert.equal(result.run.hero.moves[0]?.pp,(id===118?10:15)-1);
  assert.equal(result.run.hero.hp,100);
  assert.equal(result.run.revision,1);
  assert.equal(result.events.some(e=>e.type==="companion-move"),false);
  assert.deepEqual(result,stepSkyDungeon(initial,roomAction,opts));
  const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
  assert.equal(stepSkyDungeon(saved,roomAction,opts).accepted,false);
 }
});
test("friendly-fire KO never grants companion EXP, revives it, or permits further actions",()=>{
 const {run,opts}=leaderRoomFixture(296,1,1);
 const initial={...run,hero:{...run.hero,dungeonExperience:495}};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 assert.equal(result.run.status,"fainted");assert.equal(result.run.storyCompanionVitals?.hp,0);
 assert.equal(result.run.companionProgress?.dungeonExperience,495);
 assert.equal(result.run.companionProgress?.dungeonLevel,5);
 assert.ok(result.run.hero.dungeonExperience>495);
 assert.equal(result.run.enemies.length,0);
 assert.equal(result.events.filter(e=>e.type==="companion-fainted").length,1);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
 assert.equal(result.events.some(e=>e.type==="companion-move"||e.type==="companion-hit"||e.type==="enemy-hit"),false);
 assert.equal(result.run.hero.moves[0]?.pp,14);
 assert.equal(stepSkyDungeon(result.run,{type:"wait",expectedRevision:1},opts).accepted,false);
});
test("friendly-fire alone grants no EXP, consumes a turn and ends mandatory partner mission",()=>{
 const {run,opts}=leaderRoomFixture(296,1);
 const initial={...run,enemies:[]};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 assert.equal(result.run.status,"fainted");assert.equal(result.run.storyCompanionVitals?.hp,0);
 assert.equal(result.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.equal(result.run.companionProgress?.dungeonExperience,495);
 assert.equal(result.run.hero.moves[0]?.pp,14);
});
test("room KO awards original enemy EXP to both living teammates once",()=>{
 const {run,opts}=leaderRoomFixture(296,500,1);
 const initial={...run,storyCompanionVitals:{hp:500,maxHp:500},redCompanionConditions:{sleepTurns:3}};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 assert.equal(result.run.status,"active");assert.equal(result.run.enemies.length,0);
 const gained=result.run.hero.dungeonExperience-run.hero.dungeonExperience;
 assert.equal(gained,27);
 assert.equal(result.run.companionProgress?.dungeonExperience,495+gained);
 assert.equal(result.events.filter(e=>e.type==="enemy-fainted").length,1);
});
test("room moves leave protected bosses untouched and reject incomplete co-op registries without PP",()=>{
 const {run,opts}=leaderRoomFixture();
 const initial={...run,enemies:run.enemies.map(e=>({...e,boss:true,sleepTurns:3})),redCompanionConditions:{sleepTurns:3}};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 assert.equal(result.run.enemies[0]?.hp,500);
 assert.equal(result.events.some(e=>e.type==="hit"&&e.entityId==="enemy"),false);
 const rejected=stepSkyDungeon(run,roomAction,{...opts,occupiedAllies:[{x:1,y:1}]});
 assert.equal(rejected.accepted,false);assert.equal(rejected.run,run);
});


test("Nature Power requires a separate saved gate and room pilot, never equips for legacy actors",()=>{
 const {run,ctx,opts}=leaderRoomFixture(119,28,500,true,true);
 assert.equal(run.redMovePilot?.heroNatureEnabled,true);
 assert.deepEqual(run.redMovePilot?.heroMoveIds,[119]);
 assert.throws(()=>leaderRoomFixture(119),/unsupported-red-pilot-starter-move/);
 const {heroNatureEnabled:_flag,...legacy}=ctx;
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:legacy}),/red-nature-context-mismatch/);
 const {heroRoomEnabled:_room,...invalid}=ctx;
 assert.throws(()=>initializeRedMovePilot(fixture(),red,invalid),/red-nature-requires-room-pilot/);
 assert.equal(redCanEquip(ctx.moves,119,false,true,false,true,true),true);
 assert.equal(redCanEquip(ctx.moves,119,false,true),false);
});
test("Nature Power in Tiny Woods calls Stun Spore using authoritative floor identity and persists PP",()=>{
 const {run,opts}=leaderRoomFixture(119,28,500,true,true);
 const initial={...run,redCompanionConditions:{sleepTurns:3}};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 assert.equal(result.run.hero.moves[0]?.pp,26);
 assert.equal(result.run.enemies[0]?.hp,500);
 assert.ok(result.events.some(e=>e.type==="status-applied"&&e.entityId==="enemy"&&e.status==="paralysis"));
 assert.equal(result.run.storyCompanionVitals?.hp,28);
 const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
 assert.equal(stepSkyDungeon(saved,roomAction,opts).accepted,false);
 const next=stepSkyDungeon(saved,{...roomAction,expectedRevision:1},opts);assert.ok(next.accepted);
 assert.equal(next.run.hero.moves[0]?.pp,25);
});
test("Nature Power changes to Earthquake in Great Canyon and damages the actual companion",()=>{
 const {run,opts}=leaderRoomFixture(119,100,500,true,true);
 const initial:DungeonRun={...run,dungeonId:"great-canyon",floor:{...run.floor,dungeonId:"great-canyon"},totalFloors:12,storyCompanionVitals:{hp:100,maxHp:100},redCompanionConditions:{sleepTurns:3},enemies:run.enemies.map(e=>({...e,sleepTurns:3}))};
 const result=stepSkyDungeon(initial,roomAction,opts);assert.ok(result.accepted);
 const ally=result.events.find(e=>e.type==="hit"&&e.entityId==="story-companion");
 const foe=result.events.find(e=>e.type==="hit"&&e.entityId==="enemy");
 assert.ok(ally&&foe);assert.equal(result.run.storyCompanionVitals?.hp,100-ally.amount!);
 assert.equal(result.run.enemies[0]?.hp,500-foe.amount!);assert.equal(result.run.hero.moves[0]?.pp,26);
});
test("Nature Power refuses missing, mismatched and incomplete co-op environment without spending PP",()=>{
 const {run,opts}=leaderRoomFixture(119,28,500,true,true);
 for(const state of [{...run,floorNumber:4,floor:{...run.floor,number:4}},{...run,floor:{...run.floor,dungeonId:"great-canyon"}}]){
  const result=stepSkyDungeon(state,roomAction,opts);assert.equal(result.accepted,false);assert.equal(result.run,state);
 }
 const rejected=stepSkyDungeon(run,roomAction,{...opts,occupiedAllies:[{x:1,y:1}]});
 assert.equal(rejected.accepted,false);assert.equal(rejected.run,run);
});
test("Nature Power uses boss-floor tileset for called projectile and preserves the ally HP result",()=>{
 const {run,ctx}=leaderRoomFixture(119,100,500,true,true);
 const state:DungeonRun={...run,dungeonId:"sinister-woods",floorNumber:13,totalFloors:13,floor:{...run.floor,dungeonId:"sinister-woods",number:13},
  storyCompanionPosition:{x:2,y:2},storyCompanionVitals:{hp:100,maxHp:100},enemies:run.enemies.map(e=>({...e,x:3,y:2}))};
 const r=resolveRedPilotHeroMove(state,state.hero,state.enemies,0,1,0,[state.storyCompanionPosition!],red,ctx,false,[]);
 assert.ok(r.accepted);assert.ok(r.partnerHp!==undefined&&r.partnerHp<100);
 assert.equal(r.enemies[0]?.hp,500);assert.equal(r.hero.moves[0]?.pp,26);
});
test("Nature Power partner patch persists defensive stages and speed without copying combat identity",()=>{
 const speed={up:[0,0,0,0,0],down:[7,0,0,0,0]};
 const patch=redNaturePartnerConditions({id:"story-companion",x:2,y:2,hp:10,maxHp:28,level:5,teamMember:true,attack:9,defense:6,specialAttack:8,specialDefense:6,types:["TYPE_NORMAL","TYPE_NONE"],specialDefenseStage:9,attackStage:12,redSpeed:speed});
 assert.deepEqual(patch,{specialDefenseStage:9,redSpeed:speed});
});

import {redOriginalSpawns} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-encounter-reference.js";
import {generateRedRescueInspiredFloor,canWalk} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import {traceRedProjectile} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-projectile.js";
import {redLiquidContact} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-liquid-contact.js";
import {attachRedTerrain,redTerrainTileAt,redCanActorStepOnFloor,redWaterMovementPolicy,redLeaderWallTile,redWallCombatAllowed,redAttackStep} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-terrain-persistence.js";
import {projectDungeonClientView} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import {restoreDungeonRun} from "../src/shared/dungeon-run-restore.js";
const terrainContext:RedMovePilotContext={...context,terrainMovement:{digest:"movement-fixture",speciesDigest:red.digest,byPmd:()=>({movementType:5,canMove:true})}};
const terrainOptions={...options,redMoveCombat:terrainContext};
function terrainFixture(){
 const base=fixture();
 const floor=generateRedRescueInspiredFloor(base.seed,1,"sky-tower");
 return {...base,dungeonId:floor.dungeonId,totalFloors:25,floor,hero:{...base.hero,...floor.spawn},enemies:[]};
}
test("terrain pilot persists deterministic floor overlay without changing legacy rows or client projection",()=>{
 const base=terrainFixture(),run=initializeRedMovePilot(base,red,terrainContext);
 assert.equal(run.redMovePilot?.terrainMovementDigest,"movement-fixture");
 assert.ok(run.floor.redSecondaryTerrain?.cells.length);
 assert.deepEqual(run.floor.rows,base.floor.rows);assert.equal(base.floor.redSecondaryTerrain,undefined);
 assert.equal("redSecondaryTerrain" in projectDungeonClientView(run).floor,false);
 assert.deepEqual(run.floor.redSecondaryTerrain,initializeRedMovePilot(base,red,terrainContext).floor.redSecondaryTerrain);
 const legacy=initializeRedMovePilot(base,red,context);assert.equal(legacy.floor.redSecondaryTerrain,undefined);
});
test("terrain pilot validates checkpoints and does not silently migrate catalog contexts",()=>{
 const run=initializeRedMovePilot(terrainFixture(),red,terrainContext),saved:DungeonRun=JSON.parse(JSON.stringify(run));
 const action={type:"wait",expectedRevision:0} as const;
 const next=stepSkyDungeon(saved,action,terrainOptions);assert.ok(next.accepted);
 assert.deepEqual(next.run.floor.redSecondaryTerrain,run.floor.redSecondaryTerrain);
 assert.throws(()=>stepSkyDungeon(saved,action,options),/red-terrain-context-mismatch/);
 const {floor,...rest}=saved;
 assert.throws(()=>stepSkyDungeon({...rest,floor:{...floor,redSecondaryTerrain:{version:1,cells:[]}}},action,terrainOptions),/invalid-red-terrain-snapshot/);
 const legacy=initializeRedMovePilot(terrainFixture(),red,context);
 assert.throws(()=>stepSkyDungeon(legacy,action,terrainOptions),/red-terrain-context-mismatch/);
});
test("stairs generate a new persisted terrain overlay from authoritative floor identity",()=>{
 const run=initializeRedMovePilot(terrainFixture(),red,terrainContext);
 const state={...run,hero:{...run.hero,...run.floor.stairs}};
 const result=stepSkyDungeon(state,{type:"stairs",expectedRevision:0},terrainOptions);
 assert.ok(result.accepted);assert.equal(result.run.floorNumber,2);
 assert.ok(result.run.floor.redSecondaryTerrain?.cells.length);
 assert.ok(result.run.enemies.length>0);
 const source=redOriginalSpawns("sky-tower",2);
 for(const e of result.run.enemies)assert.ok(source.some(s=>s.pmdId===e.redPmdId&&s.dexId===e.speciesId&&s.level===e.redLevel));
 assert.deepEqual(result.run.floor.rows,generateRedRescueInspiredFloor(run.seed,2,"sky-tower").rows);
 assert.deepEqual(result,stepSkyDungeon(state,{type:"stairs",expectedRevision:0},terrainOptions));
});
test("persisted overlay exposes original terrain classes and actor traversal without changing reducer collisions",()=>{
 const run=initializeRedMovePilot(terrainFixture(),red,terrainContext),floor=run.floor;
 const cells=floor.redSecondaryTerrain!.cells;
 assert.ok(cells.every(c=>redTerrainTileAt(floor,c.x,c.y)?.terrain===2));
 const edge=cells.flatMap(c=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({c,from:{x:c.x-dx!,y:c.y-dy!},dx:dx!,dy:dy!}))).find(e=>floor.rows[e.from.y]?.[e.from.x]===".");
 assert.ok(edge);
 const step=(movementType:0|5,canMove=true,role:"leader"|"enemy"="leader")=>redCanActorStepOnFloor(floor,{movementType,canMove},role,edge.from,edge.dx,edge.dy);
 assert.equal(step(0),false);assert.equal(step(5),true);assert.equal(step(5,false,"enemy"),false);
 assert.equal(redCanActorStepOnFloor(floor,{movementType:5,canMove:true},"leader",edge.from,edge.dx,edge.dy,[edge.c]),false);
 const result=stepSkyDungeon({...run,hero:{...run.hero,...edge.from}},{type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0},terrainOptions);
 assert.equal(result.accepted,false);assert.equal(redTerrainTileAt(floor,0,0)?.impassable,true);
});
test("shared snapshot restore preserves valid overlays and rejects invalid or orphaned layers",()=>{
 const run=initializeRedMovePilot(terrainFixture(),red,terrainContext);
 const restore=(value:DungeonRun)=>restoreDungeonRun<DungeonRun>({run_id:value.runId,pokemon_individual_id:value.hero.individualId,revision:value.revision,run_json:JSON.parse(JSON.stringify(value)),status:value.status},{floorWidth:value.floor.width,floorHeight:value.floor.height,skyDungeonId:"legacy",stageFloors:id=>id==="sky-tower"?25:undefined,validIndividualId:id=>typeof id==="string"&&id.length>0});
 assert.deepEqual(restore(run),run);
 const overlay=run.floor.redSecondaryTerrain!,cell=overlay.cells[0]!;
 assert.throws(()=>restore({...run,floor:{...run.floor,redSecondaryTerrain:{version:1,cells:[cell,cell]}}}),/invalid-dungeon-run-snapshot/);
 assert.throws(()=>restore({...run,redMovePilot:undefined}),/invalid-dungeon-run-snapshot/);
 assert.throws(()=>restore({...run,floor:{...run.floor,redSecondaryTerrain:undefined}}),/invalid-dungeon-run-snapshot/);
});

test("terrain pilot projects only disclosed liquid cells and never sends the raw overlay",()=>{
 const run=initializeRedMovePilot(terrainFixture(),red,terrainContext);
 const cells=run.floor.redSecondaryTerrain!.cells;
 const edge=cells.flatMap(c=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({c,from:{x:c.x-dx!,y:c.y-dy!}}))).find(e=>run.floor.rows[e.from.y]?.[e.from.x]===".");
 assert.ok(edge);
 const moved={...run,hero:{...run.hero,...edge.from}};
 const legacy=projectDungeonClientView({...moved,redMovePilot:undefined});
 const visible=projectDungeonClientView(moved);
 assert.equal(visible.floor.rows[edge.c.y]?.[edge.c.x],"w");
 assert.equal(legacy.floor.rows[edge.c.y]?.[edge.c.x],"#");
 for(const c of cells)assert.equal(visible.floor.rows[c.y]?.[c.x],legacy.floor.rows[c.y]?.[c.x]==="#"?"w":"?");
 assert.equal(Object.hasOwn(visible.floor,"redSecondaryTerrain"),false);
 assert.equal(Object.hasOwn(visible,"redMovePilot"),false);
 assert.equal(Object.hasOwn(visible,"seed"),false);
 const hidden=projectDungeonClientView({...run,hero:{...run.hero,...run.floor.stairs}});
 const legacyHidden=projectDungeonClientView({...run,hero:{...run.hero,...run.floor.stairs},redMovePilot:undefined});
 for(const c of cells)assert.equal(hidden.floor.rows[c.y]?.[c.x],legacyHidden.floor.rows[c.y]?.[c.x]==="#"?"w":"?");
});

const waterContext:RedMovePilotContext={...terrainContext,waterTraversalEnabled:true};
const waterOptions={...options,redMoveCombat:waterContext};
function waterEdge(){
 const run=initializeRedMovePilot(terrainFixture(),red,waterContext);
 const edge=run.floor.redSecondaryTerrain!.cells.flatMap(c=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({c,from:{x:c.x-dx!,y:c.y-dy!},dx:dx!,dy:dy!}))).find(e=>run.floor.rows[e.from.y]?.[e.from.x]===".");
 assert.ok(edge);
 return {run:{...run,hero:{...run.hero,...edge.from}},edge};
}
test("water traversal is explicit, persists and permits compatible leader entry and exit",()=>{
 const {run,edge}=waterEdge();
 const walk={type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0} as const;
 const result=stepSkyDungeon(run,walk,waterOptions);assert.ok(result.accepted);
 assert.deepEqual({x:result.run.hero.x,y:result.run.hero.y},{x:edge.c.x,y:edge.c.y});
 assert.equal(projectDungeonClientView(result.run).floor.rows[edge.c.y]?.[edge.c.x],"w");
 const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
 const exit=stepSkyDungeon(saved,{...walk,dx:-edge.dx,dy:-edge.dy,expectedRevision:1},waterOptions);
 assert.ok(exit.accepted);assert.equal(exit.run.hero.x,edge.from.x);assert.equal(exit.run.hero.y,edge.from.y);
 assert.throws(()=>stepSkyDungeon(run,walk,terrainOptions),/red-water-context-mismatch/);
});
test("normal land movement cannot enter water even when combat geometry exposes it",()=>{
 const ctx:RedMovePilotContext={...waterContext,terrainMovement:{...waterContext.terrainMovement!,byPmd:()=>({movementType:0,canMove:true})}};
 const {edge}=waterEdge();
 const base=initializeRedMovePilot(terrainFixture(),red,ctx);
 const run={...base,hero:{...base.hero,...edge.from}};
 const result=stepSkyDungeon(run,{type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0},{...options,redMoveCombat:ctx});
 assert.equal(result.accepted,false);assert.equal(result.run,run);
});
test("water movement remains separate from projectile geometry and autonomous movement flags",()=>{
 const {run,edge}=waterEdge();
 const floor=run.floor;
 assert.equal(canWalk(floor,edge.from,edge.dx,edge.dy),true);
 assert.equal(redWaterMovementPolicy({movementType:0,canMove:true},"leader")(floor,edge.from,edge.dx,edge.dy),false);
 assert.equal(redWaterMovementPolicy({movementType:5,canMove:false},"leader")(floor,edge.from,edge.dx,edge.dy),true);
 assert.equal(redWaterMovementPolicy({movementType:5,canMove:false},"enemy")(floor,edge.from,edge.dx,edge.dy),false);
 assert.equal(traceRedProjectile(floor,edge.from,edge.dx,edge.dy,[edge.c],[]).target,edge.c);
});
test("water traversal rejects co-op position-only context without committing a turn",()=>{
 const {run,edge}=waterEdge();
 const result=stepSkyDungeon(run,{type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0},{...waterOptions,occupiedAllies:[run.floor.stairs]});
 assert.equal(result.accepted,false);assert.equal(result.run,run);
});

const lavaContext:RedMovePilotContext={...waterContext,enemyMovesEnabled:true,lavaTraversalEnabled:true,terrainMovement:{...terrainContext.terrainMovement!,byPmd:()=>({movementType:1,canMove:true})}};
const lavaOptions={...options,redMoveCombat:lavaContext};
function lavaEdge(){
 const base=initializeRedMovePilot(terrainFixture(),red,lavaContext);
 const floor=attachRedTerrain(generateRedRescueInspiredFloor(base.seed,4,"mt-blaze"),base.seed,true,true);
 const edge=floor.redSecondaryTerrain!.cells.flatMap(c=>[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({c,from:{x:c.x-dx!,y:c.y-dy!},dx:dx!,dy:dy!}))).find(e=>floor.rows[e.from.y]?.[e.from.x]===".");
 assert.ok(edge);
 const run:DungeonRun={...base,dungeonId:"mt-blaze",floorNumber:4,totalFloors:12,floor,hero:{...base.hero,...edge.from}};
 return {run,edge};
}
test("lava contact in actual reducer burns compatible leader once and persists residual countdown",()=>{
 const {run,edge}=lavaEdge();
 const walk={type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0} as const;
 const result=stepSkyDungeon(run,walk,lavaOptions);assert.ok(result.accepted);
 assert.equal(result.run.redHeroConditions?.residualStatus,"burn");
 assert.equal(result.run.redHeroConditions?.residualCountdown,20);
 assert.ok(result.events.some(e=>e.type==="residual-damage"&&e.status==="burn"&&e.amount===5));
 assert.equal(projectDungeonClientView(result.run).floor.rows[edge.c.y]?.[edge.c.x],"l");
 const saved:DungeonRun=JSON.parse(JSON.stringify(result.run));
 const next=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},lavaOptions);assert.ok(next.accepted);
 assert.equal(next.run.redHeroConditions?.residualCountdown,19);
 assert.ok(!next.events.some(e=>e.type==="status-applied"&&e.status==="burn"));
 assert.throws(()=>stepSkyDungeon(run,walk,{...lavaOptions,redMoveCombat:{...lavaContext,lavaTraversalEnabled:undefined}}),/red-lava-context-mismatch/);
});
test("lava affinity, original legendary PMD IDs and Fire type prevent burn but still thaw",()=>{
 const {run,edge}=lavaEdge();
 for(const [id,type,fire] of [[1,4,false],[146,1,false],[275,1,false],[1,1,true]] as const){
  const events:import("../src/shared/mystery-dungeon-contract.js").DungeonEvent[]=[];
  const next=redLiquidContact(run.floor,edge.c,{hp:20,frozenTurns:3,residualStatus:null},"actor",id,{movementType:type,canMove:true},fire?["TYPE_FIRE","TYPE_NONE"]:["TYPE_NORMAL","TYPE_NONE"],events);
  assert.equal(next.frozenTurns,0);assert.equal(next.residualStatus,null);
  assert.deepEqual(events,[{type:"status-ended",entityId:"actor",status:"freeze"}]);
 }
});
test("lava contact replaces poison but does not refresh burn or affect a fainted actor",()=>{
 const {run,edge}=lavaEdge();const events:import("../src/shared/mystery-dungeon-contract.js").DungeonEvent[]=[];
 const contact=(state:import("../src/shared/mystery-dungeon-contract.js").RedStatusState&{hp:number})=>redLiquidContact(run.floor,edge.c,state,"actor",1,{movementType:1,canMove:true},["TYPE_NORMAL","TYPE_NONE"],events);
 const next=contact({hp:20,residualStatus:"poison",residualCountdown:5,frozenTurns:2});
 assert.equal(next.residualStatus,"burn");assert.equal(next.residualCountdown,0);assert.equal(next.frozenTurns,0);
 const burning={hp:20,residualStatus:"burn",residualCountdown:12} as const;assert.equal(contact(burning),burning);
 const dead={hp:0,residualStatus:"poison"} as const;assert.equal(contact(dead),dead);
 assert.equal(events.length,2);
});
test("water contact clears burn without clearing poison or other independent states",()=>{
 const {run,edge}=waterEdge();
 const floor={...run.floor,redSecondaryTerrain:{...run.floor.redSecondaryTerrain!,lavaTraversal:true as const}};
 const events:import("../src/shared/mystery-dungeon-contract.js").DungeonEvent[]=[];
 const contact=(state:import("../src/shared/mystery-dungeon-contract.js").RedStatusState&{hp:number})=>redLiquidContact(floor,edge.c,state,"actor",1,{movementType:1,canMove:true},["TYPE_NORMAL","TYPE_NONE"],events);
 const next=contact({hp:20,residualStatus:"burn",residualCountdown:12,sleepTurns:3});
 assert.equal(next.residualStatus,null);assert.equal(next.residualCountdown,0);assert.equal(next.sleepTurns,3);
 const poison={hp:20,residualStatus:"poison"} as const;assert.equal(contact(poison),poison);
 assert.deepEqual(events,[{type:"status-ended",entityId:"actor",status:"burn"}]);
});
test("lava geometry remains opt-in and occupancy depends on movement type",()=>{
 const {run,edge}=lavaEdge();
 assert.equal(canWalk(run.floor,edge.from,edge.dx,edge.dy),true);
 for(const type of [0,1,2,3,4,5] as const)assert.equal(redWaterMovementPolicy({movementType:type,canMove:true},"leader")(run.floor,edge.from,edge.dx,edge.dy),[1,2,3,4].includes(type));
 const visual={...run.floor,redSecondaryTerrain:{...run.floor.redSecondaryTerrain!,lavaTraversal:undefined}};
 assert.equal(canWalk(visual,edge.from,edge.dx,edge.dy),false);
 assert.throws(()=>initializeRedMovePilot(terrainFixture(),red,{...lavaContext,enemyMovesEnabled:undefined}),/red-lava-requires-water-and-status-pilot/);
});

test("liquid contact preserves actor-specific identity, metadata and input object",()=>{
 const {run,edge}=lavaEdge();
 const events:import("../src/shared/mystery-dungeon-contract.js").DungeonEvent[]=[];
 const state={id:"enemy-test",hp:20,x:edge.c.x,y:edge.c.y,redPmdId:1,redLevel:5,metadata:{role:"enemy"},types:["original-metadata"],residualStatus:"poison" as const,residualCountdown:7,paralysisTurns:2};
 const next=redLiquidContact(run.floor,edge.c,state,state.id,state.redPmdId,{movementType:1,canMove:true},["TYPE_NORMAL","TYPE_NONE"],events);
 assert.deepEqual(next,{...state,residualStatus:"burn",residualCountdown:0,paralysisTurns:0});
 assert.equal(next.metadata,state.metadata);assert.equal(next.types,state.types);
 assert.equal(state.residualStatus,"poison");assert.equal(state.paralysisTurns,2);
 assert.equal(events.length,1);
});

const wallContext:RedMovePilotContext={...lavaContext,leaderWallTraversalEnabled:true,terrainMovement:{...lavaContext.terrainMovement!,byPmd:()=>({movementType:3,canMove:true})}};
const wallOptions={...options,redMoveCombat:wallContext};
function wallEdge(){
 const base=initializeRedMovePilot(terrainFixture(),red,wallContext);
 let edge:{from:{x:number;y:number};to:{x:number;y:number};dx:number;dy:number}|undefined;
 for(let y=1;y<base.floor.height-1&&!edge;y++)for(let x=1;x<base.floor.width-1&&!edge;x++){
  if(base.floor.rows[y]?.[x]!==".")continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
   const to={x:x+dx,y:y+dy};if(redLeaderWallTile(base.floor,to)){edge={from:{x,y},to,dx,dy};break;}
  }
 }
 assert.ok(edge);
 return {run:{...base,hero:{...base.hero,...edge.from},belly:100,bellyDebtTenths:0},edge};
}
test("leader wall entry costs five Belly plus ordinary tenths and exits after JSON reload",()=>{
 const {run,edge}=wallEdge();
 const walk={type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0} as const;
 const entered=stepSkyDungeon(run,walk,wallOptions);assert.ok(entered.accepted);
 assert.equal(entered.run.hero.x,edge.to.x);assert.equal(entered.run.hero.y,edge.to.y);
 assert.equal(entered.run.belly,95);assert.equal(entered.run.bellyDebtTenths,1);
 assert.equal(projectDungeonClientView(entered.run).floor.rows[edge.to.y]?.[edge.to.x],"#");
 const saved:DungeonRun=JSON.parse(JSON.stringify(entered.run));
 const wait=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},wallOptions);assert.ok(wait.accepted);assert.equal(wait.run.belly,95);assert.equal(wait.run.bellyDebtTenths,2);
 const exit=stepSkyDungeon(wait.run,{...walk,dx:-edge.dx,dy:-edge.dy,expectedRevision:2},wallOptions);assert.ok(exit.accepted);assert.equal(exit.run.hero.x,edge.from.x);assert.equal(exit.run.hero.y,edge.from.y);assert.equal(exit.run.belly,95);assert.equal(exit.run.bellyDebtTenths,3);
 assert.throws(()=>stepSkyDungeon(run,walk,lavaOptions),/red-wall-context-mismatch/);
});
test("wall pilot rejects attacks inside walls and ordinary or autonomous entry",()=>{
 const {run,edge}=wallEdge();const walk={type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0} as const;
 const moved=stepSkyDungeon(run,walk,wallOptions);assert.ok(moved.accepted);
 for(const action of [{type:"attack",dx:1,dy:0,expectedRevision:1},{type:"move",slot:0,dx:1,dy:0,expectedRevision:1}] as const){
  const denied=stepSkyDungeon(moved.run,action,wallOptions);assert.equal(denied.accepted,false);assert.equal(denied.run,moved.run);
 }
 for(const role of ["companion","enemy"] as const)assert.equal(redWaterMovementPolicy({movementType:3,canMove:true},role)(run.floor,edge.from,edge.dx,edge.dy),false);
 assert.equal(redWaterMovementPolicy({movementType:0,canMove:true},"leader")(run.floor,edge.from,edge.dx,edge.dy),false);
 assert.equal(canWalk(run.floor,edge.from,edge.dx,edge.dy),false);
 assert.equal(redWaterMovementPolicy({movementType:3,canMove:true},"leader")(run.floor,{x:1,y:1},-1,0),false);
});
test("wall pilot keeps fixed floors and non-rescue contexts closed",()=>{
 const {run,edge}=wallEdge();
 const result=stepSkyDungeon(run,{type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0},{...wallOptions,rescueTeamRules:false});assert.equal(result.accepted,false);
 const fixed={...run.floor,dungeonId:"mt-blaze-peak",number:3};
 assert.equal(redWaterMovementPolicy({movementType:3,canMove:true},"leader")(fixed,edge.from,edge.dx,edge.dy),false);
});
test("wall contact never makes Belly negative and exits without another wall surcharge",()=>{
 const {run,edge}=wallEdge();
 const low={...run,belly:2,bellyDebtTenths:0};
 const entry=stepSkyDungeon(low,{type:"walk",dx:edge.dx,dy:edge.dy,expectedRevision:0},wallOptions);assert.ok(entry.accepted);assert.equal(entry.run.belly,0);assert.equal(entry.run.bellyDebtTenths,0);
 const exit=stepSkyDungeon(entry.run,{type:"walk",dx:-edge.dx,dy:-edge.dy,expectedRevision:1},wallOptions);assert.ok(exit.accepted);assert.equal(exit.run.hero.x,edge.from.x);assert.equal(exit.run.hero.y,edge.from.y);assert.equal(exit.run.belly,0);
});

const wallCombatContext:RedMovePilotContext={...wallContext,wallCombatEnabled:true};
const wallCombatOptions={...options,redMoveCombat:wallCombatContext};
function wallCombatEdge(){
 const {edge}=wallEdge();const base=initializeRedMovePilot(terrainFixture(),red,wallCombatContext);
 return {run:{...base,hero:{...base.hero,...edge.to},belly:95,bellyDebtTenths:1},edge};
}
test("leader wall combat gate permits adjacent original move from solid terrain without extra Belly",()=>{
 const {run,edge}=wallCombatEdge();const enemy={...fixture().enemies[0]!,...edge.from,hp:100,maxHp:100};
 const start={...run,enemies:[enemy]};const action={type:"move",slot:0,dx:-edge.dx,dy:-edge.dy,expectedRevision:0} as const;
 const result=stepSkyDungeon(start,action,wallCombatOptions);assert.ok(result.accepted);
 assert.equal(result.run.hero.moves[0]?.pp,21);assert.ok(result.run.enemies[0]!.hp<100);
 assert.equal(result.run.belly,95);assert.equal(result.run.bellyDebtTenths,2);
 assert.equal(result.run.hero.x,edge.to.x);assert.equal(result.run.hero.y,edge.to.y);
 assert.deepEqual(result,stepSkyDungeon(JSON.parse(JSON.stringify(start)),action,wallCombatOptions));
 assert.throws(()=>stepSkyDungeon(start,action,wallOptions),/red-wall-combat-context-mismatch/);
});
test("leader can use basic melee from a wall but movement geometry stays solid",()=>{
 const {run,edge}=wallCombatEdge();const enemy={...fixture().enemies[0]!,...edge.from,hp:100,maxHp:100};
 const result=stepSkyDungeon({...run,enemies:[enemy]},{type:"attack",dx:-edge.dx,dy:-edge.dy,expectedRevision:0},wallCombatOptions);
 assert.ok(result.accepted);assert.ok(result.run.enemies[0]!.hp<100);assert.deepEqual(result.run.hero.moves,run.hero.moves);
 assert.equal(canWalk(run.floor,edge.to,-edge.dx,-edge.dy),false);
 assert.equal(redAttackStep(run.floor,edge.to,-edge.dx,-edge.dy,true),true);
 assert.equal(redAttackStep(run.floor,edge.to,-edge.dx,-edge.dy,false),false);
});
test("wall origin projectile exits to open ground but never crosses a solid wall",()=>{
 const {run,edge}=wallCombatEdge();const {floor}=run;
 assert.deepEqual(traceRedProjectile(floor,edge.to,-edge.dx,-edge.dy,[edge.from],[]).target,edge.from);
 assert.equal(traceRedProjectile(floor,edge.from,edge.dx,edge.dy,[edge.to],[]).target,undefined);
 assert.equal(redWallCombatAllowed(floor,{movementType:3,canMove:true}),true);
 assert.equal(redWallCombatAllowed(floor,{movementType:0,canMove:true}),false);
 assert.throws(()=>traceRedProjectile({...floor,redSecondaryTerrain:{...floor.redSecondaryTerrain!,wallCombat:undefined}},edge.to,-edge.dx,-edge.dy,[edge.from],[]),/invalid-red-projectile/);
});
test("wall combat remains opt-in and fixed-floor wall attack capability is denied",()=>{
 const {run}=wallCombatEdge();assert.throws(()=>initializeRedMovePilot(terrainFixture(),red,{...wallCombatContext,leaderWallTraversalEnabled:undefined}),/red-wall-combat-requires-leader/);
 assert.equal(redWallCombatAllowed({...run.floor,dungeonId:"mt-blaze-peak",number:3},{movementType:3,canMove:true}),false);
 const {run:legacy}=wallEdge();assert.equal(redWallCombatAllowed(legacy.floor,{movementType:3,canMove:true}),false);
});

import {canSeeDungeonPosition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/vision.js";
import {followStoryLeader} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/story-companion-movement.js";
import {planDungeonEnemyPatrol} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/ai-movement.js";
const wallActorsContext:RedMovePilotContext={...wallCombatContext,wallActorsEnabled:true};
const wallActorsOptions={...options,redMoveCombat:wallActorsContext};
function wallActorsEdge(){
 const {edge}=wallEdge();const base=initializeRedMovePilot(terrainFixture(),red,wallActorsContext);
 return {run:{...base,hero:{...base.hero,...edge.from}},edge};
}
test("wall actor pilot enables autonomous type-three traversal only, including occupied-tile checks in patrol",()=>{
 const {run,edge}=wallActorsEdge();
 for(const role of ["companion","enemy"] as const){
  assert.equal(redWaterMovementPolicy({movementType:3,canMove:true},role)(run.floor,edge.from,edge.dx,edge.dy),true);
  assert.equal(redWaterMovementPolicy({movementType:3,canMove:false},role)(run.floor,edge.from,edge.dx,edge.dy),false);
  assert.equal(redWaterMovementPolicy({movementType:0,canMove:true},role)(run.floor,edge.from,edge.dx,edge.dy),false);
 }
 const policy=redWaterMovementPolicy({movementType:3,canMove:true},"enemy");
 const occupied=new Set<string>();for(let y=edge.from.y-1;y<=edge.from.y+1;y++)for(let x=edge.from.x-1;x<=edge.from.x+1;x++)if(x!==edge.to.x||y!==edge.to.y)occupied.add(x+":"+y);
 assert.deepEqual(planDungeonEnemyPatrol(run.floor,edge.from,run.floor.stairs,occupied,run.seed,0,0,undefined,policy),edge.to);
 occupied.add(edge.to.x+":"+edge.to.y);
 assert.equal(planDungeonEnemyPatrol(run.floor,edge.from,run.floor.stairs,occupied,run.seed,0,0,undefined,policy),null);
 assert.equal(canWalk(run.floor,edge.from,edge.dx,edge.dy),false);
});
test("leader directional move hits visible wall enemy; hostile wall actor retaliates with its own PP",()=>{
 const {run,edge}=wallActorsEdge();
 const enemy={...fixture().enemies[0]!,...edge.to,redMoves:[{moveId:154,pp:22,maxPp:22}]};
 const start={...run,enemies:[enemy]};
 const view=projectDungeonClientView(start);assert.equal(view.visibleEnemies[0]?.id,enemy.id);assert.equal(view.floor.rows[edge.to.y]?.[edge.to.x],"#");
 const action={type:"move",slot:0,dx:edge.dx,dy:edge.dy,expectedRevision:0} as const;
 const result=stepSkyDungeon(start,action,wallActorsOptions);assert.ok(result.accepted);
 assert.equal(result.run.hero.moves[0]?.pp,21);assert.ok(result.run.enemies[0]!.hp<100);
 assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,21);assert.ok(result.events.some(e=>e.type==="enemy-move"));
 assert.deepEqual(result,stepSkyDungeon(JSON.parse(JSON.stringify(start)),action,wallActorsOptions));
 assert.throws(()=>stepSkyDungeon(start,action,wallCombatOptions),/red-wall-actors-context-mismatch/);
});
test("wall companion pursues without overlapping the leader or entering occupied cells",()=>{
 const {run}=wallActorsEdge();
 const floor={...run.floor,width:7,height:7,rows:["#######","#######","#######","#.###.#","#######","#######","#######"],rooms:[],redSecondaryTerrain:{...run.floor.redSecondaryTerrain!,cells:[]}};
 const from={x:1,y:3},leader={x:5,y:3};
 const policy=redWaterMovementPolicy({movementType:3,canMove:true},"companion");
 const step=followStoryLeader(floor,from,leader,[],policy);
 assert.equal(step.x,2);assert.ok(Math.abs(step.y-3)<=1);
 const blocked=[{x:2,y:2},{x:2,y:3},{x:2,y:4},{x:1,y:2},{x:1,y:4}];
 assert.deepEqual(followStoryLeader(floor,from,leader,blocked,policy),from);
 assert.deepEqual(followStoryLeader(floor,from,leader,[],redWaterMovementPolicy({movementType:0,canMove:true},"companion")),from);
});
test("wall actor visibility is bidirectional adjacent only and does not disclose distant wall bodies",()=>{
 const {run,edge}=wallActorsEdge();
 assert.equal(canSeeDungeonPosition(run.floor,edge.from,edge.to),true);
 assert.equal(canSeeDungeonPosition(run.floor,edge.to,edge.from),true);
 const far=Array.from({length:run.floor.height},(_,y)=>Array.from({length:run.floor.width},(_,x)=>({x,y}))).flat().find(p=>redLeaderWallTile(run.floor,p)&&Math.max(Math.abs(p.x-edge.from.x),Math.abs(p.y-edge.from.y))>2);
 assert.ok(far);
 const view=projectDungeonClientView({...run,enemies:[{...fixture().enemies[0]!,...far}]});
 assert.equal(view.visibleEnemies.length,0);
 assert.equal(canSeeDungeonPosition(run.floor,edge.from,far),false);
});
test("companion inside wall projects correctly and spends independent PP attacking open ground",()=>{
 const {run,edge}=wallActorsEdge();
 const base=initializeRedMovePilot({...terrainFixture(),hero:{...terrainFixture().hero,...edge.from},storyCompanionPosition:edge.to,storyCompanionVitals:{hp:28,maxHp:28},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400}},red,wallActorsContext);
 const enemy={...fixture().enemies[0]!,...edge.from};
 // Keep leader distinct from enemy and partner; find an adjacent free open square.
 const pos=Array.from({length:base.floor.height},(_,y)=>Array.from({length:base.floor.width},(_,x)=>({x,y}))).flat().find(p=>(base.floor.rows[p.y]?.[p.x]==="."||redLeaderWallTile(base.floor,p))&&(p.x!==edge.from.x||p.y!==edge.from.y)&&Math.max(Math.abs(p.x-edge.to.x),Math.abs(p.y-edge.to.y))===1);
 assert.ok(pos);
 const start={...base,hero:{...base.hero,...pos},enemies:[enemy],redMovePilot:{...base.redMovePilot!,companionLearning:{...base.redMovePilot!.companionLearning!,slots:[{moveId:154,pp:22,maxPp:22}]}}};
 assert.deepEqual(projectDungeonClientView(start).companionPosition,edge.to);
 const result=stepSkyDungeon(start,{type:"wait",expectedRevision:0},wallActorsOptions);assert.ok(result.accepted);
 assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,21);
 assert.equal(result.run.hero.moves[0]?.pp,22);
 assert.ok(result.events.some(e=>e.type==="companion-move"));
});

const terrainChargeContext:RedMovePilotContext={...lavaContext,speedClockEnabled:true,heroChargeEnabled:true,heroRoomEnabled:true,heroNatureEnabled:true,heroTerrainChargeEnabled:true};
function terrainChargeFixture(id:8|156,hostileId=154){
 const surf={...move(219,"MOVE_SURF",11,8,"MoveDescriptionSurf","MOVE_RANGE_FRONT_FOE"),type:"TYPE_WATER" as const};
 const catalog:RedMoveCatalog={...moves,digest:"terrain-charge-"+id,move(moveId){return moveId===219?surf:moves.move(moveId);},learnset(pmdId){
  return pmdId===1?{pmdId,speciesKey:"terrain-charge",tmHm:[],levelUp:[{moveId:id,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...terrainChargeContext,moves:catalog};
 const {edge}=waterEdge(),base=terrainFixture();
 const enemy={...fixture().enemies[0]!,...(id===8?edge.c:edge.from),hp:500,maxHp:500,attack:1,redMoves:hostileId===0?[]:[{moveId:hostileId,pp:catalog.move(hostileId).basePP,maxPp:catalog.move(hostileId).basePP}]};
 const run=initializeRedMovePilot({...base,hero:{...base.hero,...(id===8?edge.from:edge.c),hp:100,maxHp:100},enemies:[enemy]},red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx},edge,dx:id===8?edge.dx:-edge.dx,dy:id===8?edge.dy:-edge.dy};
}
test("Dig charges on normal terrain, blocks ordinary hostile damage and releases at zero PP after JSON reload",()=>{
 const {run,opts,dx,dy}=terrainChargeFixture(8);
 const initial={...run,hero:{...run.hero,moves:run.hero.moves.map(m=>({...m,pp:1}))}};
 const first=stepSkyDungeon(initial,{type:"move",slot:0,dx,dy,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroCharge?.moveId,8);assert.equal(first.run.hero.moves[0]?.pp,0);
 assert.equal(first.run.enemies[0]?.hp,500);assert.ok(first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"));
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const release=stepSkyDungeon(saved,{type:"wait",expectedRevision:1},opts);assert.ok(release.accepted);
 assert.equal(release.run.redHeroCharge,null);assert.equal(release.run.hero.moves[0]?.pp,0);assert.ok(release.run.enemies[0]!.hp<500);
 assert.deepEqual(release,stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts));
});
test("Dive begins on traversable water and releases toward ground without second PP",()=>{
 const {run,opts,dx,dy}=terrainChargeFixture(156);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx,dy,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroCharge?.moveId,156);assert.equal(first.run.hero.moves[0]?.pp,11);
 assert.ok(first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"));
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redHeroCharge,null);assert.equal(second.run.hero.moves[0]?.pp,11);
 assert.ok(second.run.enemies[0]!.hp<500);
});
test("Surf can damage a diving leader on its first charge phase",()=>{
 const {run,opts,dx,dy}=terrainChargeFixture(156,219);
 const first=stepSkyDungeon(run,{type:"move",slot:0,dx,dy,expectedRevision:0},opts);assert.ok(first.accepted);
 assert.equal(first.run.redHeroCharge?.moveId,156);
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,10);
 assert.ok(first.events.some(e=>e.type==="enemy-hit"&&(e.amount??0)>0));
 assert.ok(!first.events.some(e=>e.type==="status-blocked"&&e.status==="charge"));
});
test("terrain-dependent charge rejects wrong terrain without PP or revision; invalid pending terrain cancels",()=>{
 for(const id of [8,156] as const){
  const {run,opts,edge,dx,dy}=terrainChargeFixture(id);
  const wrong={...run,hero:{...run.hero,...(id===8?edge.c:edge.from)},enemies:[]};
  const action={type:"move",slot:0,dx,dy,expectedRevision:0} as const;
  const rejected=stepSkyDungeon(wrong,action,opts);assert.equal(rejected.accepted,false);assert.equal(rejected.run,wrong);
  const first=stepSkyDungeon(run,action,opts);assert.ok(first.accepted);
  const moved={...first.run,hero:{...first.run.hero,...wrong.hero,x:wrong.hero.x,y:wrong.hero.y,moves:first.run.hero.moves},enemies:[]};
  const cancelled=stepSkyDungeon(moved,{type:"wait",expectedRevision:1},opts);assert.ok(cancelled.accepted);
  assert.equal(cancelled.run.redHeroCharge,null);assert.equal(cancelled.run.hero.moves[0]?.pp,11);
 }
});
test("terrain charge gate is explicit and never equips autonomous or legacy actors",()=>{
 const {run,ctx,opts}=terrainChargeFixture(8);
 assert.equal(redCanEquip(ctx.moves,8,false,true,true,true,true,true),true);
 assert.equal(redCanEquip(ctx.moves,156,false,true,true,true,true,true),true);
 assert.equal(redCanEquip(ctx.moves,8,false,true,true,true,true),false);
 assert.equal(redCanEquip(ctx.moves,156,false,true),false);
 assert.throws(()=>initializeRedMovePilot(terrainFixture(),red,{...ctx,heroRoomEnabled:undefined}),/red-terrain-charge-requires-combat-and-terrain-pilots/);
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:{...ctx,heroTerrainChargeEnabled:undefined}}),/red-terrain-charge-context-mismatch/);
 const restore=(value:DungeonRun)=>restoreDungeonRun<DungeonRun>({run_id:value.runId,pokemon_individual_id:value.hero.individualId,revision:value.revision,run_json:JSON.parse(JSON.stringify(value)),status:value.status},{floorWidth:value.floor.width,floorHeight:value.floor.height,skyDungeonId:"legacy",stageFloors:id=>id==="sky-tower"?25:undefined,validIndividualId:id=>typeof id==="string"&&id.length>0});
 assert.deepEqual(restore(run),run);
 assert.throws(()=>restore({...run,redMovePilot:{...run.redMovePilot!,heroRoomEnabled:undefined}}),/invalid-dungeon-run-snapshot/);
});

function enemyChargeFixture(id=153,heroId=154,terrain=false,water=false){
 const catalog:RedMoveCatalog={...moves,digest:"enemy-charge-"+id+"-"+heroId,learnset(pmdId){
  return pmdId===16||pmdId===1?{pmdId,speciesKey:"charge",tmHm:[],levelUp:[{moveId:pmdId===16?id:heroId,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...(terrain?terrainChargeContext:context),moves:catalog,enemyMovesEnabled:true,speedClockEnabled:true,heroChargeEnabled:true,enemyChargeEnabled:true};
 const base=water?terrainFixture():fixture();
 const edge=water?waterEdge().edge:undefined;
 const enemy={...fixture().enemies[0]!,...(edge?edge.c:{}),hp:500,maxHp:500,attack:1};
 const run=initializeRedMovePilot({...base,hero:{...base.hero,...(edge?edge.from:{}),hp:100,maxHp:100},enemies:[enemy]},red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx}};
}
test("hostile Fly selects an adjacent target, charges once and releases at zero PP across JSON",()=>{
 const {run,opts}=enemyChargeFixture();
 assert.deepEqual(run.enemies[0]?.redMoves,[{moveId:153,pp:12,maxPp:12}]);
 const initial={...run,enemies:run.enemies.map(e=>({...e,redMoves:e.redMoves!.map(s=>({...s,pp:1}))}))};
 const first=stepSkyDungeon(initial,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.deepEqual(first.run.enemies[0]?.redCharge,{moveId:153,slot:0,dx:-1,dy:0});
 assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,0);
 assert.equal(first.run.hero.hp,100);
 assert.equal(first.events.filter(e=>e.type==="enemy-move").length,1);
 assert.ok(!first.events.some(e=>e.type==="enemy-hit"));
 const saved:DungeonRun=JSON.parse(JSON.stringify(first.run));
 const action={type:"attack",dx:1,dy:0,expectedRevision:1} as const;
 const second=stepSkyDungeon(saved,action,opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.redCharge,null);
 assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,0);
 assert.equal(second.run.enemies[0]?.hp,500);
 assert.ok(second.events.some(e=>e.type==="status-blocked"&&e.status==="charge"&&e.entityId==="enemy"));
 assert.ok(second.events.some(e=>e.type==="enemy-hit"&&(e.amount??0)>0));
 assert.deepEqual(second,stepSkyDungeon(first.run,action,opts));
});
test("ordinary moves cannot hit a flying enemy but Gust can",()=>{
 for(const heroId of [154,57]){
  const {run,opts}=enemyChargeFixture(153,heroId);
  const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
  const next=stepSkyDungeon(first.run,{type:"move",slot:0,dx:1,dy:0,expectedRevision:1},opts);assert.ok(next.accepted);
  assert.equal(next.run.hero.moves[0]?.pp,run.hero.moves[0]!.pp-1);
  assert.equal(next.run.enemies[0]!.hp<500,heroId===57);
  assert.equal(next.events.some(e=>e.type==="status-blocked"&&e.status==="charge"&&e.entityId==="enemy"),heroId===154);
 }
});
test("sleep cancels a hostile charge without a second action or PP expenditure",()=>{
 const {run,opts}=enemyChargeFixture(151);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const sleeping={...first.run,enemies:first.run.enemies.map(e=>({...e,sleepTurns:3}))};
 const second=stepSkyDungeon(sleeping,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.enemies[0]?.redCharge,null);assert.equal(second.run.enemies[0]?.redMoves?.[0]?.pp,8);
 assert.equal(second.run.hero.hp,100);
 assert.ok(!second.events.some(e=>e.type==="enemy-move"||e.type==="enemy-hit"));
});
test("enemy Dig uses normal terrain and Dive needs actual water with the terrain gate",()=>{
 for(const [id,water,allowed] of [[8,false,true],[156,false,false],[156,true,true]] as const){
  const {run,opts}=enemyChargeFixture(id,154,true,water);
  const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
  assert.equal(result.run.enemies[0]?.redCharge?.moveId,allowed?id:undefined);
  assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,allowed?11:12);
 }
});
test("enemy charge gate preserves legacy selection and validates persisted pending slots",()=>{
 const {run,ctx,opts}=enemyChargeFixture();
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:{...ctx,enemyChargeEnabled:undefined}}),/red-enemy-charge-context-mismatch/);
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...ctx,heroChargeEnabled:undefined}),/red-enemy-charge-requires-temporal-pilot/);
 const old=initializeRedMovePilot(fixture(),red,{...ctx,enemyChargeEnabled:undefined});
 assert.deepEqual(old.enemies[0]?.redMoves,[]);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const restore=(value:DungeonRun)=>restoreDungeonRun<DungeonRun>({run_id:value.runId,pokemon_individual_id:value.hero.individualId,revision:value.revision,run_json:JSON.parse(JSON.stringify(value)),status:value.status},{floorWidth:value.floor.width,floorHeight:value.floor.height,skyDungeonId:"legacy",stageFloors:id=>id==="tiny-woods"?4:undefined,validIndividualId:id=>typeof id==="string"&&id.length>0});
 assert.deepEqual(restore(first.run),first.run);
 assert.throws(()=>restore({...first.run,enemies:first.run.enemies.map(e=>({...e,redCharge:{...e.redCharge!,slot:3}}))}),/invalid-dungeon-run-snapshot/);
 assert.throws(()=>restore({...first.run,redMovePilot:{...first.run.redMovePilot!,enemyChargeEnabled:undefined}}),/invalid-dungeon-run-snapshot/);
});

function companionChargeFixture(id=153,hostileId=0,terrain=false,water=false){
 const catalog:RedMoveCatalog={...moves,digest:"partner-charge-"+id+"-"+hostileId,learnset(pmdId){
  return pmdId===4?{pmdId,speciesKey:"partner-charge",tmHm:[],levelUp:[{moveId:id,level:1}]}:moves.learnset(pmdId);
 }};
 const ctx:RedMovePilotContext={...(terrain?terrainChargeContext:context),moves:catalog,enemyMovesEnabled:true,speedClockEnabled:true,heroChargeEnabled:true,enemyChargeEnabled:true,companionChargeEnabled:true};
 const base=water?terrainFixture():fixture();
 const edge=water?waterEdge().edge:undefined;
 const partner=edge?{x:edge.c.x,y:edge.c.y}:{x:2,y:2};
 const enemy={...fixture().enemies[0]!,...(edge?edge.from:{x:3,y:2}),hp:500,maxHp:500,attack:1,redMoves:hostileId?[{moveId:hostileId,pp:catalog.move(hostileId).basePP,maxPp:catalog.move(hostileId).basePP}]:[]};
 const heroPos=edge?Array.from({length:base.floor.height},(_,y)=>Array.from({length:base.floor.width},(_,x)=>({x,y}))).flat().find(p=>base.floor.rows[p.y]?.[p.x]==="."&&Math.max(Math.abs(p.x-enemy.x),Math.abs(p.y-enemy.y))>2):{x:1,y:1};
 assert.ok(heroPos);
 const run=initializeRedMovePilot({...base,hero:{...base.hero,...heroPos,hp:100,maxHp:100},storyCompanionPosition:partner,storyCompanionVitals:{hp:100,maxHp:100},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:400},enemies:[enemy]},red,ctx);
 return {run,ctx,opts:{...options,redMoveCombat:ctx}};
}
test("companion Fly spends its own PP, blocks hostile basic damage and releases at zero PP after restore",()=>{
 const {run,opts}=companionChargeFixture();
 const pilot=run.redMovePilot!,learning=pilot.companionLearning!;
 assert.deepEqual(learning.slots,[{moveId:153,pp:12,maxPp:12}]);
 const initial={...run,redMovePilot:{...pilot,companionLearning:{...learning,slots:[{moveId:153,pp:1,maxPp:12}]}}};
 const first=stepSkyDungeon(initial,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 assert.deepEqual(first.run.redCompanionCharge,{moveId:153,slot:0,dx:1,dy:0});
 assert.equal(first.run.redMovePilot?.companionLearning?.slots[0]?.pp,0);
 assert.equal(first.run.enemies[0]?.hp,500);assert.equal(first.run.storyCompanionVitals?.hp,100);
 assert.ok(first.events.some(e=>e.type==="status-blocked"&&e.entityId==="story-companion"&&e.status==="charge"));
 assert.equal(first.events.filter(e=>e.type==="companion-move").length,1);
 const action={type:"wait",expectedRevision:1} as const;
 const second=stepSkyDungeon(JSON.parse(JSON.stringify(first.run)),action,opts);assert.ok(second.accepted);
 assert.equal(second.run.redCompanionCharge,null);assert.equal(second.run.redMovePilot?.companionLearning?.slots[0]?.pp,0);
 assert.equal(second.run.hero.moves[0]?.pp,22);assert.ok(second.run.enemies[0]!.hp<500);
 assert.deepEqual(second.run.storyCompanionPosition,run.storyCompanionPosition);
 assert.deepEqual(second,stepSkyDungeon(first.run,action,opts));
});
test("hostile ordinary moves are blocked against charging companion but Gust reaches it",()=>{
 for(const id of [154,57]){
  const {run,opts}=companionChargeFixture(153,id);
  const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
  assert.equal(first.run.redCompanionCharge?.moveId,153);
  assert.equal(first.run.enemies[0]?.redMoves?.[0]?.pp,run.enemies[0]!.redMoves![0]!.pp-1);
  assert.equal(first.run.storyCompanionVitals!.hp<100,id===57);
  assert.equal(first.events.some(e=>e.type==="status-blocked"&&e.entityId==="story-companion"&&e.status==="charge"),id===154);
 }
});
test("companion charge prevents swaps and slot replacement and consumes the interrupted opportunity",()=>{
 const {run,opts,ctx}=companionChargeFixture(151);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const swap=stepSkyDungeon(first.run,{type:"walk",dx:1,dy:1,expectedRevision:1},opts);assert.equal(swap.accepted,false);assert.equal(swap.run,first.run);
 const replace=resolveRedPilotLearningChoice(first.run,{expectedRevision:1,role:"companion",moveId:154,choice:{kind:"replace",slot:0}},red,ctx);
 assert.equal(replace.accepted,false);assert.equal(replace.run,first.run);
 const sleeping={...first.run,redCompanionConditions:{...first.run.redCompanionConditions,sleepTurns:3}};
 const second=stepSkyDungeon(sleeping,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redCompanionCharge,null);assert.equal(second.run.redMovePilot?.companionLearning?.slots[0]?.pp,8);
 assert.deepEqual(second.run.storyCompanionPosition,first.run.storyCompanionPosition);
 assert.ok(!second.events.some(e=>e.type==="companion-move"||e.type==="companion-hit"));
});
test("companion release never damages a protected body and does not retarget",()=>{
 const {run,opts}=companionChargeFixture();
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const moved={...first.run,enemies:[{...first.run.enemies[0]!,boss:true}]};
 const second=stepSkyDungeon(moved,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);
 assert.equal(second.run.redCompanionCharge,null);assert.equal(second.run.enemies[0]?.hp,500);
 assert.equal(second.run.redMovePilot?.companionLearning?.slots[0]?.pp,11);
 assert.ok(!second.events.some(e=>e.type==="companion-hit"));
});
test("companion Dig and Dive obey the same authoritative terrain predicates",()=>{
 for(const [id,water,allowed] of [[8,false,true],[156,false,false],[156,true,true]] as const){
  const {run,opts}=companionChargeFixture(id,0,true,water);
  const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(result.accepted);
  assert.equal(result.run.redCompanionCharge?.moveId,allowed?id:undefined);
  assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,allowed?11:12);
 }
});
test("companion charge gate and persisted slots are verified and stairs clear pending charge",()=>{
 const {run,ctx,opts}=companionChargeFixture();
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...ctx,enemyChargeEnabled:undefined}),/red-companion-charge-requires-enemy-pilot/);
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:{...ctx,companionChargeEnabled:undefined}}),/red-companion-charge-context-mismatch/);
 const first=stepSkyDungeon(run,{type:"wait",expectedRevision:0},opts);assert.ok(first.accepted);
 const restore=(value:DungeonRun)=>restoreDungeonRun<DungeonRun>({run_id:value.runId,pokemon_individual_id:value.hero.individualId,revision:value.revision,run_json:JSON.parse(JSON.stringify(value)),status:value.status},{floorWidth:value.floor.width,floorHeight:value.floor.height,skyDungeonId:"legacy",stageFloors:id=>id==="tiny-woods"?4:undefined,validIndividualId:id=>typeof id==="string"&&id.length>0});
 assert.deepEqual(restore(first.run),first.run);
 assert.throws(()=>restore({...first.run,redCompanionCharge:{...first.run.redCompanionCharge!,slot:3}}),/invalid-dungeon-run-snapshot/);
 assert.throws(()=>restore({...first.run,redMovePilot:{...first.run.redMovePilot!,companionChargeEnabled:undefined}}),/invalid-dungeon-run-snapshot/);
 const stairs=stepSkyDungeon({...first.run,hero:{...first.run.hero,...first.run.floor.stairs}},{type:"stairs",expectedRevision:1},opts);assert.ok(stairs.accepted);
 assert.equal(stairs.run.redCompanionCharge,null);assert.equal(stairs.run.redMovePilot?.companionLearning?.slots[0]?.pp,11);
});

test("natural sunny floor executes leader Solar Beam immediately with one PP and no pending charge",()=>{
 const {run,ctx}=leaderChargeFixture();
 const nextContext:RedMovePilotContext={...ctx,enemyChargeEnabled:true,companionChargeEnabled:true,weatherEnabled:true};
 const base=fixture();
 const fresh=initializeRedMovePilot({...base,hero:{...base.hero,hp:100,maxHp:100},enemies:[{...base.enemies[0]!,hp:500,maxHp:500,attack:1,redMoves:[]}]},red,nextContext);
 const sunny:DungeonRun={...fresh,dungeonId:"sky-tower",floorNumber:24,totalFloors:25,floor:{...fresh.floor,dungeonId:"sky-tower",number:24}};
 const opts={...options,redMoveCombat:nextContext};
 const action={type:"move",slot:0,dx:1,dy:0,expectedRevision:0} as const;
 const result=stepSkyDungeon(sunny,action,opts);assert.ok(result.accepted);
 assert.equal(result.run.redHeroCharge,null);assert.equal(result.run.hero.moves[0]?.pp,8);
 assert.ok(result.run.enemies[0]!.hp<500);
 assert.deepEqual(result,stepSkyDungeon(JSON.parse(JSON.stringify(sunny)),action,opts));
 assert.throws(()=>stepSkyDungeon(sunny,action,{...opts,redMoveCombat:{...nextContext,weatherEnabled:undefined}}),/red-weather-context-mismatch/);
 assert.throws(()=>initializeRedMovePilot(base,red,{...nextContext,companionChargeEnabled:undefined}),/red-weather-requires-charge-pilot/);
 // Earlier snapshots retain clear-weather behavior.
 assert.equal(stepSkyDungeon(run,action,{...options,redMoveCombat:ctx}).run.redHeroCharge?.moveId,151);
});
test("natural sunny weather reaches the shared autonomous dispatch for both factions",()=>{
 for(const kind of ["enemy","companion"] as const){
  const {run,ctx}=kind==="enemy"?enemyChargeFixture(151):companionChargeFixture(151);
  const pilot={...run.redMovePilot!,companionChargeEnabled:true as const,weatherEnabled:true as const};
  const sunny:DungeonRun={...run,redMovePilot:pilot,dungeonId:"sky-tower",floorNumber:24,totalFloors:25,floor:{...run.floor,dungeonId:"sky-tower",number:24}};
  const result=stepSkyDungeon(sunny,{type:"wait",expectedRevision:0},{...options,redMoveCombat:{...ctx,companionChargeEnabled:true,weatherEnabled:true}});
  assert.ok(result.accepted);
  if(kind==="enemy"){
   assert.equal(result.run.enemies[0]?.redCharge,null);assert.equal(result.run.enemies[0]?.redMoves?.[0]?.pp,8);
   assert.ok(result.events.some(e=>e.type==="enemy-hit"));
  }else{
   assert.equal(result.run.redCompanionCharge,null);assert.equal(result.run.redMovePilot?.companionLearning?.slots[0]?.pp,8);
   assert.ok(result.events.some(e=>e.type==="companion-hit"));
  }
 }
});

import {redInitialWeatherClock,redSetWeatherTimer} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-weather-rules.js";
function weatherClockFixture(){
 const {ctx}=leaderChargeFixture();
 const context:RedMovePilotContext={...ctx,enemyChargeEnabled:true,companionChargeEnabled:true,weatherEnabled:true,weatherClockEnabled:true};
 const base=fixture();
 const run=initializeRedMovePilot({...base,hero:{...base.hero,hp:100,maxHp:100},enemies:[]},red,context);
 return {run,ctx:context,opts:{...options,redMoveCombat:context}};
}
test("weather pulse reaches the actual reducer on an empty autonomous boundary, independent of leader input speed",()=>{
 const {run,opts}=weatherClockFixture();
 const initial={...run,redWeatherClock:{...redSetWeatherTimer(redInitialWeatherClock(),"hail"),damageCounter:0}};
 const action={type:"wait",expectedRevision:0} as const;
 const next=stepSkyDungeon(initial,action,opts);assert.ok(next.accepted);
 assert.equal(next.run.hero.hp,95);assert.equal(next.run.redWeatherClock?.damageCounter,9);
 assert.equal(next.run.redWeatherClock?.timers[5],19);
 assert.equal(next.run.turn,1);assert.equal(next.run.revision,1);
 assert.equal(next.events.filter(e=>e.type==="residual-damage"&&e.status==="hail"&&e.entityId==="hero").length,1);
 assert.deepEqual(next,stepSkyDungeon(JSON.parse(JSON.stringify(initial)),action,opts));
 const invalid=stepSkyDungeon(initial,{type:"walk",dx:-1,dy:0,expectedRevision:0},opts);assert.equal(invalid.accepted,false);assert.equal(invalid.run,initial);
 const fast={...initial,redHeroConditions:{defenseStage:10,paralysisTurns:0,redSpeed:{up:[10,0,0,0,0],down:[0,0,0,0,0]}}};
 const first=stepSkyDungeon(fast,action,opts);assert.ok(first.accepted);assert.equal(first.run.redWeatherClock?.damageCounter,0);
 const second=stepSkyDungeon(first.run,{type:"wait",expectedRevision:1},opts);assert.ok(second.accepted);assert.equal(second.run.redWeatherClock?.damageCounter,9);
 assert.equal(second.events.filter(e=>e.type==="residual-damage"&&e.status==="hail"&&e.entityId==="hero").length,1);
});
test("weather defeats normal enemies without combat EXP and never damages protected bosses",()=>{
 const {run,opts}=weatherClockFixture();
 const enemy={...fixture().enemies[0]!,hp:5,maxHp:100,redMoves:[]};
 const boss={...enemy,id:"protected",x:3,y:1,boss:true,hp:100};
 const initial={...run,enemies:[enemy,boss],redWeatherClock:{...redSetWeatherTimer(redInitialWeatherClock(),"hail"),damageCounter:0}};
 const next=stepSkyDungeon(initial,{type:"wait",expectedRevision:0},opts);assert.ok(next.accepted);
 assert.equal(next.run.hero.dungeonExperience,run.hero.dungeonExperience);
 assert.ok(!next.run.enemies.some(e=>e.id===enemy.id));
 assert.equal(next.run.enemies.find(e=>e.id==="protected")?.hp,100);
 assert.equal(next.events.filter(e=>e.type==="enemy-fainted"&&e.entityId===enemy.id).length,1);
});
test("weather clock persistence rejects incompatible gates and stairs reset all temporary timers",()=>{
 const {run,ctx,opts}=weatherClockFixture();
 assert.throws(()=>initializeRedMovePilot(fixture(),red,{...ctx,weatherEnabled:undefined}),/red-weather-clock-requires-weather/);
 assert.throws(()=>stepSkyDungeon(run,{type:"wait",expectedRevision:0},{...opts,redMoveCombat:{...ctx,weatherClockEnabled:undefined}}),/red-weather-clock-context-mismatch/);
 const restore=(value:DungeonRun)=>restoreDungeonRun<DungeonRun>({run_id:value.runId,pokemon_individual_id:value.hero.individualId,revision:value.revision,run_json:JSON.parse(JSON.stringify(value)),status:value.status},{floorWidth:value.floor.width,floorHeight:value.floor.height,skyDungeonId:"legacy",stageFloors:id=>id==="tiny-woods"?4:undefined,validIndividualId:id=>typeof id==="string"&&id.length>0});
 assert.deepEqual(restore(run),run);
 assert.throws(()=>restore({...run,redWeatherClock:{...redInitialWeatherClock(),damageCounter:10}}),/invalid-dungeon-run-snapshot/);
 assert.throws(()=>restore({...run,redMovePilot:{...run.redMovePilot!,weatherClockEnabled:undefined}}),/invalid-dungeon-run-snapshot/);
 const initial={...run,hero:{...run.hero,...run.floor.stairs},redWeatherClock:redSetWeatherTimer(redInitialWeatherClock(),"rain")};
 const stairs=stepSkyDungeon(initial,{type:"stairs",expectedRevision:0},opts);assert.ok(stairs.accepted);
 assert.deepEqual(stairs.run.redWeatherClock,redInitialWeatherClock());
});
