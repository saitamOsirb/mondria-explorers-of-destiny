/** Original direct stat multipliers: pret/pmd-red@69fd3c1
 * move_orb_effects_1.c ApplyOffensive/DefensiveStatMultiplier; math.c u24_8_mul.
 * Stage levels and direct multipliers are distinct, both persistent per floor.
 */
import type {RedMoveDefinition} from "./red-move-catalog.js";
import type {RedStatMultipliers,RedMultiplierStat} from "./types.js";
export const RED_MULTIPLIER_MIN_Q8=2,RED_MULTIPLIER_MAX_Q8=25597,RED_MULTIPLIER_NEUTRAL_Q8=256;
export function redValidateMultiplier(value:number){
 if(!Number.isInteger(value)||value<RED_MULTIPLIER_MIN_Q8||value>RED_MULTIPLIER_MAX_Q8)throw new RangeError("invalid-red-stat-multiplier");
 return value;
}
export function redMultiplyQ8(a:number,b:number){return Math.floor((a*b+128)/256);}
type Policy={readonly stat:RedMultiplierStat;readonly factorQ8:number;readonly chance?:number};
export function redMultiplierPolicy(move:RedMoveDefinition):Policy|undefined{
 if(move.numberOfChainedHits!==1)return;
 if(move.symbol==="MOVE_CHARM"&&move.effectKey==="MoveDescriptionCharm"&&move.rangeID==="MOVE_RANGE_FRONT_FOE")return {stat:"attack",factorQ8:128};
 if(move.symbol==="MOVE_SCREECH"&&move.effectKey==="MoveDescriptionScreech"&&move.rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE")return {stat:"defense",factorQ8:64};
 if(move.symbol==="MOVE_AURORA_BEAM"&&move.effectKey==="MoveDescriptionAuroraBeam"&&move.rangeID==="MOVE_RANGE_STRAIGHT_LINE")return {stat:"attack",factorQ8:128,chance:60};
}
export function redMultiplierChange(state:RedStatMultipliers,stat:RedMultiplierStat,factorQ8:number){
 const key=(stat+"MultiplierQ8") as keyof RedStatMultipliers,previous=redValidateMultiplier(state[key]??256);
 const next=Math.max(RED_MULTIPLIER_MIN_Q8,Math.min(RED_MULTIPLIER_MAX_Q8,redMultiplyQ8(previous,redValidateMultiplier(factorQ8))));
 return {stat,previous,next,patch:{[key]:next} as RedStatMultipliers};
}
export function redMultiplierFields(state:RedStatMultipliers):RedStatMultipliers{
 const result:Partial<Record<keyof RedStatMultipliers,number>>={};
 for(const key of ["attackMultiplierQ8","defenseMultiplierQ8","specialAttackMultiplierQ8","specialDefenseMultiplierQ8"] as const){
  if(state[key]!==undefined)result[key]=state[key]!;
 }
 return result;
}
