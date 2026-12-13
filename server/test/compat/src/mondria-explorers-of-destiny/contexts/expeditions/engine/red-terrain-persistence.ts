/** Versioned persisted secondary terrain for the internal pilot.
 * Rows stay legacy-compatible until the client/locomotion rollout.
 * The overlay is server-owned and never projected as hidden map data.
 */
import {planRedSecondaryTerrain,redOriginalSecondaryEnvironment} from "./red-secondary-terrain.js";
import {redAutonomousMovementAllowed,redCanStepTerrain,redCrossableTerrain,type RedMovementProfile,type RedMovementTile} from "./red-movement-rules.js";
import {canWalk,isWalkable} from "./layout.js";
import type {DungeonFloor,DungeonPoint,DungeonRun} from "./types.js";
export function attachRedTerrain(floor:DungeonFloor,seed:number,waterTraversal=false,lavaTraversal=false,leaderWallTraversal=false,wallCombat=false,wallActors=false):DungeonFloor{
 if(floor.redSecondaryTerrain!==undefined)throw Error("red-terrain-already-attached");
 if(lavaTraversal&&!waterTraversal)throw Error("red-lava-requires-water");
 if(leaderWallTraversal&&!lavaTraversal)throw Error("red-wall-requires-liquid");
 if(wallCombat&&!leaderWallTraversal)throw Error("red-wall-combat-requires-leader");
 if(wallActors&&!wallCombat)throw Error("red-wall-actors-require-combat");
 return {...floor,redSecondaryTerrain:{version:1,...(waterTraversal?{waterTraversal:true as const}:{}),...(lavaTraversal?{lavaTraversal:true as const}:{}),...(leaderWallTraversal?{leaderWallTraversal:true as const}:{}),...(wallCombat?{wallCombat:true as const}:{}),...(wallActors?{wallActors:true as const}:{}),cells:planRedSecondaryTerrain(floor,seed)}};
}
/** Reject tampered or mismatched overlays rather than silently regenerating.
 * V1 layout is frozen for saved runs; future generators need a version gate.
 */
export function requireRedTerrain(run:DungeonRun):void{
 const overlay=run.floor.redSecondaryTerrain;
 if(run.redMovePilot?.terrainMovementDigest===undefined){
  if(overlay!==undefined||run.redMovePilot?.waterTraversalEnabled!==undefined||run.redMovePilot?.lavaTraversalEnabled!==undefined||run.redMovePilot?.leaderWallTraversalEnabled!==undefined||run.redMovePilot?.wallCombatEnabled!==undefined||run.redMovePilot?.wallActorsEnabled!==undefined)throw Error("red-terrain-without-pilot");
  return;
 }
 if(run.floor.dungeonId!==run.dungeonId||run.floor.number!==run.floorNumber||
    !overlay||overlay.version!==1||overlay.waterTraversal!==run.redMovePilot.waterTraversalEnabled||
    (overlay.waterTraversal!==undefined&&overlay.waterTraversal!==true)||overlay.lavaTraversal!==run.redMovePilot.lavaTraversalEnabled||
    (overlay.lavaTraversal!==undefined&&(overlay.lavaTraversal!==true||!overlay.waterTraversal||!run.redMovePilot.enemyMovesEnabled))||overlay.leaderWallTraversal!==run.redMovePilot.leaderWallTraversalEnabled||
    (overlay.leaderWallTraversal!==undefined&&(overlay.leaderWallTraversal!==true||!overlay.lavaTraversal))||overlay.wallCombat!==run.redMovePilot.wallCombatEnabled||
    (overlay.wallCombat!==undefined&&(overlay.wallCombat!==true||!overlay.leaderWallTraversal))||overlay.wallActors!==run.redMovePilot.wallActorsEnabled||
    (overlay.wallActors!==undefined&&(overlay.wallActors!==true||!overlay.wallCombat))||!Array.isArray(overlay.cells))throw Error("invalid-red-terrain-snapshot");
 const expected=planRedSecondaryTerrain(run.floor,run.seed);
 if(overlay.cells.length!==expected.length||!expected.every((cell,i)=>{
  const actual=overlay.cells[i];
  return actual&&actual.x===cell.x&&actual.y===cell.y&&actual.kind===cell.kind;
 }))throw Error("invalid-red-terrain-snapshot");
}
/** Call only with a validated server floor. Unknown symbols fail closed.
 * The existing rows continue to drive legacy collision and rendering.
 */
export function redTerrainTileAt(floor:DungeonFloor,x:number,y:number,occupied:readonly DungeonPoint[]=[]):RedMovementTile|undefined{
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=floor.width||y>=floor.height)return;
 const cell=floor.rows[y]?.[x];
 const impassable=x===0||y===0||x===floor.width-1||y===floor.height-1;
 const liquid=floor.redSecondaryTerrain?.cells.some(c=>c.x===x&&c.y===y);
 const terrain=cell==="."||cell===">"?1:cell==="#"?liquid&&!impassable?2:0:undefined;
 if(terrain===undefined)return;
 return {terrain,impassable,occupied:occupied.some(p=>p.x===x&&p.y===y)};
}
/** Shared adapter for the next locomotion rollout. This does not dispatch
 * turns or override legacy canWalk, pathfinding, or projectile tracing.
 */
