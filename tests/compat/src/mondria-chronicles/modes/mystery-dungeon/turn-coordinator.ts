import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import type { DungeonAction, DungeonStepResult } from "./types.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";

export interface DungeonTurnContext {
  /** Bound to one authenticated world socket, never read from a packet. */
  readonly playerId: number;
  readonly session: object;
  readonly runId: string;
  readonly action: DungeonAction;
  readonly isLive: () => boolean;
}

export interface DungeonTurnRepository {
  advance(
    playerId: number, runId: string, action: DungeonAction,
    isTurnActive: () => boolean,
  ): Promise<DungeonStepResult>;
}

/**
 * Server-only turn coordinator. No socket route is registered yet.
 *
 * A terminal turn releases only the original session's world lease.
 * PostgreSQL checks the same lease before COMMIT; a duplicate/stale revision
 * cannot apply two moves, while an abandoned connection cannot commit one.
 */
export class DungeonTurnCoordinator {
  public constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly repository: DungeonTurnRepository,
  ) {}

  public async advance(context: DungeonTurnContext): Promise<DungeonStepResult> {
    if (!validPokemonIndividualId(context.runId))
      throw new RangeError("invalid-dungeon-run-id");
    const active = (): boolean =>
      context.isLive() &&
      this.fence.isOwner(context.playerId, context.session) &&
      this.fence.phase(context.playerId) === "active";
    if (!active()) throw new Error("dungeon-turn-session-stale");

    const result = await this.repository.advance(
      context.playerId, context.runId, context.action, active,
    );

    // A successful final turn commits Dungeon-only progress before the world
    // lease is released; a stale session cannot unlock its replacement.
    if (result.accepted && result.run.status !== "active")
      this.fence.release(context.playerId, context.session);
    return result;
  }
}
