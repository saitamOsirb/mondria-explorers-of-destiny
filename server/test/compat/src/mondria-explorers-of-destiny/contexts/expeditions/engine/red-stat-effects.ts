/** Original stage-based move policies, pret/pmd-red@69fd3c1:
 * dungeon_move.c dispatch, move_orb_actions_1..3.c, dungeon_config.c.
 * Direct Q8 multipliers (Charm/Screech), speed and ability/item reactions are separate.
 */
import type {RedMoveDefinition} from "./red-move-catalog.js";
import type {RedStatStage,RedStatStages} from "./types.js";
export type RedStageDelta=readonly [RedStatStage,number];
type Policy={readonly mode:"self"|"target"|"secondary";readonly deltas:readonly RedStageDelta[];readonly chance?:number};
type Entry=readonly [string,string,Policy];
const self=(...deltas:RedStageDelta[]):Policy=>({mode:"self",deltas});
const target=(...deltas:RedStageDelta[]):Policy=>({mode:"target",deltas});
const secondary=(chance:number,...deltas:RedStageDelta[]):Policy=>({mode:"secondary",chance,deltas});
const user="MOVE_RANGE_USER",front="MOVE_RANGE_FRONT_FOE",corner="MOVE_RANGE_CUTS_CORNERS_FOE",line="MOVE_RANGE_STRAIGHT_LINE";
const policies:Readonly<Record<string,Entry>>={
 MOVE_SHARPEN:["MoveDescriptionBoostAttack",user,self(["attack",1])],
 MOVE_HOWL:["MoveDescriptionBoostAttack",user,self(["attack",1])],
 MOVE_MEDITATE:["MoveDescriptionBoostAttack",user,self(["attack",1])],
 MOVE_SWORDS_DANCE:["MoveDescriptionSwordsDance",user,self(["attack",2])],
 MOVE_HARDEN:["MoveDescriptionBoostDefense",user,self(["defense",1])],
 MOVE_WITHDRAW:["MoveDescriptionBoostDefense",user,self(["defense",1])],
 MOVE_DEFENSE_CURL:["MoveDescriptionBoostDefense",user,self(["defense",1])],
 MOVE_IRON_DEFENSE:["MoveDescriptionBoostDefenseTwo",user,self(["defense",2])],
 MOVE_ACID_ARMOR:["MoveDescriptionBoostDefenseTwo",user,self(["defense",2])],
 MOVE_BARRIER:["MoveDescriptionBoostDefenseTwo",user,self(["defense",2])],
 MOVE_DOUBLE_TEAM:["MoveDescriptionBoostEvasion",user,self(["evasion",1])],
 MOVE_MINIMIZE:["MoveDescriptionBoostEvasion",user,self(["evasion",1])],
 MOVE_GROWTH:["MoveDescriptionGrowth",user,self(["specialAttack",1])],
 MOVE_TAIL_GLOW:["MoveDescriptionTailGlow",user,self(["specialAttack",2])],
 MOVE_AMNESIA:["MoveDescriptionAmnesia",user,self(["specialDefense",2])],
 MOVE_COSMIC_POWER:["MoveDescriptionCosmicPower",user,self(["defense",1],["specialDefense",1])],
 MOVE_BULK_UP:["MoveDescriptionBulkUp",user,self(["attack",1],["defense",1])],
 MOVE_CALM_MIND:["MoveDescriptionCalmMind",user,self(["specialAttack",1],["specialDefense",1])],
 MOVE_FAKE_TEARS:["MoveDescriptionFakeTears",front,target(["specialDefense",-2])],
 MOVE_METAL_SOUND:["MoveDescriptionMetalSound",corner,target(["specialDefense",-3])],
 MOVE_SAND_ATTACK:["MoveDescriptionLowerAccuracy",corner,target(["accuracy",-1])],
 MOVE_KINESIS:["MoveDescriptionLowerAccuracy",front,target(["accuracy",-1])],
 MOVE_FLASH:["MoveDescriptionLowerAccuracy",front,target(["accuracy",-1])],
 MOVE_IRON_TAIL:["MoveDescriptionLowerDefenseChance",front,secondary(30,["defense",-1])],
 MOVE_CRUSH_CLAW:["MoveDescriptionLowerDefenseChance",front,secondary(50,["defense",-1])],
 MOVE_CRUNCH:["MoveDescriptionLowerSpecialDefenseChance",front,secondary(20,["specialDefense",-1])],
 MOVE_PSYCHIC:["MoveDescriptionLowerSpecialDefenseChance",front,secondary(10,["specialDefense",-1])],
 MOVE_LUSTER_PURGE:["MoveDescriptionLowerSpecialDefenseChance",front,secondary(50,["specialDefense",-1])],
 MOVE_SHADOW_BALL:["MoveDescriptionShadowBall",line,secondary(20,["specialDefense",-1])]
};
export function redStagePolicy(move:RedMoveDefinition):Policy|undefined{
 if(!move.symbol)return undefined;
 const entry=policies[move.symbol];
 return entry&&move.numberOfChainedHits===1&&move.effectKey===entry[0]&&move.rangeID===entry[1]?entry[2]:undefined;
}
export function redStageChange(state:RedStatStages,stat:RedStatStage,delta:number){
 const key=(stat+"Stage") as keyof RedStatStages,previous=state[key]??10;
 if(!Number.isInteger(previous)||previous<0||previous>20||!Number.isInteger(delta)||delta===0||Math.abs(delta)>20)throw new RangeError("invalid-red-stage-change");
 const next=Math.max(0,Math.min(20,previous+delta));
 return {stat,previous,next,patch:{[key]:next} as RedStatStages};
}
export function redStageFields(state:RedStatStages):RedStatStages{
 const result:Partial<Record<keyof RedStatStages,number>>={};
 for(const key of ["attackStage","specialAttackStage","defenseStage","specialDefenseStage","accuracyStage","evasionStage"] as const){
  if(state[key]!==undefined)result[key]=state[key]!;
 }
 return result;
}
export function redDefensiveStages(state:RedStatStages){
 const {attackStage,specialAttackStage,...rest}=redStageFields(state);
 return rest;
}
