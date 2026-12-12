/** Original base locomotion (without IQ/items/status/ability overrides).
 * pret/pmd-red@69fd3c1: GetCrossableTerrain, sub_807034C,
 * dungeon_map_access.c sub_8049BB0; include/constants/walkable_tile.h.
 * Raw terrain classes: wall=0, normal=1, secondary=2, crevice=3.
 */
export type RedMovementType=0|1|2|3|4|5;
export type RedCrossableTerrain=0|1|2|3;
export type RedMovementProfile=Readonly<{movementType:RedMovementType;canMove:boolean}>;
export type RedTerrainClass=0|1|2|3;
export type RedMovementTile=Readonly<{terrain:RedTerrainClass;impassable?:boolean;occupied?:boolean}>;
export const isRedMovementType=(n:unknown):n is RedMovementType=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=5;
export function redCrossableTerrain(movementType:RedMovementType,isLavaTileset:boolean):RedCrossableTerrain{
 if(!isRedMovementType(movementType)||typeof isLavaTileset!=="boolean")throw RangeError("invalid-red-movement-type");
 if(movementType===4)return isLavaTileset?1:0;
 if(movementType===5)return isLavaTileset?0:1;
 return movementType;
}
export function redAutonomousMovementAllowed(profile:RedMovementProfile,role:"leader"|"companion"|"enemy"):boolean{
 if(!isRedMovementType(profile.movementType)||typeof profile.canMove!=="boolean"||!["leader","companion","enemy"].includes(role))return false;
 return role==="leader"||profile.canMove;
}
const valid=(tile:RedMovementTile|undefined):tile is RedMovementTile=>!!tile&&Number.isInteger(tile.terrain)&&tile.terrain>=0&&tile.terrain<=3;
export function redCanOccupyTerrain(crossable:RedCrossableTerrain,tile:RedMovementTile|undefined):boolean{
 if(!Number.isInteger(crossable)||crossable<0||crossable>3||!valid(tile)||tile.impassable||tile.occupied)return false;
 switch(crossable){
  case 0:return tile.terrain===1;
  case 1:return tile.terrain===1||tile.terrain===2;
  case 2:return tile.terrain!==0;
  case 3:return true;
 }
}
/** Geometry-only neighbor policy. For diagonal moves, the source checks
 * non-wall flanks, NOT whether the species can occupy those flank tiles.
 * Out-of-bounds/impassable destinations must be rejected by the caller's
 * tile accessor; undefined flanks are always blocked. Wall mobility may
 * cut wall corners, but cannot enter impassable or occupied destinations.
 * This is not yet wired to Mondria's legacy floor rows or AI.
 */
export function redCanStepTerrain(input:Readonly<{
 crossable:RedCrossableTerrain;from:Readonly<{x:number;y:number}>;dx:number;dy:number;
 tileAt:(x:number,y:number)=>RedMovementTile|undefined;
}>):boolean{
 const {crossable,from,dx,dy,tileAt}=input;
 if(!Number.isSafeInteger(from.x)||!Number.isSafeInteger(from.y)||!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)>1||Math.abs(dy)>1||(!dx&&!dy))return false;
 const origin=tileAt(from.x,from.y);
 if(!valid(origin)||origin.impassable||!redCanOccupyTerrain(crossable,tileAt(from.x+dx,from.y+dy)))return false;
 if(!dx||!dy||crossable===3)return true;
 const a=tileAt(from.x+dx,from.y),b=tileAt(from.x,from.y+dy);
 return valid(a)&&valid(b)&&a.terrain!==0&&b.terrain!==0;
}
