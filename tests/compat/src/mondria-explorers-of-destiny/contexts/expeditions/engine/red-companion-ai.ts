import {redChargeProfile,redChargeTerrainAllowed,type RedChargeTerrain} from "./red-charge-rules.js";
/** Candidate selection for the restricted companion pilot. Uses the shared
 * planner, original aiWeight and a bounded elemental preference. This is not
 * a port of the full original IQ/weighted regular-attack scheduler.
 */
import {redCanSeed} from "./red-linked-effects.js";
import {redCanChangeSpeed,redSpeedAllies,type RedSpeedAlly} from "./red-speed-effects.js";
import {redMultiplierPolicy,redMultiplierChange} from "./red-stat-multipliers.js";
import {redStagePolicy,redStageChange} from "./red-stat-effects.js";
import {RED_DIRECTIONS} from "./red-projectile.js";
import {redCanInflict,redIsFrozen} from "./red-status.js";
import {planRedMove,type RedMovePlan} from "./red-move-planner.js";
import {redTypeEffect,type RedType} from "./red-damage-rules.js";
import {canSeeDungeonPosition} from "./vision.js";
import type {RedMoveActor,RedMoveTarget} from "./red-move-execution.js";
import type {RedMoveCatalog,RedMoveSlot} from "./red-move-catalog.js";
import type {DungeonFloor,DungeonPoint} from "./types.js";
type Accepted=Extract<RedMovePlan,{accepted:true}>;
type Candidate={slot:number;dx:number;dy:number;plan:Accepted;weight:number};

export function chooseRedCompanionMove(input:{
 readonly catalog:RedMoveCatalog;readonly slots:readonly RedMoveSlot[];
 readonly floor:DungeonFloor;readonly actor:RedMoveActor;readonly targets:readonly RedMoveTarget[];
 readonly allies:readonly DungeonPoint[];readonly protectedIds:readonly string[];
 readonly companion?:DungeonPoint & {readonly id:string;readonly hp:number;readonly attackStage?:number;readonly specialAttackStage?:number};
 readonly waterSport:boolean;
 readonly hasSpeed?:boolean;readonly speedAllies?:readonly RedSpeedAlly[];
 readonly elementalPreference?:boolean;readonly wallAttacker?:boolean;
 readonly chargeTerrainFor?:(moveId:number)=>RedChargeTerrain|undefined;
 readonly forcedDirection?:{readonly dx:number;readonly dy:number};
 readonly roll:(upperExclusive:number)=>number;
}):Candidate|undefined{
 const visible=input.targets.filter(t=>t.hp>0&&!input.protectedIds.includes(t.id)&&canSeeDungeonPosition(input.floor,input.actor,t));
 if(!visible.length)return;
 const ids=new Set(visible.map(t=>t.id)),candidates:Candidate[]=[];
 for(let slot=0;slot<input.slots.length;slot++){
  const moveSlot=input.slots[slot]!;
  if(moveSlot.pp<=0)continue;
  const charge=redChargeProfile(moveSlot.moveId);
  const terrain=charge?input.chargeTerrainFor?.(moveSlot.moveId):undefined;
  if(charge&&(!terrain||!redChargeTerrainAllowed(charge.kind,terrain)))continue;
  let best:Candidate|undefined;
  for(const [dx,dy] of RED_DIRECTIONS){
   if(input.forcedDirection&&(dx!==input.forcedDirection.dx||dy!==input.forcedDirection.dy))continue;
   const plan=planRedMove({...input,slot,dx,dy,enemies:input.targets,...(charge?{chargeMode:"release" as const}:{})});
   if(!plan.accepted||plan.definition.aiWeight<=0||(charge&&!plan.targetIds.length))continue;
   // Never filter protected bodies out of the planner: they must obstruct rays.
   if(plan.effect!=="water-sport"&&plan.effect!=="helping-hand"&&plan.effect!=="self-stage"&&plan.targetIds.some(id=>!ids.has(id)))continue;
   const targets=visible.filter(t=>plan.targetIds.includes(t.id));
   if(plan.effect!=="damage-burn"&&plan.definition.symbol!=="MOVE_FIRE_SPIN"&&targets.some(redIsFrozen))continue;
   let preference=2;
   switch(plan.effect){
    case "wrap":if(input.actor.wrap||!targets.some(t=>!t.wrap))continue;break;
    case "ingrain":if(input.actor.ingrain)continue;break;
    case "leech-seed":if(!targets.some(redCanSeed))continue;break;
    case "immobilize":if(!targets.some(t=>!t.immobilizedTurns))continue;break;
    case "self-speed":if(!redCanChangeSpeed(input.actor,"up")&&(input.actor.attackStage??10)>=20)continue;break;
    case "team-speed":if(!redCanChangeSpeed(input.actor,"up")&&!redSpeedAllies(input.floor,input.actor,input.speedAllies??[]).some(a=>redCanChangeSpeed(a,"up")))continue;break;
    case "target-speed":if(!targets.some(t=>redCanChangeSpeed(t,"down")))continue;break;
    case "target-multiplier":{const p=redMultiplierPolicy(plan.definition)!;if(!targets.some(t=>{const c=redMultiplierChange(t,p.stat,p.factorQ8);return c.next!==c.previous;}))continue;break;}
    case "self-stage":if(!redStagePolicy(plan.definition)!.deltas.some(([stat,delta])=>{const c=redStageChange(input.actor,stat,delta);return c.next!==c.previous;}))continue;break;
    case "target-stage":if(!targets.some(t=>redStagePolicy(plan.definition)!.deltas.some(([stat,delta])=>{const c=redStageChange(t,stat,delta);return c.next!==c.previous;})))continue;break;
    case "water-sport":
     if(input.waterSport||!visible.some(t=>t.types.includes("TYPE_FIRE")))continue;
     break;
    case "helping-hand":
     if(!input.companion)continue;
     if((input.companion.attackStage??10)>=20&&(input.companion.specialAttackStage??10)>=20)continue;
     break;
    case "lower-attack":if(!targets.some(t=>(t.attackStage??10)>0))continue;break;
    case "lower-defense":if(!targets.some(t=>(t.defenseStage??10)>0))continue;break;
    case "burn":case "poison":case "sleep":case "bad-poison":case "confusion":{const status=plan.effect;if(!targets.some(t=>redCanInflict(status,t)))continue;break;}
    case "paralysis":if(!targets.some(t=>!(t.paralysisTurns??0)))continue;break;
    default:
     if(plan.effect==="weight-damage"&&targets.some(t=>t.weightQ8===undefined))continue;
     preference=input.elementalPreference===false?2:Math.max(...targets.map(t=>{const effect=redTypeEffect(plan.definition.type as RedType,t.types,t.exposed).multiplierQ16;return effect>65536?3:effect<65536?1:2;}));
   }
   const weight=plan.definition.aiWeight*preference;
   if(!best||weight>best.weight)best={slot,dx,dy,plan,weight};
  }
  // One candidate per slot, not per direction: no artificial weight inflation.
  if(best)candidates.push(best);
 }
 const total=candidates.reduce((sum,c)=>sum+c.weight,0);
 if(!total)return;
 let roll=input.roll(total);
 if(!Number.isInteger(roll)||roll<0||roll>=total)throw new RangeError("invalid-red-companion-ai-roll");
 for(const candidate of candidates){if(roll<candidate.weight)return candidate;roll-=candidate.weight;}
 throw Error("invalid-red-companion-ai-selection");
}
