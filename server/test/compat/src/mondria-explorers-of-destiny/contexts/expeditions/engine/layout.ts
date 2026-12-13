import type { DungeonFloor, DungeonPoint, DungeonRoom } from "./types.js";
import { dungeonStage } from "./stages.js";

import { SKY_DUNGEON_ID, SKY_FLOOR_WIDTH, SKY_FLOOR_HEIGHT } from "../../../../shared/dungeon-layout-constants.js";
export { SKY_DUNGEON_ID, SKY_FLOOR_WIDTH, SKY_FLOOR_HEIGHT } from "../../../../shared/dungeon-layout-constants.js";

/** Seeded local RNG: repeatable on server, independent from world RNG. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function floorCell(floor: DungeonFloor, point: DungeonPoint): string {
  return floor.rows[point.y]?.[point.x] ?? "#";
}

export function isWalkable(floor: DungeonFloor, point: DungeonPoint): boolean {
  return point.x >= 0 && point.x < floor.width && point.y >= 0 && point.y < floor.height &&
    (floorCell(floor, point) !== "#" || (floor.redSecondaryTerrain?.waterTraversal===true &&
      floor.redSecondaryTerrain.cells.some(c=>(c.kind==="water"||floor.redSecondaryTerrain?.lavaTraversal===true)&&c.x===point.x&&c.y===point.y)));
}

/** Eight directions; diagonals cannot tunnel between two wall tiles. */
export function canWalk(floor: DungeonFloor, from: DungeonPoint, dx: number, dy: number): boolean {
  if (!Number.isInteger(dx) || !Number.isInteger(dy) ||
      Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return false;
  if (!isWalkable(floor, from)) return false;
  const to = { x: from.x + dx, y: from.y + dy };
  if (!isWalkable(floor, to)) return false;
  return dx === 0 || dy === 0 ||
    (isWalkable(floor, { x: from.x + dx, y: from.y }) &&
      isWalkable(floor, { x: from.x, y: from.y + dy }));
}

export function roomAt(floor: DungeonFloor, point: DungeonPoint): DungeonRoom | null {
  return floor.rooms.find(room =>
    point.x >= room.x && point.y >= room.y &&
    point.x < room.x + room.width && point.y < room.y + room.height) ?? null;
}

/**
 * Original, seeded Red Rescue Team-inspired standard floor.
 *
 * GBA research reference: pret/pmd-red/src/dungeon_generation.c
 * (GenerateFloor / GenerateStandardFloor). The original varies grid
 * dimensions, assigns rooms to cells, connects them, and verifies the route
 * to the stairs. Mondria uses its own RNG, room tables and 41x29 dimensions;
 * this is structural parity work, NOT a recreation of GBA's exact maps.
 */
export function generateRedRescueInspiredFloor(
  seed: number, number: number, dungeonId = SKY_DUNGEON_ID,
): DungeonFloor {
  if (!Number.isSafeInteger(seed) || !Number.isInteger(number) || number < 1 || number > 100) {
    throw new RangeError("invalid-dungeon-seed-or-floor");
  }
  const stage = dungeonId === SKY_DUNGEON_ID ? undefined : dungeonStage(dungeonId);
  if (dungeonId !== SKY_DUNGEON_ID && !stage)
    throw new RangeError("invalid-dungeon-stage");
  // Keep pre-campaign seeded layouts stable, but vary stages independently.
  let stageSalt = 0;
  if (dungeonId !== SKY_DUNGEON_ID)
    for (const character of dungeonId)
      stageSalt = (Math.imul(stageSalt, 31) + character.charCodeAt(0)) | 0;
  const random = seededRandom((seed ^ Math.imul(number, 0x9e3779b1) ^ stageSalt) >>> 0);
  const grid = Array.from(
    { length: SKY_FLOOR_HEIGHT },
    () => Array<string>(SKY_FLOOR_WIDTH).fill("#"),
  );
  // GBA has variable standard-floor grid dimensions. Use an original bounded
  // subset that maintains two wall tiles between possible chamber interiors.
  const columns = 3 + Math.floor(random() * 2);
  const rows = 2 + Math.floor(random() * 2);
  const rooms: DungeonRoom[] = [];
  const placements: { readonly room: DungeonRoom; readonly column: number;
    readonly row: number }[] = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const required = (row === 0 && column === 0) ||
        (row === rows - 1 && column === columns - 1) ||
        (row === Math.floor(rows / 2) && column === Math.floor(columns / 2));
      if (!required && random() > (stage?.roomChance ?? 0.73)) continue;
      const startX = 1 + Math.floor(column * (SKY_FLOOR_WIDTH - 2) / columns);
      const endX = 1 + Math.floor((column + 1) * (SKY_FLOOR_WIDTH - 2) / columns);
      const startY = 1 + Math.floor(row * (SKY_FLOOR_HEIGHT - 2) / rows);
      const endY = 1 + Math.floor((row + 1) * (SKY_FLOOR_HEIGHT - 2) / rows);
      const maxWidth = Math.min(7, endX - startX - 2);
      const maxHeight = Math.min(6, endY - startY - 2);
      const width = 4 + Math.floor(random() * (maxWidth - 3));
      const height = 4 + Math.floor(random() * (maxHeight - 3));
      const x = startX + 1 + Math.floor(random() * (endX - startX - width - 1));
      const y = startY + 1 + Math.floor(random() * (endY - startY - height - 1));
      const room: DungeonRoom = { id: rooms.length, x, y, width, height };
      rooms.push(room);
      placements.push({ room, column, row });
      for (let yy = y; yy < y + height; yy++)
        for (let xx = x; xx < x + width; xx++) grid[yy]![xx] = ".";
    }
  }

  const center = (room: DungeonRoom): DungeonPoint => ({
    x: room.x + Math.floor(room.width / 2),
    y: room.y + Math.floor(room.height / 2),
  });
  const carve = (x: number, y: number): void => { grid[y]![x] = "."; };
  const corridor = (from: DungeonPoint, to: DungeonPoint): void => {
    // One-cell cardinal corridors, with a deterministic random elbow.
    // Their topology comes from grid-cell connections, not an arbitrary
    // diagonal line drawn between each pair of room centers.
    if (random() < 0.5) {
      for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++)
        carve(x, from.y);
      for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++)
        carve(to.x, y);
    } else {
      for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++)
        carve(from.x, y);
      for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++)
        carve(x, to.y);
    }
  };
  // Incrementally connect every selected cell to an already connected cell.
  // Prefer cardinally adjacent cells before bridging gaps left by empty cells.
  for (let i = 1; i < placements.length; i++) {
    const from = placements[i]!;
    let nearest = placements[0]!;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let j = 0; j < i; j++) {
      const candidate = placements[j]!;
      const cellDistance = Math.abs(from.column - candidate.column) +
        Math.abs(from.row - candidate.row);
      const tileDistance = Math.abs(center(from.room).x - center(candidate.room).x) +
        Math.abs(center(from.room).y - center(candidate.room).y);
      const score = cellDistance * 100 + tileDistance;
      if (score < bestScore) { bestScore = score; nearest = candidate; }
    }
    corridor(center(from.room), center(nearest.room));
  }
  // GBA supports additional hallways: one optional shortcut gives occasional
  // loops without requiring the exact commercial generation probabilities.
  if (rooms.length >= 5 && random() < 0.7)
    corridor(center(rooms[1]!), center(rooms[rooms.length - 2]!));

  const spawn = center(rooms[0]!);
  let stairRoom = rooms[rooms.length - 1]!;
  let farthestDistance = -1;
  for (const room of rooms.slice(1)) {
    const target = center(room);
    const distance = Math.abs(target.x - spawn.x) + Math.abs(target.y - spawn.y);
    if (distance > farthestDistance) {
      farthestDistance = distance;
      stairRoom = room;
    }
  }
  const stairs = center(stairRoom);
  grid[stairs.y]![stairs.x] = ">";
  return {
    dungeonId, number,
    width: SKY_FLOOR_WIDTH, height: SKY_FLOOR_HEIGHT,
    rows: grid.map(row => row.join("")),
    rooms, spawn, stairs,
  };
}

