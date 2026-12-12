import { stepSkyDungeon } from "./engine/engine.js";
import { projectDungeonClientView } from "./engine/client-projection.js";
import { restoreDungeonRun } from "../../../shared/dungeon-run-restore.js";
import { SKY_DUNGEON_ID, SKY_FLOOR_WIDTH, SKY_FLOOR_HEIGHT } from "./engine/layout.js";
import { dungeonStage } from "./engine/stages.js";
import type { DungeonEvent, DungeonRun } from "./engine/types.js";
import type { ExplorersExpeditionCommand } from "./expedition-wire.js";
import type { ExplorersRunOwner, ExplorersRunSnapshot } from "./postgres-run-store.js";

/** Same canonical individual ID format accepted by Chronicles. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ExplorersExpeditionRepository {
  readActive(owner: ExplorersRunOwner): Promise<ExplorersRunSnapshot | null>;
  checkpoint(owner: ExplorersRunOwner, next: DungeonRun, revision: number): Promise<boolean>;
}

export type ExplorersExpeditionReply =
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "state"; readonly view: ReturnType<typeof projectDungeonClientView> | null }
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "turn"; readonly accepted: boolean; readonly reason?: string;
      readonly events: readonly DungeonEvent[];
      readonly view: ReturnType<typeof projectDungeonClientView> }
  | { readonly version: 1; readonly kind: "expedition"; readonly requestId: string;
      readonly action: "rejected"; readonly reason: "STALE" | "READ_ONLY" | "REPLACED" | "NO_ACTIVE_RUN";
      readonly view: ReturnType<typeof projectDungeonClientView> | null };

/** Inspect persisted JSONB only after a full domain restore, never trust its metadata. */
function verifiedRun(snapshot: ExplorersRunSnapshot): DungeonRun {
  const data = snapshot.run;
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("invalid-explorers-checkpoint");
  const run = data as Partial<DungeonRun>;
  return restoreDungeonRun<DungeonRun>({
    run_id: run.runId ?? "", pokemon_individual_id: run.hero?.individualId ?? "",
    revision: snapshot.revision, status: snapshot.status, run_json: data,
  }, {
    floorWidth: SKY_FLOOR_WIDTH,
    floorHeight: SKY_FLOOR_HEIGHT,
    skyDungeonId: SKY_DUNGEON_ID,
    stageFloors: id => dungeonStage(id)?.floors,
    validIndividualId: value => typeof value === "string" && UUID.test(value),
  });
}

/**
 * Domain-owned, direct Explorer turns. This class never accepts a run ID,
 * player ID, RNG seed or Pokémon from a client message. A separate socket
 * authority supplies an authenticated owner and the current-session predicate.
 * The runtime is read-only by default while admission/settlement are gated.
 */
export class ExplorersExpeditionCommandRuntime {
  constructor(
    private readonly runs: ExplorersExpeditionRepository,
    private readonly allowTurns = false,
  ) {}

  async execute(
    owner: ExplorersRunOwner,
    command: ExplorersExpeditionCommand,
    isCurrent: () => boolean | Promise<boolean>,
  ): Promise<ExplorersExpeditionReply> {
    const frame = { version: 1 as const, kind: "expedition" as const,
      requestId: command.requestId };
    if (!await isCurrent())
      return { ...frame, action: "rejected", reason: "REPLACED", view: null };
    const checkpoint = await this.runs.readActive(owner);
    if (!await isCurrent())
      return { ...frame, action: "rejected", reason: "REPLACED", view: null };
    if (!checkpoint) {
      return command.action === "state"
        ? { ...frame, action: "state", view: null }
        : { ...frame, action: "rejected", reason: "NO_ACTIVE_RUN", view: null };
    }
    const run = verifiedRun(checkpoint);
    if (run.status !== "active") throw new Error("invalid-explorers-active-run");
    const view = projectDungeonClientView(run);
    if (command.action === "state") return { ...frame, action: "state", view };
    if (!this.allowTurns)
      return { ...frame, action: "rejected", reason: "READ_ONLY", view };
    if ((command.action === "abandon" ? command.expectedRevision : command.turn.expectedRevision) !== run.revision)
      return { ...frame, action: "rejected", reason: "STALE", view };

    // Abandon is a terminal checkpoint, not a world mutation.
    // It follows the same CAS and private settlement pipeline as every turn.
    const result = command.action === "abandon"
      ? { accepted: true as const, events: [] as const,
          run: { ...run, status: "abandoned" as const, revision: run.revision + 1 } }
      : stepSkyDungeon(run, command.turn);
    if (!result.accepted) {
      return { ...frame, action: "turn", accepted: false, reason: result.reason,
        events: [], view };
    }
    // Validate the full next snapshot before any irreversible write.
    const next = verifiedRun({ run: result.run, revision: result.run.revision,
      status: result.run.status });
    if (next.runId !== run.runId || next.hero.individualId !== run.hero.individualId ||
        next.revision !== run.revision + 1 ||
        next.seed !== run.seed || next.dungeonId !== run.dungeonId ||
        next.totalFloors !== run.totalFloors) throw new Error("explorers-transition-drift");

    if (!await isCurrent())
      return { ...frame, action: "rejected", reason: "REPLACED", view: null };
    const committed = await this.runs.checkpoint(owner, next, run.revision);
    if (!committed) {
      const latest = await this.runs.readActive(owner);
      if (!await isCurrent())
        return { ...frame, action: "rejected", reason: "REPLACED", view: null };
      return { ...frame, action: "rejected", reason: "STALE",
        view: latest ? projectDungeonClientView(verifiedRun(latest)) : null };
    }
    return { ...frame, action: "turn", accepted: true,
      events: result.events, view: projectDungeonClientView(next) };
  }
}
