import test from "node:test";
import assert from "node:assert/strict";
import {RED_MAGNITUDE_DAMAGE,RED_NATURE_POWER_MOVES,redNaturePowerMoveId,redMagnitudeSample,redMagnitudeDamage,redRoomTargetIds} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-room-rules.js";
import {executeRedMove,type RedMoveActor,type RedMoveTarget,type RedMoveRollKind} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-execution.js";
import {configuredRedMoveCatalog,type RedMoveCatalog,type RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
const row=(id:number,symbol:string,pp:number,power:number):RedMoveDefinition=>({
 id,symbol,nameKey:symbol,effectKey:symbol,basePP:pp,basePower:power,type:id===119?"TYPE_NORMAL":"TYPE_GROUND",rangeID:id===119?"MOVE_RANGE_SPECIAL":"MOVE_RANGE_ROOM_EXCEPT_USER",targetingFlags:id===119?0:0x35,aiTargetingFlags:0,accuracy1:100,accuracy2:id===118?65:100,aiWeight:20,aiConditionRandomChance:75,numberOfChainedHits:1,critChance:12});
const rows=[row(118,"MOVE_EARTHQUAKE",10,5),row(296,"MOVE_MAGNITUDE",15,2),row(119,"MOVE_NATURE_POWER",27,2)];
const catalog:RedMoveCatalog={digest:"room-fixture",move(id){const r=rows.find(r=>r.id===id);if(!r)throw Error("unknown");return r;},learnset(){throw Error("unused");}};
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:10,height:6,rows:["##########","#........#","#........#","#........#","#.......>#","##########"],rooms:[{id:1,x:1,y:1,width:4,height:3},{id:2,x:7,y:1,width:2,height:3}],spawn:{x:2,y:2},stairs:{x:8,y:4}};
const actor:RedMoveActor={x:2,y:2,level:5,teamMember:true,attack:20,defense:20,specialAttack:20,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]};
function target(id:string,x:number,y:number,extra:Partial<RedMoveTarget>={}):RedMoveTarget{return {id,x,y,hp:500,maxHp:500,level:5,teamMember:false,attack:10,defense:10,specialAttack:10,specialDefense:10,types:["TYPE_NORMAL","TYPE_NONE"],...extra};}
const targets=[target("actor",2,2,{teamMember:true}),target("ally",1,2,{teamMember:true}),target("foe",3,2),target("dig",4,2,{activeChargeMoveId:8}),target("fly",2,3,{activeChargeMoveId:153}),target("boundary",5,2),target("remote",8,2),target("protected",1,1),target("boss",3,1,{boss:true}),target("dead",4,1,{hp:0})];
const roomCombat={actorId:"actor",protectedIds:["protected"]};
const roll=(kind:RedMoveRollKind)=>kind==="variance"?8192:kind==="critical"?99:kind==="magnitude"?3:0;
function request(id:number){const maxPp=catalog.move(id).basePP;return {catalog,slots:[{moveId:id,pp:maxPp,maxPp}],slot:0,floor,actor,actorId:"actor",dx:1,dy:0,targets,roomCombat,roll};}
test("source magnitude levels use one uniform 0..6 index and exact base damage",()=>{
 assert.deepEqual(RED_MAGNITUDE_DAMAGE,[5,10,15,25,30,35,40]);
 assert.equal(Object.isFrozen(RED_MAGNITUDE_DAMAGE),true);
 for(let i=0;i<7;i++)assert.deepEqual(redMagnitudeSample(i),{level:i+4,baseDamage:RED_MAGNITUDE_DAMAGE[i]});
 for(const n of [-1,7,1.5,NaN])assert.throws(()=>redMagnitudeSample(n));
});
test("Nature Power table preserves all source rows and original 0..74 clamp",()=>{
 assert.equal(RED_NATURE_POWER_MOVES.length,76);
 assert.equal(redNaturePowerMoveId(-1),219);assert.equal(redNaturePowerMoveId(999),219);
 assert.deepEqual(RED_NATURE_POWER_MOVES.flatMap((id,i)=>id===118?[i]:[]),[11,21,44,52]);
 assert.equal(redNaturePowerMoveId(1),124);assert.equal(redNaturePowerMoveId(53),255);
 assert.throws(()=>redNaturePowerMoveId(NaN));
});
test("room acquisition includes allied and hostile actors, boundary, excludes caster, protected and remote",()=>{
 assert.deepEqual(redRoomTargetIds(floor,actor,targets,roomCombat),["ally","foe","dig","fly","boundary"]);
 const corridor={...actor,x:6,y:2};
 assert.deepEqual(redRoomTargetIds(floor,corridor,targets,roomCombat),["dig","boundary","remote"]);
});
test("Earthquake damages both factions, doubles against Dig and skips airborne actors",()=>{
 const r=executeRedMove(request(118));assert.ok(r.accepted);
 const damage=(id:string)=>500-r.targets.find(t=>t.id===id)!.hp;
 assert.ok(damage("ally")>0);assert.equal(damage("ally"),damage("foe"));
 assert.ok(Math.abs(damage("dig")-2*damage("foe"))<=1);
 for(const id of ["actor","fly","remote","protected","boss"])assert.equal(damage(id),0,id);
 assert.equal(r.targets.find(t=>t.id==="ally")?.redMoveHit,undefined);
 assert.equal(r.slots[0]?.pp,9);
});
test("Magnitude uses one shared roll, no crit, variance or second accuracy, and respects type and STAB",()=>{
 const seen:RedMoveRollKind[]=[];
 const r=executeRedMove({...request(296),roll(kind,id,upper){seen.push(kind);return roll(kind);}});assert.ok(r.accepted);
 assert.equal(seen.filter(k=>k==="magnitude").length,1);
 assert.ok(seen.every(k=>k==="magnitude"||k==="accuracy1"));
 assert.deepEqual(r.targets.slice(0,6).map(t=>t.hp),[500,475,475,450,500,475]);
 assert.equal(r.slots[0]?.pp,14);
 assert.equal(redMagnitudeDamage(25,{...actor,types:["TYPE_GROUND","TYPE_NONE"]},target("x",1,1),256).damage,37);
 assert.equal(redMagnitudeDamage(25,actor,target("x",1,1,{types:["TYPE_FLYING","TYPE_NONE"]}),256).damage,12);
});
test("Nature Power earthquake dispatch consumes only its own PP; missing tileset stays gated",()=>{
 for(const originalTilesetId of [11,21,44,52]){
  const r=executeRedMove({...request(119),roomCombat:{...roomCombat,originalTilesetId}});assert.ok(r.accepted);
  const direct=executeRedMove(request(118));assert.ok(direct.accepted);
  assert.equal(r.moveId,119);assert.deepEqual(r.slots,[{moveId:119,pp:26,maxPp:27}]);
  assert.deepEqual(r.targets,direct.targets);
 }
 assert.deepEqual(executeRedMove(request(119)),{accepted:false,reason:"unsupported"});

});
test("ordinary dispatch cannot equip room effects; real ROM accepts explicitly supplied room registry",()=>{
 const {roomCombat:_gate,...ordinary}=request(118);
 assert.deepEqual(executeRedMove(ordinary),{accepted:false,reason:"unsupported"});
 const original=configuredRedMoveCatalog();if(!original)return;
 for(const id of [118,296,119]){
  const maxPp=original.move(id).basePP;
  const r=executeRedMove({...request(id),catalog:original,slots:[{moveId:id,pp:maxPp,maxPp}],roomCombat:{...roomCombat,originalTilesetId:11}});
  assert.ok(r.accepted,String(id));
 }
});

