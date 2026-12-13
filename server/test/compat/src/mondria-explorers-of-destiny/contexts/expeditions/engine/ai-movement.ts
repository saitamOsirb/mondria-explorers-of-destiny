import { canWalk, isWalkable, roomAt } from "./layout.js";
import {redWallActorTile} from "./red-terrain-persistence.js";
import { canSeeDungeonPosition } from "./vision.js";
import type { DungeonEnemy, DungeonEnemyLastSeen, DungeonFloor, DungeonPoint } from "./types.js";

/** Clockwise ordering is stable across reconnects and server processes. */
const DIRECTIONS: readonly DungeonPoint[] = [
  { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 },
  { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 },
];
const key = (point: DungeonPoint): string => point.x + ":" + point.y;
const same = (a: DungeonPoint, b: DungeonPoint): boolean => a.x === b.x && a.y === b.y;
const distance = (a: DungeonPoint, b: DungeonPoint): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Direction is part of the persisted run, never a global/random client clock. */
export function dungeonStepHeading(from: DungeonPoint, to: DungeonPoint): number | null {
  const index = DIRECTIONS.findIndex(direction =>
    direction.x === to.x - from.x && direction.y === to.y - from.y);
  return index < 0 ? null : index;
}

/**
 * Local BFS shared by attack pursuit and last-seen investigation. A path
 * visits at most one floor, never enters the real hero tile and never uses
 * stale world navigation state.
 */
function shortestDungeonStep(
  floor: DungeonFloor,
  from: DungeonPoint,
  actualHero: DungeonPoint,
  occupied: ReadonlySet<string>,
  destinationReached: (point: DungeonPoint) => boolean,
  stepAllowed:typeof canWalk=canWalk,
): DungeonPoint | null {
  const seen = new Set<string>([key(from)]);
  const queue: { readonly at: DungeonPoint; readonly first: DungeonPoint | null }[] = [
    { at: from, first: null },
  ];
  const limit = floor.width * floor.height;
  for (let head = 0; head < queue.length && head < limit; head++) {
    const { at, first } = queue[head]!;
    if (first && destinationReached(at)) return first;
    for (const direction of DIRECTIONS) {
      if (!stepAllowed(floor, at, direction.x, direction.y)) continue;
      const next = { x: at.x + direction.x, y: at.y + direction.y };
      const nextKey = key(next);
      if (same(next, actualHero) || occupied.has(nextKey) || seen.has(nextKey)) continue;
      seen.add(nextKey);
      queue.push({ at: next, first: first ?? next });
    }
  }
  return null;
}

/** The memory is original Mondria behavior, not a Sky timing constant. */
export const DUNGEON_ENEMY_MEMORY_TURNS = 6;

/** Route only to a previously observed location, never to the hidden hero. */
export function planDungeonEnemyInvestigation(
  floor: DungeonFloor,
  enemy: DungeonPoint,
  lastSeen: DungeonPoint,
  actualHero: DungeonPoint,
  occupied: ReadonlySet<string>,
  stepAllowed:typeof canWalk=canWalk,
  attackAllowed:typeof canWalk=canWalk,
): DungeonPoint | null {
  if (same(enemy, lastSeen) || (!isWalkable(floor, lastSeen)&&!redWallActorTile(floor,lastSeen))) return null;
  const targetOccupied = same(lastSeen, actualHero) || occupied.has(key(lastSeen));
  if (targetOccupied && distance(enemy, lastSeen) === 1 &&
      attackAllowed(floor, enemy, lastSeen.x - enemy.x, lastSeen.y - enemy.y)) return null;
  return shortestDungeonStep(
    floor, enemy, actualHero, occupied,
    point => same(point, lastSeen) ||
      (targetOccupied && distance(point, lastSeen) === 1 &&
        attackAllowed(floor, point, lastSeen.x - point.x, lastSeen.y - point.y)),
    stepAllowed,
  );
}

export interface DungeonEnemyMovementPlan {
  readonly step: DungeonPoint | null;
  readonly lastSeen: DungeonEnemyLastSeen | null;
}

