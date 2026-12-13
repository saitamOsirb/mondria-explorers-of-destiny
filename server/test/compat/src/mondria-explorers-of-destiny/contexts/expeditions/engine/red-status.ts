/** Original burn-class and sleep-class conditions. Source pret/pmd-red@69fd3c1:
 * dungeon_config.c, move_orb_effects_1.c, dungeon_turn_effects.c.
 * Burn and poison last until floor exit; first residual tick at next boundary.
 * Sleep is independent. Burn does not use the main-series attack penalty.
 */
import {redClearFrozenLinks} from "./red-frozen-links.js";
import type {RedStatusState} from "./types.js";
import type {RedType} from "./red-damage-rules.js";
export type RedExtraStatus="burn"|"poison"|"sleep"|"bad-poison"|"freeze"|"confusion"|"flinch"|"constriction";
export const redIsFrozen=(state:RedStatusState)=> (state.frozenTurns??0)>0;
export const redIsPoisoned=(state:RedStatusState|undefined)=>state?.residualStatus==="poison"||state?.residualStatus==="bad-poison";
export const redStatusRollUpper=(status:RedExtraStatus)=>status==="freeze"?2:status==="confusion"?6:status==="constriction"?3:status==="flinch"?1:4;
export function redCanInflict(status:RedExtraStatus,target:RedStatusState&{readonly hp:number;readonly types:readonly RedType[]}){
 if(target.hp<=0)return false;
 if(status==="flinch")return !(target.flinchTurns??0);
 if(status==="constriction")return !(target.constrictionTurns??0);
 if(status==="confusion")return !(target.confusionTurns??0);
 if(status==="freeze")return !redIsFrozen(target)&&!target.types.includes("TYPE_ICE");
 if(status==="sleep")return !(target.sleepTurns??0);
 if(status==="burn"&&target.types.includes("TYPE_FIRE"))return false;
 if(status==="poison"&&target.residualStatus==="bad-poison")return false;
 if((status==="poison"||status==="bad-poison")&&(target.types.includes("TYPE_POISON")||target.types.includes("TYPE_STEEL")))return false;
 return target.residualStatus!==status;
}
export function redInflictStatus<T extends RedStatusState&{readonly hp:number;readonly types:readonly RedType[]}>(target:T,status:RedExtraStatus,roll:()=>number):T{
 if(!redCanInflict(status,target))return target;
 if(status==="flinch")return {...target,flinchTurns:2,confusionTurns:0};
 if(status==="constriction"){
  const n=roll();if(!Number.isInteger(n)||n<0||n>=3)throw Error("invalid-red-constriction-roll");
  return {...target,...redClearFrozenLinks(target),constrictionTurns:4+n,constrictionCountdown:0,frozenTurns:0,...(target.immobilizedTurns!==undefined?{immobilizedTurns:0}:{})};
 }
 if(status==="confusion"){
  const n=roll();if(!Number.isInteger(n)||n<0||n>=6)throw Error("invalid-red-confusion-roll");
  return {...target,confusionTurns:7+n,flinchTurns:0};
 }
 if(status==="freeze"){
  const n=roll();if(!Number.isInteger(n)||n<0||n>=2)throw Error("invalid-red-freeze-roll");
  return {...target,...redClearFrozenLinks(target),frozenTurns:4+n,...(target.immobilizedTurns!==undefined?{immobilizedTurns:0}:{}),constrictionTurns:0,constrictionCountdown:0};
 }
 if(status==="sleep"){
  const n=roll();if(!Number.isInteger(n)||n<0||n>=4)throw Error("invalid-red-sleep-roll");
  return {...target,sleepTurns:3+n};
 }
 return {...target,residualStatus:status,residualCountdown:0,paralysisTurns:0};
}
export function redStatusBoundary<T extends RedStatusState>(state:T){
 const sleep=state.sleepTurns??0;
 if(!Number.isInteger(sleep)||sleep<0||sleep>6)throw Error("invalid-red-sleep-turns");
 const frozen=state.frozenTurns??0;
 if(!Number.isInteger(frozen)||frozen<0||frozen>5)throw Error("invalid-red-freeze-turns");
 const confused=state.confusionTurns??0;
 if(!Number.isInteger(confused)||confused<0||confused>12)throw Error("invalid-red-confusion-turns");
 const flinch=state.flinchTurns??0,constriction=state.constrictionTurns??0;
 if(!Number.isInteger(flinch)||flinch<0||flinch>2||!Number.isInteger(constriction)||constriction<0||constriction>6)throw Error("invalid-red-action-status");
 const immobilized=state.immobilizedTurns??0;
 if(!Number.isInteger(immobilized)||immobilized<0||immobilized>5)throw Error("invalid-red-immobilized-turns");
 const next=sleep||frozen||confused||flinch||constriction||immobilized?{...state,...(immobilized?{immobilizedTurns:immobilized-1}:{}),...(sleep?{sleepTurns:sleep-1}:{}),...(frozen?{frozenTurns:frozen-1}:{}),...(confused?{confusionTurns:confused-1}:{}),...(flinch?{flinchTurns:flinch-1}:{}),...(constriction?{constrictionTurns:constriction-1,...(constriction===1?{constrictionCountdown:0}:{})}:{})}:state;
 return {state:next,asleep:sleep>0,woke:sleep===1,frozen:frozen>0,thawed:frozen===1,confused:confused>0,clearheaded:confused===1,flinched:flinch>0,flinchEnded:flinch===1,immobilized:immobilized>0,immobilizeEnded:immobilized===1,constricted:constriction>0,constrictionEnded:constriction===1};
}
export function redResidualTick<T extends RedStatusState&{readonly hp:number}>(target:T):{target:T;damage:number;status?:"burn"|"poison"|"bad-poison"}{
 const status=target.residualStatus;
 if(!status||target.hp<=0)return {target,damage:0};
 const interval=status==="burn"?20:status==="bad-poison"?2:10;
 const countdown=target.residualCountdown??0;
 if(!Number.isInteger(countdown)||countdown<0||countdown>interval)throw Error("invalid-red-residual-countdown");
 if(countdown>1)return {target:{...target,residualCountdown:countdown-1},damage:0};
 const damage=redIsFrozen(target)?0:Math.min(target.hp,status==="burn"?5:status==="bad-poison"?6:4);
 return {target:{...target,hp:target.hp-damage,residualCountdown:interval},damage,status};
}

/** Independent frozen-class constriction tick, not part of burn-class poison. */
export function redConstrictionTick<T extends RedStatusState&{readonly hp:number}>(target:T):{target:T;damage:number}{
 if(!(target.constrictionTurns??0)||target.hp<=0||redIsFrozen(target))return {target,damage:0};
 const countdown=target.constrictionCountdown??0;
 if(!Number.isInteger(countdown)||countdown<0||countdown>2)throw Error("invalid-red-constriction-countdown");
 if(countdown>1)return {target:{...target,constrictionCountdown:countdown-1},damage:0};
 const damage=Math.min(target.hp,5);
 return {target:{...target,hp:target.hp-damage,constrictionCountdown:2},damage};
}
