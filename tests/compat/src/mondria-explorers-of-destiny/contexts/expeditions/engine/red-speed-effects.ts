/** Speed effects from pret/pmd-red@69fd3c1, original dispatch and move data. */
import type {RedMoveDefinition} from "./red-move-catalog.js";
import type {DungeonPoint,RedStatusState} from "./types.js";
import {redApplySpeed,redInitialSpeed,redSpeedStage} from "./red-speed-clock.js";
import {roomAt} from "./layout.js";
import {canSeeDungeonPosition} from "./vision.js";
type Policy={readonly mode:"self"|"team"|"target"|"damage";readonly chance?:number};
const front="MOVE_RANGE_FRONT_FOE",line="MOVE_RANGE_STRAIGHT_LINE";
const policies:Readonly<Record<string,readonly [string,string,Policy]>>={
 MOVE_AGILITY:["MoveDescriptionAgility","MOVE_RANGE_ROOM_ALLIES",{mode:"team"}],
 MOVE_DRAGON_DANCE:["MoveDescriptionDragonDance","MOVE_RANGE_USER",{mode:"self"}],
 MOVE_SCARY_FACE:["MoveDescriptionLowerSpeed",front,{mode:"target"}],
 MOVE_COTTON_SPORE:["MoveDescriptionLowerSpeed",front,{mode:"target"}],
 MOVE_STRING_SHOT:["MoveDescriptionStringShot",line,{mode:"target"}],
 MOVE_BUBBLE:["MoveDescriptionLowerSpeedChanceDistance",line,{mode:"damage",chance:10}],
 MOVE_BUBBLEBEAM:["MoveDescriptionLowerSpeedChanceDistance",line,{mode:"damage",chance:10}],
 MOVE_CONSTRICT:["MoveDescriptionConstrict",front,{mode:"damage",chance:10}],
 MOVE_ICY_WIND:["MoveDescriptionIcyWind",line,{mode:"damage",chance:100}],
 MOVE_ROCK_TOMB:["MoveDescriptionDamageLowerSpeed",front,{mode:"damage",chance:100}],
 MOVE_MUD_SHOT:["MoveDescriptionDamageLowerSpeed","MOVE_RANGE_CUTS_CORNERS_FOE",{mode:"damage",chance:100}]
};
export function redSpeedPolicy(move:RedMoveDefinition):Policy|undefined{
 const p=move.symbol?policies[move.symbol]:undefined;
 return p&&move.numberOfChainedHits===1&&move.effectKey===p[0]&&move.rangeID===p[1]?p[2]:undefined;
}
export type RedSpeedAlly=DungeonPoint&RedStatusState&{readonly id:string;readonly hp:number};
export function redSpeedAllies(floor:Parameters<typeof roomAt>[0],actor:DungeonPoint,allies:readonly RedSpeedAlly[]){
 const room=roomAt(floor,actor);
 return allies.filter(a=>a.hp>0&&(a.x!==actor.x||a.y!==actor.y)&&
 (room!==null?roomAt(floor,a)?.id===room.id:canSeeDungeonPosition(floor,actor,a)));
}
export function redSpeedChange(state:RedStatusState,direction:"up"|"down",roll:()=>number){
 const original=state.redSpeed??redInitialSpeed(),paralyzed=(state.paralysisTurns??0)>0;
 const updated=redApplySpeed(original,direction,roll,1,paralyzed);
 return {changed:updated!==original,speed:updated,previous:redSpeedStage(original,1,paralyzed),next:redSpeedStage(updated,1,paralyzed)};
}
export function redCanChangeSpeed(state:RedStatusState,direction:"up"|"down"){
 return redSpeedChange(state,direction,()=>0).changed;
}
