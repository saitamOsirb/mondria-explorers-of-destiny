import { initialDungeonEnemyPositions } from "./layout.js";
import type {
  DungeonBagEntry, DungeonEvent, DungeonFloor, DungeonGroundItem, DungeonHero,
  DungeonPoint, DungeonSupplyKind, DungeonTrap,
} from "./types.js";

/** No global RNG or asset dependency: loot and hazards derive only from floor seed. */
function featureRandom(seed: number, floorNumber: number): () => number {
  let state = (seed ^ Math.imul(floorNumber, 0x85ebca6b)) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const positionKey = (point: DungeonPoint): string => point.x + ":" + point.y;
const samePosition = (a: DungeonPoint, b: DungeonPoint): boolean =>
  a.x === b.x && a.y === b.y;

export interface DungeonFloorFeatures {
  readonly groundItems: readonly DungeonGroundItem[];
  readonly traps: readonly DungeonTrap[];
}

/**
 * Spawn original Mondria items/traps in non-entry rooms.
 * Never cover stairs, hero spawn, enemies' initial tiles or another feature.
 */
export function generateDungeonFeatures(floor: DungeonFloor, seed: number): DungeonFloorFeatures {
  const random = featureRandom(seed, floor.number);
  const reserved = new Set([positionKey(floor.spawn), positionKey(floor.stairs)]);
  for (const point of initialDungeonEnemyPositions(floor))
    reserved.add(positionKey(point));
  const rooms = floor.rooms.slice(1);
  const choose = (roomIndex: number): DungeonPoint | null => {
    const room = rooms[roomIndex % rooms.length];
    if (!room) return null;
    const candidates: DungeonPoint[] = [];
    for (let y = room.y; y < room.y + room.height; y++) {
      for (let x = room.x; x < room.x + room.width; x++) {
        if (floor.rows[y]?.[x] === ".") candidates.push({ x, y });
      }
    }
    if (!candidates.length) return null;
    const offset = Math.floor(random() * candidates.length);
    for (let attempt = 0; attempt < candidates.length; attempt++) {
      const point = candidates[(offset + attempt) % candidates.length]!;
      if (!reserved.has(positionKey(point))) {
        reserved.add(positionKey(point));
        return point;
      }
    }
    return null;
  };
  const groundItems: DungeonGroundItem[] = [];
  (["ration", "healing-herb", "pp-tonic"] as const).forEach((kind, index) => {
    const point = choose(index);
    if (point) groundItems.push({ ...point, id: "item-" + floor.number + "-" + index, kind });
  });
  const traps: DungeonTrap[] = [];
  (["spikes", "empty-belly"] as const).forEach((kind, index) => {
    const point = choose(index + 1);
    if (point) traps.push({ ...point, id: "trap-" + floor.number + "-" + index, kind });
  });
  return { groundItems, traps };
}

const BAG_CAPACITY = 8;
export const dungeonBagCount = (bag: readonly DungeonBagEntry[]): number =>
  bag.reduce((total, entry) => total + entry.quantity, 0);

export function isDungeonSupply(value: unknown): value is DungeonSupplyKind {
  return value === "ration" || value === "healing-herb" || value === "pp-tonic";
}

export interface DungeonTileEffects {
  readonly hero: DungeonHero;
  readonly belly: number;
  readonly bag: readonly DungeonBagEntry[];
  readonly groundItems: readonly DungeonGroundItem[];
  readonly traps: readonly DungeonTrap[];
  readonly events: readonly DungeonEvent[];
}

/** Tile effects happen once upon entering. Full backpacks leave loot on the floor. */
export function stepOnDungeonTile(
  point: DungeonPoint,
  hero: DungeonHero,
  belly: number,
  bag: readonly DungeonBagEntry[],
  groundItems: readonly DungeonGroundItem[],
  traps: readonly DungeonTrap[],
): DungeonTileEffects {
  const events: DungeonEvent[] = [];
  let nextHero = hero;
  let nextBelly = belly;
  let nextBag = [...bag];
  let nextGroundItems = groundItems;
  const item = groundItems.find(entry => samePosition(point, entry));
  if (item && dungeonBagCount(nextBag) < BAG_CAPACITY) {
    const entry = nextBag.findIndex(stack => stack.kind === item.kind);
    nextBag = entry >= 0
      ? nextBag.map((stack, index) =>
          index === entry ? { ...stack, quantity: stack.quantity + 1 } : stack)
      : [...nextBag, { kind: item.kind, quantity: 1 }];
    nextGroundItems = groundItems.filter(entry => entry.id !== item.id);
    events.push({ type: "item-picked", entityId: item.id, kind: item.kind });
  }
  const trap = traps.find(entry => samePosition(point, entry));
  if (trap) {
    const damage = trap.kind === "spikes" ? 4 : 0;
    if (damage) nextHero = { ...nextHero, hp: Math.max(0, nextHero.hp - damage) };
    else nextBelly = Math.max(0, nextBelly - 20);
    events.push({ type: "trap-triggered", entityId: trap.id, kind: trap.kind, amount: damage || 20 });
  }
  return {
    hero: nextHero, belly: nextBelly, bag: nextBag,
    groundItems: nextGroundItems,
    traps: trap ? traps.filter(entry => entry.id !== trap.id) : traps,
    events,
  };
}

export interface DungeonSupplyEffects {
  readonly hero: DungeonHero;
  readonly belly: number;
  readonly bag: readonly DungeonBagEntry[];
  readonly event: DungeonEvent;
}

/** Returns null if the supply has no effect. The caller must validate ownership first. */
export function consumeDungeonSupply(
  kind: DungeonSupplyKind, hero: DungeonHero, belly: number,
  bag: readonly DungeonBagEntry[],
): DungeonSupplyEffects | null {
  let nextHero = hero;
  let nextBelly = belly;
  let amount = 0;
  if (kind === "ration") {
    amount = Math.min(30, 100 - belly);
    if (amount <= 0) return null;
    nextBelly += amount;
  } else if (kind === "healing-herb") {
    amount = Math.min(12, hero.maxHp - hero.hp);
    if (amount <= 0) return null;
    nextHero = { ...hero, hp: hero.hp + amount };
  } else {
    const missing = hero.moves.reduce((total, move) => total + Math.max(0, move.maxPp - move.pp), 0);
    amount = Math.min(4, missing);
    if (amount <= 0) return null;
    let remaining = amount;
    nextHero = { ...hero, moves: hero.moves.map(move => {
      const grant = Math.min(remaining, Math.max(0, move.maxPp - move.pp));
      remaining -= grant;
      return grant > 0 ? { ...move, pp: move.pp + grant } : move;
    }) };
  }
  const bagEntry = bag.find(entry => entry.kind === kind)!;
  const nextBag = bagEntry.quantity === 1
    ? bag.filter(entry => entry.kind !== kind)
    : bag.map(entry => entry.kind === kind ? { ...entry, quantity: entry.quantity - 1 } : entry);
  return {
    hero: nextHero, belly: nextBelly, bag: nextBag,
    event: { type: "item-used", entityId: hero.individualId, kind, amount },
  };
}
