/** Linked Leech Seed and independent Shadow Hold, pret/pmd-red@69fd3c1.
 * Wrap and Ingrain use the shared frozen-class module.
 */
import type {RedMoveDefinition} from "./red-move-catalog.js";
import type {RedStatusState,DungeonEvent} from "./types.js";
import {redClearFrozenLinks} from "./red-frozen-links.js";
import type {RedType} from "./red-damage-rules.js";
export function redLinkedPolicy(move:RedMoveDefinition):"leech-seed"|"immobilize"|"wrap"|"ingrain"|undefined{
 if(move.numberOfChainedHits!==1)return;
 if(move.symbol==="MOVE_WRAP"&&move.effectKey==="MoveDescriptionWrap"&&move.rangeID==="MOVE_RANGE_FRONT_FOE")return "wrap";
 if(move.symbol==="MOVE_INGRAIN"&&move.effectKey==="MoveDescriptionIngrain"&&move.rangeID==="MOVE_RANGE_USER")return "ingrain";
 if(move.symbol==="MOVE_LEECH_SEED"&&move.effectKey==="MoveDescriptionLeechSeed"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE")return "leech-seed";
 if(move.symbol==="MOVE_SPIDER_WEB"&&move.effectKey==="MoveDescriptionLegHolder"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE")return "immobilize";
 if(move.symbol==="MOVE_MEAN_LOOK"&&move.effectKey==="MoveDescriptionLegHolder"&&move.rangeID==="MOVE_RANGE_FRONT_FOE")return "immobilize";
 if(move.symbol==="MOVE_BLOCK"&&move.effectKey==="MoveDescriptionBlock"&&move.rangeID==="MOVE_RANGE_FRONT_FOE")return "immobilize";
}
export function redCanSeed(target:RedStatusState&{readonly hp:number;readonly types:readonly RedType[]}){
 return target.hp>0&&!target.leechSeed&&!target.types.includes("TYPE_GRASS");
}
export function redApplySeed<T extends RedStatusState&{readonly hp:number;readonly types:readonly RedType[]}>(target:T,sourceId:string,roll:()=>number):T{
 if(!redCanSeed(target))return target;
 if(!sourceId)throw Error("missing-red-seed-source");
 const n=roll();if(!Number.isInteger(n)||n<0||n>=2)throw Error("invalid-red-seed-duration");
 return {...target,leechSeed:{sourceId,turns:11+n,countdown:0}};
}
export function redApplyImmobilize<T extends RedStatusState>(target:T,roll:()=>number):T{
 if(target.immobilizedTurns)return target;
 const n=roll();if(!Number.isInteger(n)||n<0||n>=3)throw Error("invalid-red-immobilize-duration");
 return {...target,...redClearFrozenLinks(target),immobilizedTurns:3+n,constrictionTurns:0,constrictionCountdown:0,frozenTurns:0};
}
export interface RedSeedActor {readonly id:string;readonly hp:number;readonly maxHp:number;readonly active:boolean;readonly state:RedStatusState}
/** End of phase processing, no combat EXP. Original drains/heals a fixed
 * ten, even when victim has less than ten HP; absent source clears the seed.
 * Stable actor identity rather than recyclable sprite indices. */
export function redSeedPhase(actors:readonly RedSeedActor[]){
 if(new Set(actors.map(a=>a.id)).size!==actors.length)throw Error("duplicate-red-seed-actor");
 const next=actors.map(a=>({...a})),events:DungeonEvent[]=[];
 for(const target of next){
  const seed=target.state.leechSeed;
  if(!seed)continue;
  if(!Number.isInteger(seed.turns)||seed.turns<1||seed.turns>12||!Number.isInteger(seed.countdown)||seed.countdown<0||seed.countdown>2)throw Error("invalid-red-seed-state");
  const source=next.find(a=>a.id===seed.sourceId&&a.hp>0&&a.id!==target.id);
  if(!source||target.hp<=0){target.state={...target.state,leechSeed:null};events.push({type:"status-ended",entityId:target.id,status:"leech-seed"});continue;}
  if(!target.active)continue;
  const turns=seed.turns-1;
  if(turns===0){target.state={...target.state,leechSeed:null};events.push({type:"status-ended",entityId:target.id,status:"leech-seed"});continue;}
  const tick=seed.countdown<=1;
  target.state={...target.state,leechSeed:{...seed,turns,countdown:tick?2:seed.countdown-1}};
  if(!tick||(target.state.frozenTurns??0)>0)continue;
  const damage=Math.min(target.hp,10),healing=Math.min(source.maxHp-source.hp,10);
  target.hp-=damage;source.hp+=healing;
  events.push({type:"residual-damage",entityId:target.id,status:"leech-seed",amount:damage});
  if(healing>0)events.push({type:"move-heal",entityId:source.id,moveId:329,amount:healing});
 }
 // A source may faint later in the same pass.
 for(const target of next)if(target.state.leechSeed&&!next.some(a=>a.id===target.state.leechSeed!.sourceId&&a.hp>0)){
  target.state={...target.state,leechSeed:null};events.push({type:"status-ended",entityId:target.id,status:"leech-seed"});
 }
 return {actors:next,events};
}