test("all eight Nature Power branches use ROM definitions and consume the invoker PP",{skip:!process.env.MONDRIA_PMD_MOVES_JSON},()=>{
 const original=configuredRedMoveCatalog();assert.ok(original,"original ROM move catalog required");
 const called=[{tileset:0,id:219},{tileset:1,id:124},{tileset:2,id:30},{tileset:3,id:127},{tileset:8,id:145},{tileset:11,id:118},{tileset:29,id:251},{tileset:53,id:255}];
 for(const {tileset,id} of called){
  const base={...request(119),catalog:original,hasSpeed:true,targets:[target("foe",3,2)],roomCombat:{...roomCombat,originalTilesetId:tileset}};
  const calledResult=executeRedMove(base);assert.ok(calledResult.accepted,String(id));
  const maxPp=original.move(id).basePP;
  const direct=executeRedMove({...base,slots:[{moveId:id,pp:maxPp,maxPp}]});assert.ok(direct.accepted);
  assert.equal(calledResult.moveId,119);assert.deepEqual(calledResult.slots,[{moveId:119,pp:26,maxPp:27}]);
  assert.deepEqual(calledResult.targets,direct.targets,String(id));
  assert.deepEqual(calledResult.outcomes,direct.outcomes,String(id));
 }
});
test("Nature Power Stun Spore paralyzes adjacent enemies without damaging allies or distant foes",{skip:!process.env.MONDRIA_PMD_MOVES_JSON},()=>{
 const original=configuredRedMoveCatalog();assert.ok(original);
 const r=executeRedMove({...request(119),catalog:original,targets:[target("foe",3,2),target("diagonal",3,3),target("ally",1,2,{teamMember:true}),target("far",5,2)],roomCombat:{...roomCombat,originalTilesetId:1}});
 assert.ok(r.accepted);assert.deepEqual(r.targets.map(t=>t.paralysisTurns??0),[2,2,0,0]);
 assert.ok(r.targets.every(t=>t.hp===500));
});
test("Nature Power projectiles hit the first friendly or hostile body, not protected bodies",{skip:!process.env.MONDRIA_PMD_MOVES_JSON},()=>{
 const original=configuredRedMoveCatalog();assert.ok(original);
 for(const originalTilesetId of [3,29,53]){
  const ally=target("ally",3,2,{teamMember:true}),foe=target("foe",4,2);
  const req={...request(119),catalog:original,hasSpeed:true,targets:[ally,foe],allies:[ally],roomCombat:{...roomCombat,originalTilesetId}};
  const r=executeRedMove(req);assert.ok(r.accepted);
  assert.ok(r.targets[0]!.hp<500);assert.equal(r.targets[1]!.hp,500);
  assert.equal(r.targets[0]!.redMoveHit,undefined);
  const blocked=executeRedMove({...req,roomCombat:{...req.roomCombat,protectedIds:["ally"]}});assert.ok(blocked.accepted);
  assert.ok(blocked.targets.every(t=>t.hp===500));
  assert.equal(blocked.slots[0]?.pp,26);
 }
});
test("Nature Power projectile passes semi-invulnerable bodies and uses the called move's exceptions",{skip:!process.env.MONDRIA_PMD_MOVES_JSON},()=>{
 const original=configuredRedMoveCatalog();assert.ok(original);
 const base={...request(119),catalog:original,hasSpeed:true,targets:[target("fly",3,2,{activeChargeMoveId:153}),target("foe",4,2)],roomCombat:{...roomCombat,originalTilesetId:3}};
 const r=executeRedMove(base);assert.ok(r.accepted);assert.equal(r.targets[0]!.hp,500);assert.ok(r.targets[1]!.hp<500);
 const dive=target("dive",3,2,{activeChargeMoveId:156});
 const surf=executeRedMove({...base,targets:[dive],roomCombat:{...roomCombat,originalTilesetId:0}});
 const normal=executeRedMove({...base,targets:[target("dive",3,2)],roomCombat:{...roomCombat,originalTilesetId:0}});
 assert.ok(surf.accepted&&normal.accepted);
 assert.ok(Math.abs((500-surf.targets[0]!.hp)-2*(500-normal.targets[0]!.hp))<=1);
});
test("Nature Power Swift guarantees accuracy, empty calls consume one PP, Bubblebeam retains speed gate",{skip:!process.env.MONDRIA_PMD_MOVES_JSON},()=>{
 const original=configuredRedMoveCatalog();assert.ok(original);
 const base={...request(119),catalog:original,targets:[target("foe",3,2,{evasionStage:20})],actor:{...actor,accuracyStage:0},roomCombat:{...roomCombat,originalTilesetId:8}};
 const r=executeRedMove({...base,roll:kind=>kind==="variance"?8192:99});
 assert.ok(r.accepted);assert.ok(r.targets[0]!.hp<500);assert.equal(r.outcomes.some(o=>o.kind==="miss"),false);
 const empty=executeRedMove({...base,targets:[]});assert.ok(empty.accepted);assert.equal(empty.slots[0]?.pp,26);
 assert.deepEqual(executeRedMove({...base,roomCombat:{...roomCombat,originalTilesetId:53}}),{accepted:false,reason:"unsupported"});
});
