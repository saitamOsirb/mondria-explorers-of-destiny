import { dungeonBossEncounter } from "../../../../shared/dungeon-boss-encounters.js";
import type { DungeonEnemy, DungeonPoint, DungeonRun } from "./types.js";
import type { DungeonEncounterState } from "../../../../shared/mystery-dungeon-contract.js";
import { canSeeDungeonPosition } from "./vision.js";
import { dungeonRescueTarget } from "./rescue-objectives.js";

export function dungeonEncounterDefinition(run: DungeonRun) {
  return dungeonBossEncounter(run.dungeonId, run.floorNumber, run.totalFloors);
}

export function isNarrativeGuardian(run: DungeonRun, enemy: DungeonEnemy): boolean {
  const definition = dungeonEncounterDefinition(run);
  return definition !== null && enemy.boss === true &&
    definition.speciesIds.some(id => id === enemy.speciesId);
}

/** Acknowledged steps live in the same snapshot as combat. Before the first
 * acknowledgment the encounter can be deterministically derived from sight. */
export function pendingDungeonEncounter(run: DungeonRun,
  observers: readonly DungeonPoint[] = [run.hero]): DungeonEncounterState | null {
  const definition = dungeonEncounterDefinition(run);
  if (run.status !== "active") return null;
  if (run.encounter) return run.encounter.step < 3 ? run.encounter : null;
  if (!definition) return null;
  const visibleGuardian = run.enemies.some(enemy => isNarrativeGuardian(run, enemy) && enemy.hp > 0 &&
    observers.some(observer => canSeeDungeonPosition(run.floor, observer, enemy)));
  return visibleGuardian
    ? { id: definition.id, step: 0 } : null;
}

export function projectDungeonEncounter(run: DungeonRun, observers?: readonly DungeonPoint[]) {
  const pending = pendingDungeonEncounter(run, observers);
  return pending ? { id: pending.id, step: pending.step, totalSteps: 3 as const } : undefined;
}

/** Noncombatant scene actor exists only after the authoritative rescue interaction. */
export function dungeonRescueAssistant(run: DungeonRun) {
  if (run.status !== "active") return null;
  if (run.encounter?.id === "magnemite-assist")
    return { id: "magnemite" as const, speciesId: 81 as const, ...run.encounter.actor };
  if (run.encounter?.id === "moltres-truce" && run.encounter.step < 3)
    return { id: "moltres" as const, speciesId: 146 as const, ...run.encounter.actor };
  if (run.encounter?.id === "articuno-truce" && run.encounter.step < 3)
    return { id: "articuno" as const, speciesId: 144 as const, ...run.encounter.actor };
  if (run.encounter?.id === "zapdos-abduction" && run.encounter.step < 3)
    return { id: "zapdos" as const, speciesId: 145 as const, ...run.encounter.actor };
  return null;
}

/** Historical one-actor scenes remain resumable without inventing a new position. */
export function dungeonRescueCaptive(run: DungeonRun) {
  const scene = run.encounter;
  if (run.status !== "active" || scene?.id !== "zapdos-abduction" ||
      scene.step >= 3 || !scene.captive) return null;
  return { id: "shiftry" as const, speciesId: 275 as const, ...scene.captive };
}

const ALAKAZAM_TEAM = [
  { id: "alakazam", speciesId: 65 },
  { id: "charizard", speciesId: 6 },
  { id: "tyranitar", speciesId: 248 },
] as const;

export function dungeonRescueVisitors(run: DungeonRun) {
  const scene = run.encounter;
  if (run.status !== "active" || scene?.id !== "alakazam-intervention" || scene.step >= 3)
    return [];
  return ALAKAZAM_TEAM.flatMap((actor, index) => {
    const point = scene.actors[index];
    return point ? [{ ...actor, ...point }] : [];
  });
}

/** Pick stable free tiles near the rescue objective; the location is then persisted.
 * Existing snapshots are not regenerated, and no client chooses a tile. */
export function beginRescueExitEncounter(run: DungeonRun,
  allies: readonly DungeonPoint[] = []): DungeonEncounterState | null {
  const id = run.dungeonId === "mt-steel" ? "magnemite-assist" :
    run.dungeonId === "silent-chasm" ? "zapdos-abduction" :
    run.dungeonId === "mt-thunder-peak" ? "alakazam-intervention" :
    run.dungeonId === "great-canyon" ? "xatu-revelation" :
    run.dungeonId === "mt-blaze-peak" ? "moltres-truce" :
    run.dungeonId === "frosty-grotto" ? "articuno-truce" : null;
  const floors = id === "articuno-truce" ? 5 : id === "xatu-revelation" ? 12 : (id === "alakazam-intervention" || id === "moltres-truce") ? 3 : 9;
  if (!id || run.floorNumber !== floors || run.totalFloors !== floors || run.status !== "active" ||
      run.encounter?.id === id ||
      run.enemies.some(enemy => enemy.boss && enemy.hp > 0)) return null;
  const exit = run.floor.stairs;
  const guardianTruce = id === "moltres-truce" || id === "articuno-truce";
  const target = guardianTruce ? exit : dungeonRescueTarget(run);
  if (!target || run.hero.x !== exit.x || run.hero.y !== exit.y) return null;
  // Xatu is the existing physical objective; no duplicate scene actor is needed.
  if (id === "xatu-revelation") return { id, step: 0 };
  const occupied = [target, run.hero, run.floor.spawn, ...allies,
    ...run.enemies, ...run.groundItems, ...run.traps,
    ...(run.storyCompanionPosition ? [run.storyCompanionPosition] : [])];
  const candidates: DungeonPoint[] = [];
  const radius = id === "alakazam-intervention" || guardianTruce ? 4 : 2;
  for (let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++){
    const point={x:exit.x+dx,y:exit.y+dy};
    if (run.floor.rows[point.y]?.[point.x] !== "." ||
        !canSeeDungeonPosition(run.floor,exit,point) ||
        occupied.some(other=>other.x===point.x && other.y===point.y)) continue;
    candidates.push(point);
  }
  candidates.sort((a,b)=>Math.abs(a.x-target.x)+Math.abs(a.y-target.y)-
    Math.abs(b.x-target.x)-Math.abs(b.y-target.y) || a.y-b.y || a.x-b.x);
  if (id === "alakazam-intervention")
    return candidates.length >= ALAKAZAM_TEAM.length
      ? { id, step: 0, actors: candidates.slice(0, ALAKAZAM_TEAM.length) } : null;
  const actor = candidates[0];
  if (!actor) return null;
  if (id === "magnemite-assist" || id === "moltres-truce" || id === "articuno-truce") return { id, step: 0, actor };
  // Place Shiftry as close to Zapdos as possible, without occupying its tile.
  const captive = candidates.slice(1).sort((a,b) =>
    Math.abs(a.x-actor.x)+Math.abs(a.y-actor.y)-Math.abs(b.x-actor.x)-Math.abs(b.y-actor.y) ||
    a.y-b.y || a.x-b.x)[0];
  return captive ? { id, step: 0, actor, captive } : null;
}