export function redCanActorStepOnFloor(floor:DungeonFloor,profile:RedMovementProfile,role:"leader"|"companion"|"enemy",from:DungeonPoint,dx:number,dy:number,occupied:readonly DungeonPoint[]=[]):boolean{
 if(!floor.redSecondaryTerrain||!redAutonomousMovementAllowed(profile,role))return false;
 const env=redOriginalSecondaryEnvironment(floor.dungeonId,floor.number);
 if(!env||env.fixedRoomNumber!==0)return false;
 return redCanStepTerrain({crossable:redCrossableTerrain(profile.movementType,env.liquid==="lava"),from,dx,dy,
  tileAt:(x,y)=>redTerrainTileAt(floor,x,y,occupied)});
}

/** Active liquid locomotion slice: water and separately gated lava, never walls.
 * Geometry remains independent of the actor's species (attacks/rays/sight).
 * Fixed and synthetic floors retain ordinary geometry, but autonomous
 * movement still respects the source canMove flag.
 */
export function redWaterMovementPolicy(profile:RedMovementProfile|undefined,role:"leader"|"companion"|"enemy"):typeof canWalk{
 return (floor,from,dx,dy)=>{
  if(!floor.redSecondaryTerrain?.waterTraversal)return canWalk(floor,from,dx,dy);
  if(!profile||!redAutonomousMovementAllowed(profile,role))return false;
  if((role==="leader"||floor.redSecondaryTerrain.wallActors)&&redLeaderWallStepAllowed(floor,profile,from,dx,dy))return true;
  if(!canWalk(floor,from,dx,dy))return false;
  const to={x:from.x+dx,y:from.y+dy};
  if(!isWalkable(floor,to))return false;
  const tile=redTerrainTileAt(floor,to.x,to.y);
  if(tile?.terrain===2)return redCanActorStepOnFloor(floor,profile,role,from,dx,dy);
  return tile?.terrain===1&&!tile.impassable;
 };
}

/** Restricted leader pilot. True walls remain opaque to combat/projectiles.
 * No autonomous wall movement until combat and actor visibility support it.
 */
export function redLeaderWallTile(floor:DungeonFloor,point:DungeonPoint):boolean{
 const tile=redTerrainTileAt(floor,point.x,point.y);
 return !!floor.redSecondaryTerrain?.leaderWallTraversal&&tile?.terrain===0&&!tile.impassable;
}
export function redLeaderWallStepAllowed(floor:DungeonFloor,profile:RedMovementProfile|undefined,from:DungeonPoint,dx:number,dy:number):boolean{
 return !!floor.redSecondaryTerrain?.leaderWallTraversal&&profile?.movementType===3&&
  redCanActorStepOnFloor(floor,profile,"leader",from,dx,dy);
}
export const RED_LEADER_WALL_BELLY_COST=5;

/** Original wall-class attack capability is separate from movement.
 * Source: CanAttackInDirection/sub_80705F0, dungeon_logic.c.
 * The gate currently authorizes only the leader's directional combat.
 */
export function redWallCombatAllowed(floor:DungeonFloor,profile:RedMovementProfile|undefined):boolean{
 if(!floor.redSecondaryTerrain?.wallCombat||profile?.movementType!==3)return false;
 const env=redOriginalSecondaryEnvironment(floor.dungeonId,floor.number);
 return !!env&&env.fixedRoomNumber===0;
}
export function redAttackStep(floor:DungeonFloor,from:DungeonPoint,dx:number,dy:number,wallAttacker=false,cutsCorners=false):boolean{
 if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)>1||Math.abs(dy)>1||(!dx&&!dy))return false;
 const to={x:from.x+dx,y:from.y+dy};
 if(wallAttacker&&floor.redSecondaryTerrain?.wallCombat){
  const a=redTerrainTileAt(floor,from.x,from.y),b=redTerrainTileAt(floor,to.x,to.y);
  return !!a&&!a.impassable&&!!b&&!b.impassable;
 }
 return cutsCorners?isWalkable(floor,to):canWalk(floor,from,dx,dy);
}

/** Only true, traversable interior walls, never liquid overlays or fixed rooms. */
export function redWallActorTile(floor:DungeonFloor,point:DungeonPoint):boolean{
 const env=redOriginalSecondaryEnvironment(floor.dungeonId,floor.number);
 return floor.redSecondaryTerrain?.wallActors===true&&!!env&&env.fixedRoomNumber===0&&redLeaderWallTile(floor,point);
}
