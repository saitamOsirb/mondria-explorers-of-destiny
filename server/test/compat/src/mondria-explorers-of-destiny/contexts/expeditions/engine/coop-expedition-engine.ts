import { pendingDungeonEncounter } from "./narrative-encounter.js";
import { canWalk } from "./layout.js";
import { dungeonRescueTarget } from "./rescue-objectives.js";
import { beginSkyDungeon, stepSkyDungeon } from "./engine.js";
import { projectDungeonClientView, type DungeonClientView } from "./client-projection.js";
import { dungeonStage, type DungeonStageId } from "./stages.js";
import { validPokemonIndividualId } from "../../../../shared/uuid.js";
import type {
  DungeonAction, DungeonEvent, DungeonHero, DungeonPoint, DungeonRun, DungeonStepResult,
} from "./types.js";

export const DUNGEON_COOP_PARTY_SIZE = 3;

import type { DungeonCoopClientView, DungeonCoopExpedition, DungeonCoopHero,
  DungeonCoopStep, TrustedDungeonCoopPokemon } from "../../../../shared/dungeon-compute-contract.js";
export type { DungeonCoopClientView, DungeonCoopExpedition, DungeonCoopHero,
  DungeonCoopStep, TrustedDungeonCoopPokemon } from "../../../../shared/dungeon-compute-contract.js";

const pointKey = (point: DungeonPoint): string => point.x + "," + point.y;
const near = (a: DungeonPoint, b: DungeonPoint): boolean =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1;

/** Occupancy-aware BFS: three distinct spawn tiles with legal corridor access. */
function teamSpawns(dungeon: DungeonRun): readonly DungeonPoint[] {
  const { floor, enemies } = dungeon;
  const enemyTiles = new Set(enemies.map(pointKey));
  const rescueTarget = dungeonRescueTarget(dungeon);
  if (rescueTarget) enemyTiles.add(pointKey(rescueTarget));
  const queue: DungeonPoint[] = [{ ...floor.spawn }];
  const visited = new Set([pointKey(floor.spawn)]);
  const result: DungeonPoint[] = [];
  for (let i = 0; i < queue.length && result.length < DUNGEON_COOP_PARTY_SIZE; i++) {
    const point = queue[i]!;
    if (!enemyTiles.has(pointKey(point)) && floor.rows[point.y]?.[point.x] === ".")
      result.push(point);
    const directions: readonly (readonly [number, number])[] = [
      [0, 1], [1, 0], [0, -1], [-1, 0],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
    ];
    for (const [dx, dy] of directions) {
      if (!canWalk(floor, point, dx, dy)) continue;
      const next = { x: point.x + dx, y: point.y + dy };
      if (visited.has(pointKey(next))) continue;
      visited.add(pointKey(next));
      queue.push(next);
    }
  }
  if (result.length !== DUNGEON_COOP_PARTY_SIZE)
    throw new Error("dungeon-coop-spawn-unavailable");
  return result;
}

/**
 * One deterministic map, enemies and floor progression per team of three.
 * HP, PP, level, position and Pokémon identity belong to each separate hero.
 * Does not modify main-world Pokémon, reward tables or PostgreSQL.
 */
export function beginDungeonCoopExpedition(
  instanceId: string, seed: number, stageId: string,
  members: readonly TrustedDungeonCoopPokemon[],
): DungeonCoopExpedition {
  if (!validPokemonIndividualId(instanceId) || !dungeonStage(stageId) ||
      members.length !== DUNGEON_COOP_PARTY_SIZE ||
      new Set(members.map(m => m.playerId)).size !== DUNGEON_COOP_PARTY_SIZE ||
      new Set(members.map(m => m.individualId)).size !== DUNGEON_COOP_PARTY_SIZE ||
      !members.every(member => Number.isSafeInteger(member.playerId) && member.playerId > 0 &&
        validPokemonIndividualId(member.individualId) &&
        Number.isSafeInteger(member.speciesId) && member.speciesId >= 1 &&
        member.speciesId <= 2000))
    throw new RangeError("dungeon-coop-admission-invalid");
  const dungeon = beginSkyDungeon({
    runId: instanceId, seed, stageId: stageId as DungeonStageId,
    pokemon: { individualId: members[0]!.individualId, speciesId: members[0]!.speciesId },
  });
  const spawns = teamSpawns(dungeon);
  const heroes: DungeonCoopHero[] = members.map((member, index) => ({
    ...dungeon.hero, ...spawns[index]!, playerId: member.playerId,
    individualId: member.individualId, speciesId: member.speciesId,
    moves: dungeon.hero.moves.map(move => ({ ...move })),
  }));
  return { instanceId, stageId: stageId as DungeonStageId, dungeon, heroes };
}

