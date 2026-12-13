/** Confusion direction policy. The original chooses a random facing; the
 * player scans legal movement directions from that starting index.
 * Mondria protects allied/narrative bodies until friendly-fire is modeled.
 */
import {canWalk} from "./layout.js";
import {redDirection} from "./red-projectile.js";
import type {DungeonFloor,DungeonPoint} from "./types.js";
export function redConfusedStep(floor:DungeonFloor,from:DungeonPoint,start:number,blocked:readonly DungeonPoint[],stepAllowed:typeof canWalk=canWalk){
 redDirection(start); // validate even if there is no legal destination
 for(let i=0;i<8;i++){
  const {dx,dy}=redDirection((start+i)%8);
  const point={x:from.x+dx,y:from.y+dy};
  if(stepAllowed(floor,from,dx,dy)&&!blocked.some(o=>o.x===point.x&&o.y===point.y))return point;
 }
 return from;
}
export function redConfusionSkipsAttack(roll:number){
 if(!Number.isInteger(roll)||roll<0||roll>=100)throw RangeError("invalid-red-confusion-ai-roll");
 return roll<70;
}
