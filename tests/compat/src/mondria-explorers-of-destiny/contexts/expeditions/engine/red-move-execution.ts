/** Restricted original-move execution. No IO, random globals or client-supplied
 * damage. Caller commits the returned state only for the accepted turn.
 * Reference: pret/pmd-red@69fd3c1 dungeon_move.c (Accuracy 1 before dispatch,
 * CalcDamage and Accuracy 2 for damage), move_orb_effects_1.c (stat drops).
 */
import {redMagnitudeSample,redMagnitudeDamage,type RedRoomCombatContext} from "./red-room-rules.js";
import {redIncomingChargePolicy,redChargeProfile,redChargeReleaseMultiplierQ8,type RedChargeMode,type RedChargeWeather} from "./red-charge-rules.js";
import {redWrapPair,redApplyIngrain} from "./red-frozen-links.js";
import {redApplySeed,redApplyImmobilize} from "./red-linked-effects.js";
import {redSpeedPolicy,redSpeedChange,redSpeedAllies,type RedSpeedAlly} from "./red-speed-effects.js";
import type {RedSpeedState} from "./red-speed-clock.js";
import {redMultiplierPolicy,redMultiplierChange} from "./red-stat-multipliers.js";
import {redStagePolicy,redStageChange} from "./red-stat-effects.js";
import {redChainKind,redChainCount,redChainModifierQ8} from "./red-multi-hit.js";
import {redInflictStatus,redIsFrozen,redStatusRollUpper,type RedExtraStatus} from "./red-status.js";
import {redApplyParalysis,redSecondaryParalysis} from "./red-paralysis.js";
import {planRedMove,type RedMovePlan} from "./red-move-planner.js";
import {redAccuracyCheck,redCalculateDamage,redLowerStage,RED_TYPES,type RedDamageActor,type RedType} from "./red-damage-rules.js";
import type {DungeonEnemy,DungeonPoint,DungeonFloor,RedStatStage,RedStatStages,RedMultiplierStat,RedStatusState} from "./types.js";
import type {RedMoveCatalog,RedMoveSlot} from "./red-move-catalog.js";
export interface RedAccuracyStages {
 readonly accuracyStage?:number;readonly evasionStage?:number;readonly exposed?:boolean;
}
export type RedMoveActor=RedDamageActor&DungeonPoint&RedAccuracyStages&RedStatusState;
export type RedMoveTarget=DungeonEnemy&RedDamageActor&RedAccuracyStages&{readonly weightQ8?:number;readonly activeChargeMoveId?:number};
export type RedMoveRollKind="accuracy1"|"critical"|"variance"|"accuracy2"|"secondary"|"floor-duration"|"status-duration"|"chain-count"|"speed-duration"|"magnitude";
export type RedMoveOutcome=
 | {readonly kind:"self-condition";readonly patch:RedStatusState;readonly status:"wrap"|"ingrain";readonly turns:number}
 | {readonly kind:"speed-change";readonly recipient:"self"|"ally"|"target";readonly targetId:string;readonly speed:RedSpeedState;readonly previous:number;readonly next:number}
 | {readonly kind:"multiplier-change";readonly targetId:string;readonly stat:RedMultiplierStat;readonly previousQ8:number;readonly nextQ8:number}
 | {readonly kind:"self-stat-change";readonly stat:RedStatStage;readonly previous:number;readonly next:number}
 | {readonly kind:"heal";readonly amount:number}
 | {readonly kind:"status-blocked";readonly targetId:string;readonly status:"freeze"|"charge"}
 | {readonly kind:"status-ended";readonly targetId:string;readonly status:"freeze"}
 | {readonly kind:"floor-effect";readonly effect:"water-sport";readonly turns:number}
 | {readonly kind:"ally-boost";readonly targetId:string;readonly attackStage:number;readonly specialAttackStage:number}
 | {readonly kind:"miss";readonly targetId:string;readonly check:1|2}
 | {readonly kind:"damage";readonly targetId:string;readonly damage:number;readonly critical:boolean;readonly effectiveness:number}
 | {readonly kind:"status-applied";readonly targetId:string;readonly status:"paralysis"|"immobilize"|"leech-seed"|"wrap"|RedExtraStatus;readonly turns:number}
 | {readonly kind:"stat-change";readonly targetId:string;readonly stat:RedStatStage;readonly previous:number;readonly next:number};