/** @deprecated Compatibility for persisted runs and existing callers. */
export const generateSkyInspiredFloor = generateRedRescueInspiredFloor;

/**
 * Deterministic starting cells for the mode's two enemy actors. Kept in the
 * floor domain so hazards and enemy admissions reserve the SAME coordinates.
 */
export function initialDungeonEnemyPositions(floor: DungeonFloor): readonly DungeonPoint[] {
  const reserved = new Set([
    floor.spawn.x + ":" + floor.spawn.y,
    floor.stairs.x + ":" + floor.stairs.y,
  ]);
  return [floor.rooms[1], floor.rooms[2]]
    .filter((room): room is DungeonRoom => room !== undefined)
    .map(room => {
      let point: DungeonPoint = {
        x: room.x + Math.floor(room.width / 2),
        y: room.y + Math.floor(room.height / 2),
      };
      if (reserved.has(point.x + ":" + point.y)) {
        for (let y = room.y; y < room.y + room.height; y++) {
          for (let x = room.x; x < room.x + room.width; x++) {
            if (!reserved.has(x + ":" + y)) { point = { x, y }; break; }
          }
          if (!reserved.has(point.x + ":" + point.y)) break;
        }
      }
      reserved.add(point.x + ":" + point.y);
      return point;
    });
}

/** Independent first campaign: a quiet final rescue chamber, not a ROM map dump.
 * The logical stairs coordinate anchors Caterpie; no staircase is rendered. */
export function generateTinyWoodsRescueChamber(): DungeonFloor {
 const cx=Math.floor(SKY_FLOOR_WIDTH/2),cy=Math.floor(SKY_FLOOR_HEIGHT/2);
 const room:DungeonRoom={id:0,x:cx-4,y:cy-4,width:9,height:9};
 const rows=Array.from({length:SKY_FLOOR_HEIGHT},(_,y)=>Array.from({length:SKY_FLOOR_WIDTH},(_,x)=>x>=room.x&&x<room.x+room.width&&y>=room.y&&y<room.y+room.height?".":"#").join(""));
 return {dungeonId:"tiny-woods",number:4,width:SKY_FLOOR_WIDTH,height:SKY_FLOOR_HEIGHT,rows,rooms:[room],spawn:{x:cx,y:cy+3},stairs:{x:cx,y:cy-3}};
}

/** Preserve the generated chamber and its authoritative exit coordinates. */
export function withDungeonExitTile(floor:DungeonFloor):DungeonFloor{
 const {x,y}=floor.stairs;
 const row=floor.rows[y];
 if(!row||row[x]!== "."&&row[x]!==">")throw Error("invalid-dungeon-exit");
 if(row[x]===">")return floor;
 return {...floor,rows:floor.rows.map((line,i)=>i===y?line.slice(0,x)+">"+line.slice(x+1):line)};
}
