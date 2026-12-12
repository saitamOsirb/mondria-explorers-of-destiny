import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedMoveCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import {planRedMove} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-planner.js";
import type {RedMoveCatalog,RedMoveDefinition,RedMoveSlot} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor,DungeonEnemy} from "../src/shared/mystery-dungeon-contract.js";

const row=(id:number,symbol:string,effectKey:string,rangeID:string,basePP:number,basePower:number):RedMoveDefinition=>({
 id,symbol,effectKey,rangeID,basePP,basePower,type:"TYPE_NORMAL",nameKey:symbol,
 aiWeight:10,accuracy1:100,accuracy2:100,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0
});
const records=[
 row(154,"MOVE_TACKLE","MoveDescriptionDamage","MOVE_RANGE_FRONT_FOE",22,7),
 row(217,"MOVE_GROWL","MoveDescriptionGrowl","MOVE_RANGE_ROOM_FOES",20,2),
 row(122,"MOVE_TAIL_WHIP","MoveDescriptionLowerDefense","MOVE_RANGE_FRONT_FOE",22,2),
 row(190,"MOVE_QUICK_ATTACK","MoveDescriptionTwoTilesAhead","MOVE_RANGE_TWO_TILES_FOE",13,4),
 row(92,"MOVE_LOW_KICK","MoveDescriptionLowKick","MOVE_RANGE_FRONT_FOE",22,7)
];
const catalog:RedMoveCatalog={digest:"fixture",move(id){const found=records.find(r=>r.id===id);if(!found)throw Error("unknown");return found;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:10,height:5,
 rows:["##########","#........#","#.....####","#.....####","##########"],
 rooms:[{id:1,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:8,y:1}};
const enemy=(id:string,x:number,y:number,hp=10):DungeonEnemy=>({id,x,y,hp,maxHp:10,attack:3,defense:2});
const slots=(...ids:number[]):RedMoveSlot[]=>ids.map(moveId=>({moveId,pp:catalog.move(moveId).basePP,maxPp:catalog.move(moveId).basePP}));
const input={catalog,floor,actor:{x:2,y:2},dx:1,dy:0,slot:0,enemies:[enemy("front",3,2),enemy("distant",5,3),enemy("outside",7,1),enemy("dead",4,2,0)]};
test("Tackle plans one target and spends one PP only on the immutable proposed slots",()=>{
 const moves=slots(154,217);
 const result=planRedMove({...input,slots:moves});
 assert.ok(result.accepted);
 assert.equal(result.effect,"damage");assert.deepEqual(result.targetIds,["front"]);
 assert.deepEqual(result.nextSlots.map(s=>s.pp),[21,20]);assert.deepEqual(moves.map(s=>s.pp),[22,20]);
});
test("Growl targets all living foes in the same room, not directional damage",()=>{
 const result=planRedMove({...input,slots:slots(217)});
 assert.ok(result.accepted);
 assert.equal(result.effect,"lower-attack");assert.deepEqual(result.targetIds,["front","distant"]);
 assert.equal(result.nextSlots[0]?.pp,19);
});
test("Growl in a corridor targets visible foes within two tiles",()=>{
 const result=planRedMove({...input,actor:{x:7,y:1},slots:slots(217),
 enemies:[enemy("near",8,1),enemy("two",5,1),enemy("far",4,1)]});
 assert.ok(result.accepted);assert.deepEqual(result.targetIds,["near","two"]);
});
test("Tail Whip is a defense effect despite the nonzero basePower",()=>{
 const result=planRedMove({...input,slots:slots(122)});
 assert.ok(result.accepted);assert.equal(result.effect,"lower-defense");
});
test("Quick Attack reaches two tiles but allies obstruct the ray",()=>{
 const request={...input,slots:slots(190),enemies:[enemy("two",4,2)]};
 const result=planRedMove(request);assert.ok(result.accepted);assert.deepEqual(result.targetIds,["two"]);
 assert.deepEqual(planRedMove({...request,allies:[{x:3,y:2}]}),{accepted:false,reason:"no-target"});
});
test("rejected, unsupported, depleted and malformed actions never spend PP",()=>{
 const original=slots(92);
 assert.deepEqual(planRedMove({...input,slots:original}),{accepted:false,reason:"unsupported"});
 assert.equal(original[0]?.pp,22);
 assert.deepEqual(planRedMove({...input,slots:[{...slots(154)[0]!,pp:0}]}),{accepted:false,reason:"no-pp"});
 assert.deepEqual(planRedMove({...input,slots:slots(154),dx:2}),{accepted:false,reason:"invalid"});
 assert.deepEqual(planRedMove({...input,slots:slots(154),slot:1}),{accepted:false,reason:"invalid"});
 assert.deepEqual(planRedMove({...input,slots:slots(154,154)}),{accepted:false,reason:"invalid"});
 assert.deepEqual(planRedMove({...input,slots:slots(154),enemies:[]}),{accepted:false,reason:"no-target"});
 assert.deepEqual(planRedMove({...input,slots:slots(154),actor:{x:5,y:2},dx:1}),{accepted:false,reason:"no-target"});
});

const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("real imported catalog distinguishes one hundred twenty-three supported plans from unsupported special effects",{skip:!source},()=>{
 const original=parseRedMoveCatalog(readFileSync(source!));
 for(const [id,effect] of [[154,"damage"],[260,"damage"],[250,"damage"],[182,"damage"],[190,"damage"],[217,"lower-attack"],[122,"lower-defense"],[224,"lower-defense"],[188,"damage-paralysis"],[192,"paralysis"],[92,"weight-damage"],[307,"water-sport"],[185,"helping-hand"],[262,"damage-burn"],[157,"damage-burn"],[292,"damage-burn"],[47,"burn"],[196,"poison"],[199,"poison"],[200,"damage-poison"],[147,"damage-poison"],[111,"sleep"],[84,"sleep"],[231,"sleep"],[79,"sleep"],[197,"bad-poison"],[198,"damage-bad-poison"],[101,"damage-freeze"],[270,"damage-freeze"],[344,"damage-freeze"],[13,"confusion"],[171,"confusion"],[234,"damage-confusion"],[107,"damage-confusion"],[114,"damage-confusion"],[310,"damage-confusion"],[345,"damage-freeze"],[53,"damage-burn"],[251,"damage"],[353,"damage"],[30,"damage-flinch"],[32,"damage-constriction"],[46,"damage-flinch"],[63,"damage-flinch"],[69,"damage-constriction"],[76,"drain"],[80,"drain"],[125,"damage-constriction"],[135,"drain"],[139,"damage-flinch"],[143,"damage-constriction"],[221,"damage-flinch"],[226,"damage-flinch"],[261,"damage-flinch"],[271,"damage-flinch"],[289,"damage-flinch"],[291,"damage-constriction"],[303,"damage-flinch"],[320,"drain"],[2,"multi-hit"],[39,"multi-hit"],[105,"multi-hit"],[163,"multi-hit"],[164,"multi-hit"],[168,"multi-hit"],[175,"multi-hit"],[180,"multi-hit"],[201,"multi-hit"],[210,"multi-hit"],[222,"multi-hit"],[285,"multi-hit"],[290,"multi-hit"],[306,"multi-hit"],[311,"multi-hit"],[312,"multi-hit"],[346,"multi-hit"],[347,"multi-hit"],[350,"multi-hit"],[55,"self-stage"],[56,"self-stage"],[58,"self-stage"],[70,"self-stage"],[99,"self-stage"],[148,"self-stage"],[169,"self-stage"],[181,"self-stage"],[186,"self-stage"],[195,"self-stage"],[202,"self-stage"],[215,"self-stage"],[258,"self-stage"],[265,"self-stage"],[288,"self-stage"],[302,"self-stage"],[319,"self-stage"],[333,"self-stage"],[33,"target-stage"],[83,"target-stage"],[142,"target-stage"],[146,"target-stage"],[273,"target-stage"],[1,"damage-stage"],[62,"damage-stage"],[109,"damage-stage"],[127,"damage-stage"],[275,"damage-stage"],[335,"damage-stage"],[11,"target-multiplier"],[27,"target-multiplier"],[42,"damage-multiplier"],[86,"immobilize"],[89,"immobilize"],[194,"immobilize"],[329,"leech-seed"],[294,"wrap"],[233,"ingrain"],[57,"damage"],[64,"damage-paralysis"],[136,"damage"],[162,"damage-flinch"],[219,"damage"],[124,"paralysis"],[145,"damage"]] as const){
  const maxPp=original.move(id).basePP;
  const result=planRedMove({...input,catalog:original,companion:{x:2,y:3,hp:10},slots:[{moveId:id,pp:maxPp,maxPp}]});
  assert.ok(result.accepted,original.move(id).symbol??String(id));
  assert.equal(result.effect,effect);
 }
 for(const id of [9,91,253,43,95,97,343]){
  const maxPp=original.move(id).basePP;
  assert.deepEqual(planRedMove({...input,catalog:original,slots:[{moveId:id,pp:maxPp,maxPp}]}),{accepted:false,reason:"unsupported"});
 }
 const maxPp=original.move(92).basePP;
 assert.deepEqual(planRedMove({...input,catalog:original,slots:[{moveId:92,pp:maxPp,maxPp}],enemies:[]}),{accepted:false,reason:"no-target"});
});

test("real imported catalog gates all eleven speed effects behind fractional clock", {skip:!source},()=>{
 const original=parseRedMoveCatalog(readFileSync(source!));
 for(const [id,effect] of [[16,"damage-speed"],[23,"target-speed"],[71,"damage-speed"],[73,"damage-speed"],[95,"team-speed"],[97,"damage-speed"],[106,"target-speed"],[255,"damage-speed"],[299,"damage-speed"],[343,"self-speed"],[351,"target-speed"]] as const){
  const maxPp=original.move(id).basePP,request={...input,catalog:original,slots:[{moveId:id,pp:maxPp,maxPp}]};
  assert.deepEqual(planRedMove(request),{accepted:false,reason:"unsupported"});
  const result=planRedMove({...request,hasSpeed:true});assert.ok(result.accepted,original.move(id).symbol??String(id));assert.equal(result.effect,effect);assert.equal(result.nextSlots[0]?.pp,maxPp-1);
 }
});