type Failure=Extract<RedMovePlan,{accepted:false}>;
export type RedMoveExecution=
 | Failure
 | {readonly accepted:true;readonly moveId:number;readonly slots:readonly RedMoveSlot[];
    readonly targets:readonly RedMoveTarget[];readonly outcomes:readonly RedMoveOutcome[]};
/** Executes against an immutable authoritative snapshot. Successful target
 * acquisition spends exactly one PP, even when all accuracy checks fail.
 * Empty-target rejection retains Mondria's policy; no claim of ROM parity.
 * Ability/status/item protections, remaining special effects and exact
 * cartridge RNG order are outside this restricted gate.
 */
export function executeRedMove(input:{
 readonly catalog:RedMoveCatalog;readonly slots:readonly RedMoveSlot[];readonly slot:number;
 readonly floor:DungeonFloor;readonly actor:RedMoveActor;readonly dx:number;readonly dy:number;
 readonly targets:readonly RedMoveTarget[];readonly allies?:readonly DungeonPoint[];
 readonly companion?:DungeonPoint & {readonly hp:number;readonly id?:string;readonly attackStage?:number;readonly specialAttackStage?:number};
 readonly waterSport?:boolean;
 readonly weather?:RedChargeWeather;
 readonly actorId?:string;
 readonly hasSpeed?:boolean;readonly speedAllies?:readonly RedSpeedAlly[];
 readonly allowEmptyTarget?:boolean;readonly wallAttacker?:boolean;
 /** Internal charge adapter only; ordinary combat does not set this. */
 readonly chargeMode?:RedChargeMode;readonly chargeWeather?:RedChargeWeather;
 readonly roomCombat?:RedRoomCombatContext;
 readonly roll:(kind:RedMoveRollKind,targetId:string,upperExclusive:number)=>number;
}):RedMoveExecution{
 const {actor,targets,roll}=input;
 if(new Set(targets.map(t=>t.id)).size!==targets.length)return {accepted:false,reason:"invalid"};
 const plan=planRedMove({...input,enemies:targets});
 if(!plan.accepted)return plan;
 const move=plan.definition;
 // Resolve once: optional legacy inputs must never leak undefined into strict contracts.
 const weather=input.weather??input.chargeWeather??"clear";
 if(!RED_TYPES.includes(move.type as RedType))return {accepted:false,reason:"unsupported"};
 const outcomes:RedMoveOutcome[]=[];
 if(plan.effect==="charge-start")return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 const charge=plan.effect==="charge-release"?redChargeProfile(move.id):undefined;
 const next=new Map<string,RedMoveTarget>();
 const stages=redStagePolicy(move),multiplier=redMultiplierPolicy(move),speed=redSpeedPolicy(move);
 const applySpeed=(t:RedStatusState,recipient:"self"|"ally"|"target",id:string,direction:"up"|"down")=>{
  const change=redSpeedChange(t,direction,()=>roll("speed-duration",id,2));
  if(change.changed)outcomes.push({kind:"speed-change",recipient,targetId:id,speed:change.speed,previous:change.previous,next:change.next});
  return change;
 };
 if(plan.effect==="ingrain"){
  const patch=redApplyIngrain(actor,()=>roll("status-duration","self",15));
  if(patch)outcomes.push({kind:"self-condition",patch,status:"ingrain",turns:patch.ingrain!.turns});
  return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 }
 if(speed?.mode==="self"||speed?.mode==="team"){
  if(speed.mode==="self"){
   const change=redStageChange(actor,"attack",1);
   outcomes.push({kind:"self-stat-change",stat:"attack",previous:change.previous,next:change.next});
  }
  applySpeed(actor,"self","self","up");
  if(speed.mode==="team")for(const ally of redSpeedAllies(input.floor,actor,input.speedAllies??[]))applySpeed(ally,"ally",ally.id,"up");
  return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 }
 if(stages?.mode==="self"){
  let state:RedStatStages=actor;
  for(const [stat,delta] of stages.deltas){const change=redStageChange(state,stat,delta);state={...state,...change.patch};outcomes.push({kind:"self-stat-change",stat,previous:change.previous,next:change.next});}
  return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 }
 if(plan.effect==="water-sport"){
  const duration=roll("floor-duration","floor",2);
  if(!Number.isInteger(duration)||duration<0||duration>=2)throw new RangeError("invalid-red-floor-roll");
  outcomes.push({kind:"floor-effect",effect:"water-sport",turns:10+duration});
  return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 }
 if(plan.effect==="helping-hand"){
  const partner=input.companion!;
  const boost=(stage:number)=>{if(!Number.isInteger(stage)||stage<0||stage>20)throw new RangeError("invalid-red-stage");return Math.min(20,stage+1);};
  outcomes.push({kind:"ally-boost",targetId:partner.id??"story-companion",attackStage:boost(partner.attackStage??10),specialAttackStage:boost(partner.specialAttackStage??10)});
  return {accepted:true,moveId:move.id,slots:plan.nextSlots,targets,outcomes};
 }
 if(plan.effect==="weight-damage"&&plan.targetIds.some(id=>targets.find(t=>t.id===id)?.weightQ8===undefined))return {accepted:false,reason:"unsupported"};
 const chain=redChainKind(move);
 const count=chain?redChainCount(chain,()=>roll("chain-count",JSON.stringify(["chain",move.id]),4)):1;
 const magnitude=plan.effect==="room-magnitude"?redMagnitudeSample(roll("magnitude",input.roomCombat!.actorId,7)):undefined;
 let chainLanded=false;
 const hit=(t:RedMoveTarget,check:1|2,rollId:string)=>redAccuracyCheck({
  accuracy:check===1?move.accuracy1:move.accuracy2,accuracyStage:actor.accuracyStage??10,...(move.symbol!==null?{moveSymbol:move.symbol}:{}),weather,
  evasionStage:t.evasionStage??10,roll:roll(check===1?"accuracy1":"accuracy2",rollId,100),
  ...(t.exposed!==undefined?{targetExposed:t.exposed}:{})
 }).hit;
 chainLoop: for(let index=0;index<count;index++){
 for(const id of plan.targetIds){
  let target=next.get(id)??targets.find(t=>t.id===id)!;
  if(target.hp<=0)break chainLoop;
  // Single-hit seeds remain unchanged; chained hits get distinct deterministic rolls.
  const rollId=chain?JSON.stringify(["hit",index,id]):id;
  if(!hit(target,1,rollId)){outcomes.push({kind:"miss",targetId:id,check:1});if(chain==="rolling")break chainLoop;continue;}
  // Cartridge target dispatch rejects semi-invulnerable targets before effects.
  const incomingCharge=redIncomingChargePolicy(target.activeChargeMoveId,move.id);
  if(!incomingCharge.allowed){outcomes.push({kind:"status-blocked",targetId:id,status:"charge"});if(chain==="rolling")break chainLoop;continue;}
  if(redIsFrozen(target)){
   if(plan.effect!=="damage-burn"&&move.symbol!=="MOVE_FIRE_SPIN"){outcomes.push({kind:"status-blocked",targetId:id,status:"freeze"});if(chain==="rolling")break chainLoop;continue;}
   // BasicFireMoveAction thaws before the damaging action/second accuracy check.
   target={...target,frozenTurns:0};next.set(id,target);outcomes.push({kind:"status-ended",targetId:id,status:"freeze"});
  }
  const applyParalysis=(t:RedMoveTarget)=>{
   const updated=redApplyParalysis(t);
   if(updated!==t){next.set(id,updated);outcomes.push({kind:"status-applied",targetId:id,status:"paralysis",turns:updated.paralysisTurns!});}
  };
  const applyExtra=(t:RedMoveTarget,status:RedExtraStatus)=>{
   const updated=redInflictStatus(t,status,()=>roll("status-duration",rollId,redStatusRollUpper(status)));
   if(updated!==t){next.set(id,updated);outcomes.push({kind:"status-applied",targetId:id,status,turns:status==="sleep"?updated.sleepTurns!:status==="freeze"?updated.frozenTurns!:status==="confusion"?updated.confusionTurns!:status==="flinch"?updated.flinchTurns!:status==="constriction"?updated.constrictionTurns!:127});}
  };
  if(plan.effect==="burn"||plan.effect==="poison"||plan.effect==="sleep"||plan.effect==="bad-poison"||plan.effect==="confusion"){applyExtra(target,plan.effect);continue;}
  if(plan.effect==="paralysis"){applyParalysis(target);continue;}
  const applyStages=(t:RedMoveTarget)=>{
   let updated=t;
   for(const [stat,delta] of stages!.deltas){const change=redStageChange(updated,stat,delta);updated={...updated,...change.patch};outcomes.push({kind:"stat-change",targetId:id,stat,previous:change.previous,next:change.next});}
   next.set(id,updated);
  };
  const applyMultiplier=(t:RedMoveTarget)=>{
   const change=redMultiplierChange(t,multiplier!.stat,multiplier!.factorQ8);
   next.set(id,{...t,...change.patch});
   outcomes.push({kind:"multiplier-change",targetId:id,stat:change.stat,previousQ8:change.previous,nextQ8:change.next});
  };
  if(plan.effect==="wrap"){
   if(!input.actorId)return {accepted:false,reason:"unsupported"};
   const pair=redWrapPair(actor,target,input.actorId,id,()=>roll("status-duration",rollId,3));
   if(pair){next.set(id,{...target,...pair.target});outcomes.push({kind:"self-condition",patch:pair.source,status:"wrap",turns:127},{kind:"status-applied",targetId:id,status:"wrap",turns:pair.turns});}
   continue;
  }
  if(plan.effect==="leech-seed"||plan.effect==="immobilize"){
   if(plan.effect==="leech-seed"&&!input.actorId)return {accepted:false,reason:"unsupported"};
   const updated=plan.effect==="leech-seed"?redApplySeed(target,input.actorId!,()=>roll("status-duration",rollId,2)):redApplyImmobilize(target,()=>roll("status-duration",rollId,3));
   if(updated!==target){next.set(id,updated);outcomes.push({kind:"status-applied",targetId:id,status:plan.effect,turns:plan.effect==="leech-seed"?updated.leechSeed!.turns:updated.immobilizedTurns!});}
   continue;
  }
  if(speed?.mode==="target"){const change=applySpeed(target,"target",id,"down");if(change.changed)next.set(id,{...target,redSpeed:change.speed});continue;}
  if(multiplier&&multiplier.chance===undefined){applyMultiplier(target);continue;}
  if(stages?.mode==="target"){applyStages(target);continue;}
  if(plan.effect==="lower-attack"||plan.effect==="lower-defense"){
   const stat=plan.effect==="lower-attack"?"attack":"defense";
   const previous=(stat==="attack"?target.attackStage:target.defenseStage)??10;
   const stage=redLowerStage(previous);
   next.set(id,{...target,...(stat==="attack"?{attackStage:stage}:{defenseStage:stage})});
   outcomes.push({kind:"stat-change",targetId:id,stat,previous,next:stage});
   continue;
  }
  const result=magnitude?redMagnitudeDamage(magnitude.baseDamage,actor,target,incomingCharge.multiplierQ8,target.exposed):redCalculateDamage({attacker:actor,target,moveType:move.type as RedType,power:move.basePower,
   critChance:move.critChance??0,critRoll:roll("critical",rollId,100),varianceRoll:roll("variance",rollId,0x4000),
   ...(target.exposed!==undefined?{targetExposed:target.exposed}:{}),
   moveModifierQ8:Math.floor((charge?redChargeReleaseMultiplierQ8(charge.kind,input.chargeWeather??"clear"):chain?redChainModifierQ8(chain,index):plan.effect==="weight-damage"?target.weightQ8!:256)*incomingCharge.multiplierQ8/256),...(input.waterSport?{waterSport:true}:{}),weather});
  const twineedlePoison=(t:RedMoveTarget)=>{
   // Original checks its shared landed-hit flag on dispatch of the second strike,
   // even when that strike fails its second accuracy check.
   if(chain!=="twineedle"||index!==1||!chainLanded||t.hp<=0)return;
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<20)applyExtra(t,"poison");
  };
  if(!magnitude&&!hit(target,2,rollId)){outcomes.push({kind:"miss",targetId:id,check:2});twineedlePoison(target);if(chain==="rolling")break chainLoop;continue;}
  const damage=Math.min(target.hp,result.damage);
  const damaged={...target,hp:target.hp-damage,...(damage>0&&(!input.roomCombat||!target.teamMember)?{redMoveHit:true as const}:{})};
  next.set(id,damaged);
  outcomes.push({kind:"damage",targetId:id,damage,critical:result.critical,effectiveness:result.effectiveness});
  if(chain){
   chainLanded ||= damage>0;
   twineedlePoison(damaged);
   if(damaged.hp<=0||chain==="rolling"&&damage===0)break chainLoop;
   continue;
  }
  if(speed?.mode==="damage"&&damage>0&&damaged.hp>0){
   const chance=speed.chance!;
   const n=chance===100?0:roll("secondary",rollId,100);
   if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<chance){const change=applySpeed(damaged,"target",id,"down");if(change.changed)next.set(id,{...damaged,redSpeed:change.speed});}
  }
  if(multiplier?.chance!==undefined&&damage>0&&damaged.hp>0){
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<multiplier.chance)applyMultiplier(damaged);
  }
  if(stages?.mode==="secondary"&&damage>0&&damaged.hp>0){
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<stages.chance!)applyStages(damaged);
  }
  if(charge?.secondary&&damage>0&&damaged.hp>0){
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<charge.secondary.chance){if(charge.secondary.status==="paralysis")applyParalysis(damaged);else applyExtra(damaged,"flinch");}
  }
  if(plan.effect==="drain"&&damage>0)outcomes.push({kind:"heal",amount:Math.max(1,Math.floor(result.damage/2))});
  if((plan.effect==="damage-flinch"||plan.effect==="damage-constriction")&&damage>0&&damaged.hp>0){
   const chance=plan.effect==="damage-constriction"?10:move.symbol==="MOVE_FAKE_OUT"?35:move.symbol==="MOVE_TWISTER"?15:move.symbol==="MOVE_HEADBUTT"?25:move.symbol==="MOVE_ROCK_SLIDE"||move.symbol==="MOVE_ASTONISH"?30:move.symbol==="MOVE_HYPER_FANG"||move.symbol==="MOVE_BONE_CLUB"?10:20;
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<chance)applyExtra(damaged,plan.effect==="damage-flinch"?"flinch":"constriction");
  }
  if(plan.effect==="damage-paralysis"&&damage>0&&damaged.hp>0){
   const n=roll("secondary",rollId,100);
   if(move.symbol==="MOVE_THUNDER"){
    if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
    if(n<20)applyParalysis(damaged);
   }else if(redSecondaryParalysis(n))applyParalysis(damaged);
  }
  if((plan.effect==="damage-burn"||plan.effect==="damage-poison"||plan.effect==="damage-bad-poison"||plan.effect==="damage-freeze"||plan.effect==="damage-confusion")&&damage>0&&damaged.hp>0){
   const chance=plan.effect==="damage-burn"||plan.effect==="damage-freeze"||plan.effect==="damage-confusion"?10:plan.effect==="damage-bad-poison"?30:move.symbol==="MOVE_SMOG"?40:18;
   const n=roll("secondary",rollId,100);if(!Number.isInteger(n)||n<0||n>=100)throw Error("invalid-red-secondary-roll");
   if(n<chance)applyExtra(damaged,plan.effect==="damage-burn"?"burn":plan.effect==="damage-freeze"?"freeze":plan.effect==="damage-confusion"?"confusion":plan.effect==="damage-bad-poison"?"bad-poison":"poison");
  }
 }
 }
 return {accepted:true,moveId:input.slots[input.slot]!.moveId,slots:plan.nextSlots,targets:targets.map(t=>next.get(t.id)??t),outcomes};
}