/** Refresh on sight, investigate the remembered tile, then resume patrol. */
export function planDungeonEnemyMovement(
  floor: DungeonFloor,
  enemy: DungeonEnemy,
  hero: DungeonPoint,
  occupied: ReadonlySet<string>,
  seed: number,
  turn: number,
  index: number,
  stepAllowed:typeof canWalk=canWalk,
  attackAllowed:typeof canWalk=canWalk,
): DungeonEnemyMovementPlan {
  const patrol = (): DungeonPoint | null =>
    planDungeonEnemyPatrol(floor, enemy, hero, occupied, seed, turn, index,
      enemy.patrolHeading,stepAllowed);
  if (canSeeDungeonPosition(floor, enemy, hero)) {
    // GBA pauses or turns when target movement is blocked. Do not wander
    // away from a visible enemy merely because the legal path is occupied.
    return {
      step: planDungeonEnemyPursuit(floor, enemy, hero, occupied,stepAllowed,attackAllowed),
      lastSeen: { x: hero.x, y: hero.y, turn },
    };
  }
  const previous = enemy.lastSeen;
  const fresh = previous && Number.isSafeInteger(previous.turn) &&
    previous.turn <= turn && turn - previous.turn < DUNGEON_ENEMY_MEMORY_TURNS;
  if (previous && fresh && !same(enemy, previous)) {
    const step = planDungeonEnemyInvestigation(floor, enemy, previous, hero, occupied,stepAllowed,attackAllowed);
    if (step) return {
      step,
      lastSeen: same(step, previous) ? null : previous,
    };
    // Keep the observation and wait for a blocked route to clear.
    return { step: null, lastSeen: previous };
  }
  return { step: patrol(), lastSeen: null };
}

/**
 * Bounded eight-direction breadth-first pursuit, ending on a tile from which
 * a legal melee attack is possible. The hero and other enemies are obstacles.
 *
 * This is original Mondria pathfinding informed by the target selection and
 * blocked-movement separation in pret/pmd-red's dungeon_ai_movement.c,
 * not a port of its code.
 * It deliberately has no omniscient search for an unseen hero.
 */
export function planDungeonEnemyPursuit(
  floor: DungeonFloor,
  enemy: DungeonPoint,
  hero: DungeonPoint,
  occupied: ReadonlySet<string>,
  stepAllowed:typeof canWalk=canWalk,
  attackAllowed:typeof canWalk=canWalk,
): DungeonPoint | null {
  if (!canSeeDungeonPosition(floor, enemy, hero)) return null;
  if (distance(enemy, hero) === 1 &&
      attackAllowed(floor, enemy, hero.x - enemy.x, hero.y - enemy.y)) return null;

  return shortestDungeonStep(
    floor, enemy, hero, occupied,
    point => distance(point, hero) === 1 &&
      attackAllowed(floor, point, hero.x - point.x, hero.y - point.y),
    stepAllowed,
  );
}

/**
 * GBA-informed corridor roaming: continue in the previous heading until a
 * junction or obstacle. At intersections prefer new legal branches, never
 * reversing direction unless no alternative exists. Rooms retain original
 * Mondria deterministic roaming until exit targets are implemented.
 *
 * Source studied: pret/pmd-red/src/dungeon_ai_movement.c (Wander).
 */
export function planDungeonEnemyPatrol(
  floor: DungeonFloor,
  enemy: DungeonPoint,
  hero: DungeonPoint,
  occupied: ReadonlySet<string>,
  seed: number,
  turn: number,
  index: number,
  heading?: number,
  stepAllowed:typeof canWalk=canWalk,
): DungeonPoint | null {
  const legal = (directionIndex: number): DungeonPoint | null => {
    const direction = DIRECTIONS[directionIndex]!;
    if (!stepAllowed(floor, enemy, direction.x, direction.y)) return null;
    const next = { x: enemy.x + direction.x, y: enemy.y + direction.y };
    return !same(next, hero) && !occupied.has(key(next)) ? next : null;
  };
  const remembered = Number.isInteger(heading) && heading !== undefined &&
    heading >= 0 && heading < DIRECTIONS.length;
  if (roomAt(floor, enemy) === null && remembered) {
    const initial = heading!;
    // An intersection has three or more walkable cardinal exits. Occupied
    // squares are not permanent walls and must not change its topology.
    const exits = [0, 2, 4, 6].filter(directionIndex => {
      const direction = DIRECTIONS[directionIndex]!;
      return stepAllowed(floor, enemy, direction.x, direction.y);
    }).length;
    const junction = exits >= 3;
    if (!junction) {
      const ahead = legal(initial);
      if (ahead) return ahead;
    }
    const clockwise = ((seed ^ turn ^ index) & 1) === 0;
    const offsets = junction
      ? (clockwise ? [1, -1, 0, 2, -2, 3, -3, 4] :
        [-1, 1, 0, -2, 2, -3, 3, 4])
      : [1, -1, 2, -2, 3, -3, 4];
    for (const offset of offsets) {
      const step = legal((initial + offset + 8) & 7);
      if (step) return step;
    }
    return null;
  }
  // First step and rooms retain the existing seeded, bounded patrol order.
  for (let offset = 0; offset < DIRECTIONS.length; offset++) {
    const step = legal((seed + turn + index + offset) & 7);
    if (step) return step;
  }
  return null;
}
