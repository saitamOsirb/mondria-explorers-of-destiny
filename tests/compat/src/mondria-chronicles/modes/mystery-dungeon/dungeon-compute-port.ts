import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import type { DungeonCoopExpedition, DungeonCoopStep, NewDungeonRun, TrustedDungeonCoopPokemon } from "../../../shared/dungeon-compute-contract.js";
import type { DungeonAction, DungeonRun, DungeonStepResult } from "./types.js";
import type { ExplorersInternalClient } from "./explorers-internal-client.js";

/** Explicit seam between Chronicles' transactional ownership and Dungeon computation.
 * Remote requests are pure; the caller alone controls PostgreSQL locks, CAS and commits.
 */
export interface DungeonComputePort {
  beginSolo(input: NewDungeonRun): Promise<DungeonRun>;
  projectSolo(run: DungeonRun): Promise<DungeonClientView>;
  stepSolo(run: DungeonRun, action: DungeonAction): Promise<DungeonStepResult>;
  beginCoop(instanceId: string, seed: number, stageId: string,
    members: readonly TrustedDungeonCoopPokemon[]): Promise<DungeonCoopExpedition>;
  stepCoop(expedition: DungeonCoopExpedition, playerId: number,
    action: DungeonAction): Promise<DungeonCoopStep>;
}

export const unavailableDungeonCompute: DungeonComputePort = {
  beginSolo: dungeonComputeUnavailable, projectSolo: dungeonComputeUnavailable,
  stepSolo: dungeonComputeUnavailable, beginCoop: dungeonComputeUnavailable,
  stepCoop: dungeonComputeUnavailable,
};

export async function dungeonComputeUnavailable(): Promise<never> {
  throw new Error("explorers-compute-unavailable");
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function validRun(value: unknown): value is DungeonRun {
  if (!object(value) || !object(value.hero) || !object(value.floor)) return false;
  return typeof value.runId === "string" && value.runId.length > 0 &&
    typeof value.dungeonId === "string" &&
    Number.isSafeInteger(value.revision) &&
    Number.isSafeInteger(value.turn) &&
    Number.isSafeInteger(value.floorNumber) &&
    Array.isArray(value.enemies) && Array.isArray(value.groundItems) &&
    Array.isArray(value.traps) && Array.isArray(value.bag) &&
    Array.isArray(value.floor.rows);
}
function requireRun(value: unknown): DungeonRun {
  if (!validRun(value)) throw new Error("explorers-compute-invalid-run");
  return value;
}
function requireExpedition(value: unknown): DungeonCoopExpedition {
  if (!object(value) || typeof value.instanceId !== "string" ||
      typeof value.stageId !== "string" || !Array.isArray(value.heroes) ||
      value.heroes.length !== 3 || !validRun(value.dungeon))
    throw new Error("explorers-compute-invalid-expedition");
  return value as unknown as DungeonCoopExpedition;
}

/** Authenticated private WS compute. No replay/fallback after timeout:
 * an unknown result must abort the calling DB transaction rather than execute twice.
 */
export function remoteDungeonCompute(client: Pick<ExplorersInternalClient, "request">): DungeonComputePort {
  const request = (payload: Record<string, unknown>): Promise<unknown> =>
    client.request("compute", payload);
  return {
    async beginSolo(input) {
      const run = requireRun(await request({ operation: "solo.begin", input }));
      if (run.runId !== input.runId ||
          run.hero.individualId !== input.pokemon.individualId ||
          run.hero.speciesId !== input.pokemon.speciesId || run.revision !== 0 ||
          run.status !== "active")
        throw new Error("explorers-compute-admission-mismatch");
      return run;
    },
    async projectSolo(run) {
      const view = await request({ operation: "solo.project", run });
      if (!object(view) || view.version !== 1 ||
          view.runId !== run.runId || view.dungeonId !== run.dungeonId ||
          view.revision !== run.revision || view.floorNumber !== run.floorNumber ||
          view.status !== run.status || !object(view.floor) ||
          view.floor.width !== run.floor.width ||
          view.floor.height !== run.floor.height ||
          !Array.isArray(view.floor.rows) ||
          view.floor.rows.length !== run.floor.height ||
          !view.floor.rows.every((row: unknown) => typeof row === "string" &&
            row.length === run.floor.width && /^[?#.>wl]+$/.test(row)) ||
          Object.hasOwn(view.floor, "redSecondaryTerrain") ||
          !object(view.hero) || view.hero.individualId !== run.hero.individualId ||
          !Array.isArray(view.visibleEnemies) || !Array.isArray(view.visibleItems) ||
          !Array.isArray(view.bag) ||
          Object.hasOwn(view, "seed") || Object.hasOwn(view, "traps"))
        throw new Error("explorers-compute-invalid-projection");
      return view as unknown as DungeonClientView;
    },
    async stepSolo(run, action) {
      const result = await request({ operation: "solo.step", run, action });
      if (!object(result) || typeof result.accepted !== "boolean" ||
          !validRun(result.run) ||
          (result.accepted && !Array.isArray(result.events)) ||
          (!result.accepted && typeof result.reason !== "string"))
        throw new Error("explorers-compute-invalid-step");
      if (result.run.runId !== run.runId ||
          result.run.hero.individualId !== run.hero.individualId ||
          result.run.hero.speciesId !== run.hero.speciesId ||
          result.run.revision !==
          run.revision + (result.accepted ? 1 : 0))
        throw new Error("explorers-compute-revision-mismatch");
      return result as unknown as DungeonStepResult;
    },
    async beginCoop(instanceId, seed, stageId, members) {
      const result = requireExpedition(await request({
        operation: "coop.begin", instanceId, seed, stageId, members,
      }));
      if (result.instanceId !== instanceId || result.stageId !== stageId ||
          result.heroes.length !== members.length ||
          !members.every(member => result.heroes.some(hero =>
            hero.playerId === member.playerId &&
            hero.individualId === member.individualId &&
            hero.speciesId === member.speciesId)))
        throw new Error("explorers-compute-expedition-mismatch");
      return result;
    },
    async stepCoop(expedition, playerId, action) {
      const result = await request({ operation: "coop.step", expedition, playerId, action });
      if (!object(result) || typeof result.accepted !== "boolean" ||
          !object(result.expedition) ||
          (result.accepted && !Array.isArray(result.events)) ||
          (!result.accepted && typeof result.reason !== "string"))
        throw new Error("explorers-compute-invalid-coop-step");
      const next = requireExpedition(result.expedition);
      if (next.instanceId !== expedition.instanceId ||
          next.stageId !== expedition.stageId ||
          next.heroes.length !== expedition.heroes.length ||
          !expedition.heroes.every(hero => next.heroes.some(current =>
            current.playerId === hero.playerId &&
            current.individualId === hero.individualId &&
            current.speciesId === hero.speciesId)) ||
          next.dungeon.revision !== expedition.dungeon.revision + (result.accepted ? 1 : 0))
        throw new Error("explorers-compute-coop-revision-mismatch");
      return result as unknown as DungeonCoopStep;
    },
  };
}