/** Cap drain healing at missing HP, independently of the caller's faction. */
export function redMoveHealing(execution:Extract<RedMoveExecution,{accepted:true}>,hp:number,maxHp:number){
 return Math.max(0,Math.min(maxHp-hp,execution.outcomes.reduce((sum,o)=>sum+(o.kind==="heal"?o.amount:0),0)));
}

/** Stage patch produced by a self-targeted move; no changes for other outcomes. */
export function redSelfStagePatch(execution:Extract<RedMoveExecution,{accepted:true}>):RedStatStages{
 const patch:Record<string,number>={};
 for(const o of execution.outcomes)if(o.kind==="self-stat-change")patch[o.stat+"Stage"]=o.next;
 return patch;
}

/** Self and friendly patches are separate from hostile target state. */
export function redSpeedPatches(execution:Extract<RedMoveExecution,{accepted:true}>){
 const self=execution.outcomes.find(o=>o.kind==="speed-change"&&o.recipient==="self");
 const allies=execution.outcomes.flatMap(o=>o.kind==="speed-change"&&o.recipient==="ally"?[{id:o.targetId,speed:o.speed}]:[]);
 return {self:self?.kind==="speed-change"?self.speed:undefined,allies};
}

export function redSelfConditionPatch(execution:Extract<RedMoveExecution,{accepted:true}>):RedStatusState{
 const outcome=execution.outcomes.find(o=>o.kind==="self-condition");
 return outcome?.kind==="self-condition"?outcome.patch:{};
}