/**
 * An action takes exactly one global revision; no member may replay another
 * trainer's turn. Enemy AI sees the acting hero, and treats allies as blocked
 * tiles. Downed heroes cannot act. The party crosses stairs together.
 */
export function stepDungeonCoopExpedition(
  expedition: DungeonCoopExpedition, playerId: number, action: DungeonAction,
): DungeonCoopStep {
  const { dungeon, heroes } = expedition;
  if (action.expectedRevision !== dungeon.revision)
    return { accepted: false, expedition, reason: "stale" };
  if (dungeon.status !== "active")
    return { accepted: false, expedition, reason: "finished" };
  const hero = heroes.find(member => member.playerId === playerId);
  if (!hero) return { accepted: false, expedition, reason: "not-member" };
  if (hero.hp <= 0) return { accepted: false, expedition, reason: "fainted" };
  const allies = heroes.filter(member => member.playerId !== playerId);
  if (action.type === "walk" &&
      Number.isInteger(action.dx) && Number.isInteger(action.dy) &&
      allies.some(ally => ally.x === hero.x + action.dx &&
        ally.y === hero.y + action.dy))
    return { accepted: false, expedition, reason: "blocked" };
  if (action.type === "stairs" &&
      heroes.some(member => member.hp > 0 && !near(member, dungeon.floor.stairs)))
    return { accepted: false, expedition, reason: "team-not-ready" };

  const result = stepSkyDungeon({ ...dungeon, hero }, action, {
    occupiedAllies: allies,
    encounterObservers: allies.filter(member => member.hp > 0),
  });
  if (!result.accepted) return { accepted: false, expedition, reason: result.reason };
  let nextHeroes: readonly DungeonCoopHero[] = heroes.map(member =>
    member.playerId === playerId ? { ...result.run.hero, playerId } : member);
  if (result.run.floorNumber !== dungeon.floorNumber) {
    const spawns = teamSpawns(result.run);
    nextHeroes = nextHeroes.map((member, index) => ({ ...member, ...spawns[index]! }));
  }
  // A single fallen teammate must not erase another player's HP/progress.
  const status = result.run.status === "cleared" ? "cleared" :
    nextHeroes.every(member => member.hp <= 0) ? "fainted" : "active";
  const nextDungeon: DungeonRun = { ...result.run, status, hero: nextHeroes[0]! };
  const encounter = pendingDungeonEncounter(nextDungeon, nextHeroes.filter(member => member.hp > 0));
  return {
    accepted: true,
    expedition: {
      ...expedition, heroes: nextHeroes,
      dungeon: encounter ? { ...nextDungeon, encounter } : nextDungeon,
    },
    events: result.events,
  };
}

/** Fog is projected separately around the authenticated participant. */
export function projectDungeonCoopClientView(
  expedition: DungeonCoopExpedition, playerId: number,
): DungeonCoopClientView {
  const hero = expedition.heroes.find(member => member.playerId === playerId);
  if (!hero) throw new Error("dungeon-coop-view-not-member");
  const view = projectDungeonClientView({ ...expedition.dungeon, hero },
    expedition.heroes.filter(member => member.hp > 0));
  return { ...view, instanceId: expedition.instanceId, playerId,
    teamProgress:expedition.heroes.filter(m=>m.playerId!==playerId).map(m=>({
      role:"player" as const,playerId:m.playerId,speciesId:m.speciesId,
      dungeonLevel:m.dungeonLevel,dungeonExperience:m.dungeonExperience,hp:m.hp,maxHp:m.maxHp,
    })),
    allies: expedition.heroes.filter(member =>
      member.playerId !== playerId &&
      view.floor.rows[member.y]?.[member.x] !== undefined &&
      view.floor.rows[member.y]?.[member.x] !== "?").map(member => ({
        playerId: member.playerId, x: member.x, y: member.y,
        speciesId: member.speciesId, hp: member.hp, maxHp: member.maxHp,
      })),
  };
}
