/** Original chained move policy, pinned to pret/pmd-red@69fd3c1:
 * dungeon_move_util.c sub_8057070, move_orb_actions_1.c sub_805768C,
 * move_orb_actions_3.c TripleKickMoveAction, move_orb_actions_2.c TwineedleMoveAction.
 * No implicit support for multi-hit moves with unported side effects.
 */
import type {RedMoveDefinition} from "./red-move-catalog.js";
export type RedChainKind="random"|"double"|"triple-kick"|"rolling"|"twineedle";
export function redChainKind(move:RedMoveDefinition):RedChainKind|undefined{
 const {symbol,effectKey,rangeID,numberOfChainedHits:hits}=move;
 const front=rangeID==="MOVE_RANGE_FRONT_FOE",corner=rangeID==="MOVE_RANGE_CUTS_CORNERS_FOE",line=rangeID==="MOVE_RANGE_STRAIGHT_LINE";
 switch(symbol){
  case "MOVE_DOUBLESLAP":case "MOVE_ARM_THRUST":case "MOVE_FURY_ATTACK":case "MOVE_FURY_SWIPES":case "MOVE_COMET_PUNCH":
   return hits===0&&front&&effectKey==="MoveDescriptionMultiHit"?"random":undefined;
  case "MOVE_BARRAGE":case "MOVE_ICICLE_SPEAR":case "MOVE_BONE_RUSH":case "MOVE_ROCK_BLAST":
   return hits===0&&corner&&effectKey==="MoveDescriptionMultiHit"?"random":undefined;
  case "MOVE_BULLET_SEED":case "MOVE_SPIKE_CANNON":case "MOVE_PIN_MISSILE":
   return hits===0&&line&&effectKey==="MoveDescriptionMultiHitDistance"?"random":undefined;
  case "MOVE_DOUBLE_KICK":case "MOVE_FURY_CUTTER":
   return hits===2&&front&&effectKey==="MoveDescriptionHitTwice"?"double":undefined;
  case "MOVE_BONEMERANG":
   return hits===2&&line&&effectKey==="MoveDescriptionBonemerang"?"double":undefined;
  case "MOVE_TRIPLE_KICK":
   return hits===3&&front&&effectKey==="MoveDescriptionTripleKick"?"triple-kick":undefined;
  case "MOVE_TWINEEDLE":
   return hits===2&&line&&effectKey==="MoveDescriptionTwineedle"?"twineedle":undefined;
  case "MOVE_ICE_BALL":case "MOVE_ROLLOUT":
   return hits===5&&(symbol==="MOVE_ICE_BALL"?corner:front)&&effectKey==="MoveDescriptionMultiHitUntilMiss"?"rolling":undefined;
  default:return undefined;
 }
}
export function redChainCount(kind:RedChainKind,roll:()=>number):number{
 if(kind==="random"){
  const n=roll();if(!Number.isInteger(n)||n<0||n>=4)throw new RangeError("invalid-red-chain-count");
  return 2+n;
 }
 return kind==="rolling"?5:kind==="triple-kick"?3:2;
}
/** Triple Kick multiplies damage by 1,2,3; rolling moves by 1,1.5,2,2.5,3. */
export function redChainModifierQ8(kind:RedChainKind,index:number):number{
 const max=kind==="random"||kind==="rolling"?5:kind==="triple-kick"?3:2;
 if(!Number.isInteger(index)||index<0||index>=max)throw new RangeError("invalid-red-chain-index");
 return kind==="triple-kick"?256*(index+1):kind==="rolling"?256+128*index:256;
}
