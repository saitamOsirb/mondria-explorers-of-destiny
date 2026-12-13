import { isWalkable, roomAt } from "./layout.js";
import {redWallActorTile} from "./red-terrain-persistence.js";
import type { DungeonFloor, DungeonPoint } from "./types.js";

/**
 * Red Rescue Team-inspired sight policy, based on pret/pmd-red's
 * IsPositionInSight / IsPositionWithinTwoTiles (dungeon_range.c).
 * The room is visible in full; outside it the two-tile range requires a
 * walkable intermediate step from BOTH ends. Blindness is not modeled yet.
 */
export function canSeeDungeonPosition(
  floor: DungeonFloor, observer: DungeonPoint, target: DungeonPoint,
): boolean {
  // Wall-actor visibility is symmetric and local; it does not reveal a
  // remote actor just because its wall boundary is drawn.
  if(redWallActorTile(floor,observer)||redWallActorTile(floor,target)){
    return (isWalkable(floor,observer)||redWallActorTile(floor,observer))&&
      (isWalkable(floor,target)||redWallActorTile(floor,target))&&
      Math.max(Math.abs(observer.x-target.x),Math.abs(observer.y-target.y))<=1;
  }
  // Only the leader may occupy a wall in the earlier slice. Self visibility and
  // adjacent open terrain permit exit without granting vision through walls.
  if (!isWalkable(floor, observer)) {
    if (!floor.redSecondaryTerrain?.leaderWallTraversal || observer.x<=0 || observer.y<=0 || observer.x>=floor.width-1 || observer.y>=floor.height-1 || floor.rows[observer.y]?.[observer.x]!=="#" || floor.redSecondaryTerrain.cells.some(c=>c.x===observer.x&&c.y===observer.y))return false;
    const distance=Math.max(Math.abs(observer.x-target.x),Math.abs(observer.y-target.y));
    return distance===0||(distance===1&&isWalkable(floor,target));
  }
  if (!isWalkable(floor, target)) return false;
  const room = roomAt(floor, observer);
  if (room !== null && roomAt(floor, target)?.id === room.id) return true;
  const dx = target.x - observer.x;
  const dy = target.y - observer.y;
  const distance = Math.max(Math.abs(dx), Math.abs(dy));
  if (distance > 2) return false;
  if (distance <= 1) return true;
  // GBA's two-sided corridor test is more restrictive than a single
  // rounded line sample (especially for 2×1 and 1×2 offsets).
  const first = { x: observer.x + Math.sign(dx), y: observer.y + Math.sign(dy) };
  const last = { x: target.x - Math.sign(dx), y: target.y - Math.sign(dy) };
  return isWalkable(floor, first) && isWalkable(floor, last);
}

/** Returns visible cells, not a mutable cache shared across dungeon runs. */
export function visibleDungeonCells(
  floor: DungeonFloor, observer: DungeonPoint,
): readonly DungeonPoint[] {
  const room = roomAt(floor, observer);
  const minX = room === null ? observer.x - 2 : Math.min(room.x, observer.x - 2);
  const maxX = room === null ? observer.x + 2 : Math.max(room.x + room.width - 1, observer.x + 2);
  const minY = room === null ? observer.y - 2 : Math.min(room.y, observer.y - 2);
  const maxY = room === null ? observer.y + 2 : Math.max(room.y + room.height - 1, observer.y + 2);
  const found: DungeonPoint[] = [];
  for (let y = Math.max(0, minY); y <= Math.min(floor.height - 1, maxY); y++) {
    for (let x = Math.max(0, minX); x <= Math.min(floor.width - 1, maxX); x++) {
      const point = { x, y };
      if (canSeeDungeonPosition(floor, observer, point)&&(!redWallActorTile(floor,point)||(point.x===observer.x&&point.y===observer.y))) found.push(point);
    }
  }
  return found;
}
