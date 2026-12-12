/** Restricted enemy paralysis, pret/pmd-red@69fd3c1.
 * gParalysisTurnRange={1,2}; DungeonRandRange excludes upper bound,
 * TryInflictParalysisStatus adds one, so ordinary duration starts at 2.
 * No refresh while already paralyzed. No ability/IQ/item protections here.
 * Mondria's coarse enemy-turn boundary is not the GBA fractional scheduler.
 */
import type {DungeonEnemy} from "./types.js";
export const RED_PARALYSIS_TURNS=2;
export function redSecondaryParalysis(roll:number):boolean{
 if(!Number.isInteger(roll)||roll<0||roll>=100)throw new RangeError("invalid-red-secondary-roll");
 return roll<10;
}
export function redApplyParalysis<T extends DungeonEnemy>(target:T):T{
 if(target.hp<=0||(target.paralysisTurns??0)>0)return target;
 return {...target,paralysisTurns:RED_PARALYSIS_TURNS,...(target.residualStatus?{residualStatus:null,residualCountdown:0}:{})};
}
export function redParalysisTurn<T extends {readonly paralysisTurns?:number}>(target:T):{enemy:T;blocksAttack:boolean;blocksMovement:boolean;ended:boolean}{
 const turns=target.paralysisTurns??0;
 if(!Number.isInteger(turns)||turns<0||turns>RED_PARALYSIS_TURNS)throw new RangeError("invalid-red-paralysis-turns");
 if(!turns)return {enemy:target,blocksAttack:false,blocksMovement:false,ended:false};
 // Coarse pilot adaptation: skip movement on the first slowed turn; allow
 // one movement opportunity on the second. Attacks are always blocked.
 const next={...target,paralysisTurns:turns-1};
 return {enemy:next,blocksAttack:true,blocksMovement:turns===2,ended:turns===1};
}
