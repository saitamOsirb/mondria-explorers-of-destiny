import {redActiveWeather,type RedWeatherClock} from "./red-weather-rules.js";
import {redLeaderChargeSupported,redTerrainChargeMove} from "./red-charge-rules.js";
import {redFloorChargeTerrain,redOriginalChargeTerrain} from "./red-floor-environment.js";
import {executeRedAutonomousDispatch} from "./red-charge-turn.js";
import {redWallCombatAllowed} from "./red-terrain-persistence.js";
/** Restricted hostile actor bridge. Source: pret/pmd-red@69fd3c1,
 * dungeon_mon_spawn.c and dungeon_leveling.c sub_8072AC8. Four source slots,
 * replacing a random slot for every subsequent level-up entry. The cartridge
 * caches this selection by species/level; our stable seed emulates that policy.
 * Unsupported effects are removed AFTER selection, never silently substituted.
 */
import {redCanEquip} from "./red-move-learning.js";
import {chooseRedCompanionMove} from "./red-companion-ai.js";
import {executeRedMove,redSelfConditionPatch,redMoveHealing,redSelfStagePatch,redSpeedPatches,type RedMoveTarget,type RedMoveRollKind} from "./red-move-execution.js";
import type {RedMoveCatalog,RedMoveSlot} from "./red-move-catalog.js";
import {redProgressAt,type RedCatalog} from "./red-rescue-catalog.js";
import type {RedMovePilotContext} from "./red-move-pilot.js";
import type {DungeonEnemy,DungeonFloor,DungeonPoint,DungeonEvent} from "./types.js";
export function redEnemyInitialSlots(catalog:RedMoveCatalog,pmdId:number,level:number,hasWeights:boolean,roll:(entry:number)=>number,hasSpeed=false,hasCharge=false,hasTerrainCharge=false):readonly RedMoveSlot[]{
 if(!Number.isInteger(level)||level<1||level>100)throw Error("invalid-red-enemy-level");
 const ids:number[]=[];
 for(const [index,entry] of catalog.learnset(pmdId).levelUp.entries()){
  if(entry.level>level)break;
  if(ids.length<4)ids.push(entry.moveId);
  else{const slot=roll(index);if(!Number.isInteger(slot)||slot<0||slot>3)throw Error("invalid-red-enemy-slot-roll");ids[slot]=entry.moveId;}
 }
 return [...new Set(ids)].filter(id=>redCanEquip(catalog,id,hasWeights,hasSpeed,hasCharge,false,false,hasTerrainCharge)).map(moveId=>{const maxPp=catalog.move(moveId).basePP;return {moveId,pp:maxPp,maxPp};});
}
export function resolveRedEnemyMove(input:{
 readonly enemy:DungeonEnemy;readonly enemies:readonly DungeonEnemy[];
 readonly floor:DungeonFloor;readonly team:readonly RedMoveTarget[];readonly obstacles:readonly DungeonPoint[];
 readonly red:RedCatalog;readonly context:RedMovePilotContext;readonly waterSport:boolean;readonly weatherClock?:RedWeatherClock;
 readonly forcedDirection?:{readonly dx:number;readonly dy:number};
 readonly roll:(kind:RedMoveRollKind|"ai-choice",id:string,upper:number)=>number;
}){
 const {enemy,enemies,floor,team,red,context,waterSport,roll}=input;
 if(enemy.boss||enemy.redPmdId===undefined||enemy.redLevel===undefined||!enemy.redMoves?.length)return undefined;
 const stats=redProgressAt(red.byPmd(enemy.redPmdId),enemy.redLevel);
 const actor={...stats,...enemy,level:enemy.redLevel,teamMember:false,types:context.types.byPmd(enemy.redPmdId)};
 const allies=enemies.filter(e=>e.id!==enemy.id&&e.hp>0);
 const possibleAllies=allies.filter(e=>!e.boss&&((e.attackStage??10)<20||(e.specialAttackStage??10)<20));
 // Reuse the same ally support planner to select a legal friendly target.
 const partner=possibleAllies.find(e=>Math.max(Math.abs(e.x-enemy.x),Math.abs(e.y-enemy.y))<=2)
  ??possibleAllies[0];
 const selection={actorId:enemy.id,catalog:context.moves,slots:enemy.redMoves,floor,weather:redActiveWeather(floor,context.weatherEnabled,input.weatherClock),actor,wallAttacker:!!context.wallActorsEnabled&&redWallCombatAllowed(floor,context.terrainMovement?.byPmd(enemy.redPmdId)),targets:team,allies:[...allies,...input.obstacles],
  protectedIds:[],hasSpeed:!!context.speedClockEnabled,speedAllies:allies.filter(e=>!e.boss),...(partner?{companion:partner}:{}),waterSport,elementalPreference:false,...(input.forcedDirection?{forcedDirection:input.forcedDirection}:{})};
 const chargeTerrainFor=(moveId:number)=>context.enemyChargeEnabled&&redLeaderChargeSupported(moveId,!!context.heroTerrainChargeEnabled)?
   (redTerrainChargeMove(moveId)?redOriginalChargeTerrain(floor,enemy):redFloorChargeTerrain(floor,enemy)):undefined;
 const pending=context.enemyChargeEnabled?enemy.redCharge:undefined;
 const choice=pending?{slot:pending.slot,dx:pending.dx,dy:pending.dy}:chooseRedCompanionMove({...selection,chargeTerrainFor,roll:upper=>roll("ai-choice",enemy.id,upper)});
 if(!choice)return undefined;
 const dispatch:Parameters<typeof executeRedMove>[0]={...selection,slot:choice.slot,dx:choice.dx,dy:choice.dy,roll:(kind,id,upper)=>roll(kind,JSON.stringify([enemy.id,id]),upper)};
 const executed=executeRedAutonomousDispatch(dispatch,pending,chargeTerrainFor,"red-enemy-plan-execution-mismatch");
 if(!executed)return undefined;
 const {execution:result,nextCharge}=executed;
 const healing=redMoveHealing(result,enemy.hp,enemy.maxHp);
 const events:DungeonEvent[]=[{type:"enemy-move",entityId:enemy.id,moveId:result.moveId,slot:choice.slot,targetIds:nextCharge?[]:pending?[...new Set(result.outcomes.flatMap(o=>"targetId" in o?[o.targetId]:[]))]:"plan" in choice?choice.plan.targetIds:[]}];
 for(const o of result.outcomes){
  if(o.kind==="heal"){if(healing>0)events.push({type:"move-heal",entityId:enemy.id,moveId:result.moveId,amount:healing});}
  else if(o.kind==="self-condition")events.push({type:"status-applied",entityId:enemy.id,status:o.status,turns:o.turns});
  else if(o.kind==="speed-change")events.push({type:"speed-changed",entityId:o.recipient==="self"?enemy.id:o.targetId,moveId:result.moveId,previous:o.previous,next:o.next});
  else if(o.kind==="damage")events.push({type:o.targetId==="story-companion"?"enemy-hit-companion":"enemy-hit",entityId:enemy.id,amount:o.damage});
  else if(o.kind==="miss")events.push({type:"move-missed",entityId:o.targetId,moveId:result.moveId,check:o.check});
  else if(o.kind==="status-blocked")events.push({type:"status-blocked",entityId:o.targetId,status:o.status,moveId:result.moveId});
  else if(o.kind==="status-ended")events.push({type:"status-ended",entityId:o.targetId,status:o.status});
  else if(o.kind==="status-applied")events.push({type:"status-applied",entityId:o.targetId,status:o.status,turns:o.turns});
  else if(o.kind==="self-stat-change")events.push({type:"stat-changed",entityId:enemy.id,moveId:result.moveId,stat:o.stat,previous:o.previous,next:o.next});
  else if(o.kind==="multiplier-change")events.push({type:"stat-multiplier-changed",entityId:o.targetId,moveId:result.moveId,stat:o.stat,previousQ8:o.previousQ8,nextQ8:o.nextQ8});
  else if(o.kind==="stat-change")events.push({type:"stat-changed",entityId:o.targetId,moveId:result.moveId,stat:o.stat,previous:o.previous,next:o.next});
  else if(o.kind==="ally-boost")events.push({type:"ally-boost",entityId:o.targetId,attackStage:o.attackStage,specialAttackStage:o.specialAttackStage});
  else events.push({type:"floor-effect",effect:o.effect,turns:o.turns});
 }
 const floorEffect=result.outcomes.find(o=>o.kind==="floor-effect"),boost=result.outcomes.find(o=>o.kind==="ally-boost");
 const speedPatches=redSpeedPatches(result);
 return {speedPatches,enemy:{...enemy,...(nextCharge!==undefined?{redCharge:nextCharge}:{}),...redSelfStagePatch(result),...redSelfConditionPatch(result),...(speedPatches.self?{redSpeed:speedPatches.self}:{}),hp:enemy.hp+healing,redMoves:result.slots},team:result.targets,events,
  ...(floorEffect?{waterSportTurns:floorEffect.turns}:{}),
  ...(boost?{boost:{id:boost.targetId,attackStage:boost.attackStage,specialAttackStage:boost.specialAttackStage}}:{})};
}
