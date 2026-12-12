/** Presentation-only story character placement using the current server terrain.
 * These positions never become a world NPC, a collision or a network command.
 */
export interface RescueStoryPoint {readonly x:number;readonly y:number}
export interface RescueStoryBlocking {
  readonly arrival:RescueStoryPoint;
  readonly speaking:RescueStoryPoint;
}
const OFFSETS:readonly RescueStoryPoint[]=[
  {x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1},
  {x:1,y:1},{x:-1,y:1},{x:1,y:-1},{x:-1,y:-1},
];

/** Do not spawn over an occupied tile, a wall, or the player. Prefer a
 * one-step entrance into the speaking position when source geometry permits.
 */
export function rescueStoryBlocking(
  terrain:readonly string[],player:RescueStoryPoint,
  occupied:readonly RescueStoryPoint[],
):RescueStoryBlocking|null{
  if(!Number.isSafeInteger(player.x)||!Number.isSafeInteger(player.y))return null;
  const blocked=new Set(occupied.map(point=>point.x+","+point.y));
  blocked.add(player.x+","+player.y);
  const open=(p:RescueStoryPoint):boolean=>
    terrain[p.y]?.[p.x]==="."&&!blocked.has(p.x+","+p.y);
  for(const offset of OFFSETS){
    const speaking={x:player.x+offset.x,y:player.y+offset.y};
    if(!open(speaking))continue;
    for(const arrivalOffset of OFFSETS.slice(0,4)){
      const arrival={x:speaking.x+arrivalOffset.x,y:speaking.y+arrivalOffset.y};
      if(open(arrival))return {arrival,speaking};
    }
    return {arrival:speaking,speaking};
  }
  return null;
}
