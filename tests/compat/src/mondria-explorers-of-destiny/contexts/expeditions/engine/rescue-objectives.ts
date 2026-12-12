import { dungeonRescueTile } from "../../../../shared/dungeon-rescue-placement.js";
import { canWalk } from "./layout.js";
import type { DungeonPoint, DungeonRun } from "./types.js";

/** Noncombatant objectives for authored rescue and audience missions.
 * Their position is derived from the final-floor layout, never from a client
 * request or a fixed coordinate. An invalid layout must fail closed.
 */
const RESCUE_ACTORS = {
  "tiny-woods": { id: "caterpie", speciesId: 10 },
  "thunderwave-cave": { id: "magnemite", speciesId: 81 },
  "mt-steel": { id: "diglett", speciesId: 50 },
  "sinister-woods": { id: "metapod", speciesId: 11 },
  "silent-chasm": { id: "jumpluff", speciesId: 189 },
  "mt-thunder-peak": { id: "shiftry", speciesId: 275 },
  "great-canyon": { id: "xatu", speciesId: 178 },
} as const;

type RescueStageId = keyof typeof RESCUE_ACTORS;
export type DungeonRescueTarget = DungeonPoint & (typeof RESCUE_ACTORS)[RescueStageId];

type ObjectiveRun = Pick<DungeonRun,
  "dungeonId" | "floorNumber" | "totalFloors" | "status" | "floor" | "campaignRevisit">;

export function isDungeonRescueStage(dungeonId: string): dungeonId is RescueStageId {
  return Object.hasOwn(RESCUE_ACTORS, dungeonId);
}

export function dungeonRescueTarget(run: ObjectiveRun): DungeonRescueTarget | null {
  if (run.campaignRevisit || run.status !== "active" || run.floorNumber !== run.totalFloors) return null;
  if (!isDungeonRescueStage(run.dungeonId)) return null;
  const actor = RESCUE_ACTORS[run.dungeonId];

  const tile = dungeonRescueTile(run.floor);
  return tile ? { ...actor, ...tile } : null;
}

/** Compatibility API for Caterpie's original first-rescue tests/callers. */
export function tinyWoodsCaterpiePosition(run: ObjectiveRun): DungeonPoint | null {
  const target = dungeonRescueTarget(run);
  return target?.id === "caterpie" ? { x: target.x, y: target.y } : null;
}

/** The last-floor clear requires a real hero at the adjacent exit. Merely
 * entering the final floor (or fabricating a client NPC) never counts.
 */
export function canRescueDungeonTarget(run: ObjectiveRun & Pick<DungeonRun,"hero">): boolean {
  const target = dungeonRescueTarget(run);
  return target !== null &&
    run.hero.x === run.floor.stairs.x && run.hero.y === run.floor.stairs.y &&
    Math.max(Math.abs(run.hero.x - target.x),
      Math.abs(run.hero.y - target.y)) === 1;
}

export function canRescueCaterpie(run: ObjectiveRun & Pick<DungeonRun,"hero">): boolean {
  return run.dungeonId === "tiny-woods" && canRescueDungeonTarget(run);
}

/** Independent first rescue: speak from a reachable adjacent tile, including
 * the exit. Never trust client coordinates or allow speaking through corners. */
export function canSpeakToCaterpie(run: ObjectiveRun & Pick<DungeonRun,"hero">):boolean {
  const target=dungeonRescueTarget(run);
  if(target?.id!=="caterpie"&&!(run.dungeonId==="thunderwave-cave"&&run.totalFloors===6&&target?.id==="magnemite"))return false;
  return canWalk(run.floor,run.hero,target.x-run.hero.x,target.y-run.hero.y);
}
