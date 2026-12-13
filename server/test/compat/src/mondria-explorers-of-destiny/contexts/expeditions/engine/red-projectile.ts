/** Cartridge directional projectile cap: pret/pmd-red@69fd3c1,
 * dungeon_move_util.c (var_28=10, sub_80566F8).
 * Walkability represents the available Mondria terrain. A living body or
 * protected ally stops the ray even if it is not a valid target.
 */
import {isWalkable} from "./layout.js";
import {redLeaderWallTile} from "./red-terrain-persistence.js";
import type {DungeonFloor,DungeonPoint} from "./types.js";
export const RED_PROJECTILE_RANGE=10;
export const RED_DIRECTIONS=[[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]] as const;
export function redDirection(index:number){
 if(!Number.isInteger(index)||index<0||index>=RED_DIRECTIONS.length)throw RangeError("invalid-red-direction");
 const [dx,dy]=RED_DIRECTIONS[index]!;
 return {dx,dy};
}
export function traceRedProjectile<T extends DungeonPoint>(floor:DungeonFloor,origin:DungeonPoint,dx:number,dy:number,targets:readonly T[],obstacles:readonly DungeonPoint[]){
 if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)>1||Math.abs(dy)>1||(!dx&&!dy)||(!isWalkable(floor,origin)&&!(floor.redSecondaryTerrain?.wallCombat&&redLeaderWallTile(floor,origin))))throw RangeError("invalid-red-projectile");
 const cells:DungeonPoint[]=[];
 for(let distance=1;distance<=RED_PROJECTILE_RANGE;distance++){
  const point={x:origin.x+dx*distance,y:origin.y+dy*distance};
  if(!isWalkable(floor,point))break;
  cells.push(point);
  if(obstacles.some(o=>o.x===point.x&&o.y===point.y))break;
  const target=targets.find(t=>t.x===point.x&&t.y===point.y);
  if(target)return {cells,target};
 }
 return {cells,target:undefined};
}
