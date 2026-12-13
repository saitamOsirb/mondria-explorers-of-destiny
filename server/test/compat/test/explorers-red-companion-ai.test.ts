import test from "node:test";
import assert from "node:assert/strict";
import {chooseRedCompanionMove} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-companion-ai.js";
import type {RedMoveActor,RedMoveTarget} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import type {RedMoveCatalog,RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
const move=(id:number,symbol:string,type:string,basePP:number,effectKey:string,rangeID:string,aiWeight=20):RedMoveDefinition=>({id,symbol,type,basePP,effectKey,rangeID,aiWeight,nameKey:symbol,basePower:7,accuracy1:125,accuracy2:125,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0});
const rows=[move(107,"MOVE_PSYBEAM","TYPE_PSYCHIC",17,"MoveDescriptionConfuseChanceDistance","MOVE_RANGE_STRAIGHT_LINE"),move(13,"MOVE_CONFUSE_RAY","TYPE_GHOST",13,"MoveDescriptionConfuseRay","MOVE_RANGE_FRONT_FOE"),move(154,"MOVE_TACKLE","TYPE_NORMAL",22,"MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE"),move(182,"MOVE_VINE_WHIP","TYPE_GRASS",15,"MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE"),move(190,"MOVE_QUICK_ATTACK","TYPE_NORMAL",13,"MoveDescriptionTwoTilesAhead","MOVE_RANGE_TWO_TILES_FOE"),move(217,"MOVE_GROWL","TYPE_NORMAL",20,"MoveDescriptionGrowl","MOVE_RANGE_ROOM_FOES"),move(192,"MOVE_THUNDER_WAVE","TYPE_ELECTRIC",17,"MoveDescriptionParalyze","MOVE_RANGE_FRONT_FOE"),move(307,"MOVE_WATER_SPORT","TYPE_WATER",19,"MoveDescriptionWaterSport","MOVE_RANGE_FLOOR_POKEMON"),move(185,"MOVE_HELPING_HAND","TYPE_NORMAL",17,"MoveDescriptionHelpingHand","MOVE_RANGE_ROOM_ONLY")];
const catalog:RedMoveCatalog={digest:"fixture",move(id){const row=rows.find(m=>m.id===id);if(!row)throw Error("unknown");return row;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:7,height:5,rows:["#######","#.....#","#.....#","#....>#","#######"],rooms:[{id:1,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:5,y:3}};
const actor:RedMoveActor={x:2,y:2,level:5,teamMember:true,attack:20,specialAttack:15,defense:10,specialDefense:10,types:["TYPE_GRASS","TYPE_NONE"]};
const foe:RedMoveTarget={...actor,id:"foe",x:3,y:2,teamMember:false,types:["TYPE_WATER","TYPE_NONE"],hp:30,maxHp:30};
const slots=(...ids:number[])=>ids.map(moveId=>({moveId,pp:catalog.move(moveId).basePP,maxPp:catalog.move(moveId).basePP}));
const input={catalog,floor,actor,targets:[foe],allies:[],protectedIds:[],companion:{x:1,y:2,hp:30,id:"hero"},waterSport:false,roll:()=>0};
test("original aiWeight is combined with elemental preference once per slot",()=>{
 const a=chooseRedCompanionMove({...input,slots:slots(154,182),roll:upper=>{assert.equal(upper,100);return 39;}});
 assert.equal(a?.plan.definition.id,154);assert.equal(a?.weight,40);
 const b=chooseRedCompanionMove({...input,slots:slots(154,182),roll:()=>40});
 assert.equal(b?.plan.definition.id,182);assert.equal(b?.weight,60);
});
test("Quick Attack targets two tiles but never passes allies or protected bodies",()=>{
 const distant={...foe,x:4};
 const request={...input,targets:[distant],slots:slots(190)};
 assert.equal(chooseRedCompanionMove(request)?.plan.targetIds[0],"foe");
 assert.equal(chooseRedCompanionMove({...request,allies:[{x:3,y:2}]}),undefined);
 assert.equal(chooseRedCompanionMove({...request,targets:[{...foe,id:"guard"},distant],protectedIds:["guard"]}),undefined);
});
test("room effects reject protected targets and skip redundant paralysis or stat floors",()=>{
 assert.equal(chooseRedCompanionMove({...input,slots:slots(217),targets:[foe,{...foe,id:"guard",x:4}],protectedIds:["guard"]}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(192),targets:[{...foe,paralysisTurns:1}]}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(217),targets:[{...foe,attackStage:0}]}),undefined);
});
test("floor and ally support require relevant combat and cannot refresh active or capped effects",()=>{
 const fire={...foe,types:["TYPE_FIRE","TYPE_NONE"] as const};
 assert.equal(chooseRedCompanionMove({...input,slots:slots(307),targets:[fire]})?.plan.effect,"water-sport");
 assert.equal(chooseRedCompanionMove({...input,slots:slots(307),targets:[fire],waterSport:true}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(307)}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(185)})?.plan.targetIds[0],"hero");
 assert.equal(chooseRedCompanionMove({...input,slots:slots(185),companion:{...input.companion,attackStage:20,specialAttackStage:20}}),undefined);
 assert.equal(chooseRedCompanionMove({...input,slots:slots(185),targets:[]}),undefined);
});

test("long-range AI selects visible enemies, respects forced direction and rejects repeated confusion",()=>{
 const request={...input,targets:[{...foe,x:5}],slots:slots(107)};
 assert.equal(chooseRedCompanionMove(request)?.plan.targetIds[0],"foe");
 assert.equal(chooseRedCompanionMove({...request,forcedDirection:{dx:0,dy:1}}),undefined);
 assert.equal(chooseRedCompanionMove({...request,allies:[{x:4,y:2}]}),undefined);
 assert.equal(chooseRedCompanionMove({...input,targets:[{...foe,confusionTurns:2}],slots:slots(13)}),undefined);
});
