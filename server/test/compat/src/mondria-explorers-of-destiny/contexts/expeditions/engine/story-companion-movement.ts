/** First movement slice of independent Rescue Team AI.
 * Reference: pret/pmd-red@69fd3c1, dungeon_ai_movement.c
 * (ChooseTargetPosition, TargetLeader, DecideMovement).
 * Mondria BFS, not cartridge-identical AI. No combat, IQ or item actions yet.
 */
import {canWalk,isWalkable} from "./layout.js";
import {redWallActorTile} from "./red-terrain-persistence.js";
import {dungeonRescueTarget} from "./rescue-objectives.js";
import {dungeonRescueAssistant} from "./narrative-encounter.js";
import type {DungeonFloor,DungeonPoint,DungeonRun} from "./types.js";
const directions=[{x:0,y:1},{x:-1,y:0},{x:1,y:0},{x:0,y:-1},{x:-1,y:1},{x:1,y:1},{x:-1,y:-1},{x:1,y:-1}] as const;
export const sameCompanionTile=(a:DungeonPoint,b:DungeonPoint)=>a.x===b.x&&a.y===b.y;
const key=(p:DungeonPoint)=>p.x+":"+p.y;
const adjacent=(floor:DungeonFloor,a:DungeonPoint,b:DungeonPoint)=>canWalk(floor,a,b.x-a.x,b.y-a.y);
export function companionObstacles(run:DungeonRun,others:readonly DungeonPoint[]=[]):DungeonPoint[]{
 const target=dungeonRescueTarget(run),assistant=dungeonRescueAssistant(run);
 return [...run.enemies.filter(e=>e.hp>0),...others,...(target?[target]:[]),...(assistant?[assistant]:[])];
}
export function placeStoryCompanion(run:DungeonRun,others:readonly DungeonPoint[]=[]):DungeonPoint|null{
 const blocked=new Set(companionObstacles(run,others).map(key));
 blocked.add(key(run.floor.stairs));
 for(const d of directions){
  const p={x:run.hero.x+d.x,y:run.hero.y+d.y};
  if(adjacent(run.floor,run.hero,p)&&run.floor.rows[p.y]?.[p.x]==="."&&!blocked.has(key(p)))return p;
 }
 return null;
}
/** One legal step, or wait. Never enters a wall, occupied tile or leader tile. */
export function followStoryLeader(floor:DungeonFloor,from:DungeonPoint,leader:DungeonPoint,obstacles:readonly DungeonPoint[],stepAllowed:typeof canWalk=canWalk):DungeonPoint{
 const near=(a:DungeonPoint,b:DungeonPoint)=>adjacent(floor,a,b)||((redWallActorTile(floor,a)||redWallActorTile(floor,b))&&Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))===1);
 if(near(from,leader))return from;
 if((!isWalkable(floor,from)&&!redWallActorTile(floor,from))||(!isWalkable(floor,leader)&&!redWallActorTile(floor,leader)))return from;
 const blocked=new Set(obstacles.map(key));blocked.add(key(leader));
 const seen=new Set([key(from)]);
 const queue:{at:DungeonPoint;first:DungeonPoint|null}[]=[{at:from,first:null}];
 for(let i=0;i<queue.length&&i<floor.width*floor.height;i++){
  const {at,first}=queue[i]!;
  if(first&&near(at,leader))return first;
  for(const d of directions){
   if(!stepAllowed(floor,at,d.x,d.y))continue;
   const next={x:at.x+d.x,y:at.y+d.y},id=key(next);
   if(blocked.has(id)||seen.has(id))continue;
   seen.add(id);queue.push({at:next,first:first??next});
  }
 }
 return from;
}
/** Existing pilot saves gain position only. No change to EXP, stats or revision. */
export function ensureStoryCompanionPosition(run:DungeonRun):DungeonRun{
 if(!run.redProgression||!run.companionProgress||run.status!=="active"||run.storyCompanionPosition!==undefined)return run;
 return {...run,storyCompanionPosition:placeStoryCompanion(run)};
}
