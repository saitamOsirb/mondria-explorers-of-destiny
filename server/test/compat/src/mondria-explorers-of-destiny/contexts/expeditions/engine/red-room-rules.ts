/** Original room-wide attacks, pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8.
 * dungeon_config.c, code_8040094_1.c, dungeon_move_util.c, dungeon_damage.c.
 * Internal adapter only: the caller must provide a complete actor registry,
 * protected IDs and a verified original tileset (not a client map name).
 */
import {isWalkable,roomAt} from "./layout.js";
import {redTypeEffect,type RedDamageActor} from "./red-damage-rules.js";
import type {DungeonFloor,DungeonPoint,DungeonEnemy} from "./types.js";
import type {RedMoveDefinition,RedMoveCatalog} from "./red-move-catalog.js";

export type RedRoomCombatContext=Readonly<{actorId:string;protectedIds:readonly string[];originalTilesetId?:number}>;
export const RED_MAGNITUDE_DAMAGE:readonly number[]=Object.freeze([5,10,15,25,30,35,40]);
// Source has 76 rows; TryUseChosenMove clamps the index to 0..74.
export const RED_NATURE_POWER_MOVES:readonly number[]=Object.freeze([
 219,124,30,127,127,30,30,127,145,30,124,118,145,145,124,145,145,127,127,127,
 124,118,30,145,30,124,124,145,30,251,127,127,251,251,30,145,145,127,30,30,
 30,124,30,30,118,145,30,30,30,219,124,124,118,255,127,30,124,145,145,30,
 124,127,124,124,30,251,30,30,145,145,30,145,145,219,219,30
]);
export function redNaturePowerMoveId(tileset:number):number{
 if(!Number.isSafeInteger(tileset))throw RangeError("invalid-red-original-tileset");
 return RED_NATURE_POWER_MOVES[Math.max(0,Math.min(74,tileset))]!;
}
export function redMagnitudeSample(index:number){
 if(!Number.isInteger(index)||index<0||index>=RED_MAGNITUDE_DAMAGE.length)throw RangeError("invalid-red-magnitude-roll");
 return {level:index+4,baseDamage:RED_MAGNITUDE_DAMAGE[index]!};
}
/** Fixed base, not untyped damage: sub_806F2BC calls sub_806E100.
 * Preserve type chart, STAB, and truncation; no attack/defense, crit or variance.
 * Abilities and actual weather are outside the current clear-weather pilot.
 */
export function redMagnitudeDamage(baseDamage:number,actor:RedDamageActor,target:RedDamageActor,multiplierQ8:number,exposed=false){
 const type=redTypeEffect("TYPE_GROUND",target.types,exposed);
 const stab=actor.types.includes("TYPE_GROUND")?Math.floor(type.multiplierQ16*3/2):type.multiplierQ16;
 return {damage:Math.floor(baseDamage*multiplierQ8/256*stab/65536),effectiveness:type.effectiveness,critical:false as const};
}
/** Resolve the actual original move before selecting targets. Never infer a
 * tileset from a display name or use the caller's move PP. */
export function redNaturePowerSupported(selected:RedMoveDefinition):boolean{
 return selected.id===119&&selected.symbol==="MOVE_NATURE_POWER"&&selected.rangeID==="MOVE_RANGE_SPECIAL"&&selected.numberOfChainedHits===1&&selected.basePP===27;
}
export function redNaturePowerDefinition(catalog:RedMoveCatalog,selected:RedMoveDefinition,context:RedRoomCombatContext):RedMoveDefinition|undefined{
 if(!redNaturePowerSupported(selected)||context.originalTilesetId===undefined)return;
 return catalog.move(redNaturePowerMoveId(context.originalTilesetId));
}
export function redRoomDefinition(catalog:RedMoveCatalog,selected:RedMoveDefinition,context:RedRoomCombatContext):RedMoveDefinition|undefined{
 const move=selected.id===119?redNaturePowerDefinition(catalog,selected,context):selected;
 if(!move)return;
 if(move.numberOfChainedHits!==1||move.rangeID!=="MOVE_RANGE_ROOM_EXCEPT_USER"||move.targetingFlags!==0x35||move.type!=="TYPE_GROUND")return;
 if((move.id===118&&move.symbol==="MOVE_EARTHQUAKE")||(move.id===296&&move.symbol==="MOVE_MAGNITUDE"))return move;
}
/** Only unconditional room profiles are eligible for the leader. Nature Power
 * needs an authoritative tileset and all called-move dispatch paths. */
export function redLeaderRoomSupported(catalog:RedMoveCatalog,id:number):boolean{
 return (id===118||id===296)&&!!redRoomDefinition(catalog,catalog.move(id),{actorId:"validation",protectedIds:[]});
}
/** Room plus one-tile boundary, or corridor square of radius two.
 * Original actual sight uses a floor visibility setting; current pilot uses
 * its default two tiles. Do not use faction or directional obstacles here.
 */
export function redRoomTargetIds(floor:DungeonFloor,actor:DungeonPoint,targets:readonly DungeonEnemy[],context:RedRoomCombatContext):string[]{
 const room=roomAt(floor,actor);
 return targets.filter(t=>t.hp>0&&t.id!==context.actorId&&!(t.x===actor.x&&t.y===actor.y)&&
  !t.boss&&!context.protectedIds.includes(t.id)&&isWalkable(floor,t)&&
  (room!==null?t.x>=room.x-1&&t.x<=room.x+room.width&&t.y>=room.y-1&&t.y<=room.y+room.height:
   Math.max(Math.abs(t.x-actor.x),Math.abs(t.y-actor.y))<=2)).map(t=>t.id);
}
