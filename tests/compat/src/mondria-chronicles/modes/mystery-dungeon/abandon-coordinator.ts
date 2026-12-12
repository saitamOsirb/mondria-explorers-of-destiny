import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import type { DungeonAbandonResult } from "./types.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import { withDungeonWorldLease, type DungeonWorldLeaseContext } from "./world-lease-coordinator.js";

export interface DungeonAbandonRepository {
  abandon(
    playerId: number, runId: string, expectedRevision: number,
    isAbandonActive: () => boolean,
  ): Promise<DungeonAbandonResult>;
}

/** Server-derived session identity: never accept the player ID from a packet. */
export interface DungeonAbandonContext {
  readonly playerId: number;
  readonly session: object;
  readonly runId: string;
  readonly expectedRevision: number;
  readonly isLive: () => boolean;
}

export interface DungeonRecoveryAbandonContext
  extends DungeonAbandonContext, DungeonWorldLeaseContext {}

function validateAbandon(context: DungeonAbandonContext): void {
  if (!validPokemonIndividualId(context.runId))
    throw new RangeError("invalid-dungeon-run-id");
  if (!Number.isSafeInteger(context.expectedRevision) ||
      context.expectedRevision < 0 || context.expectedRevision >= 2_000_000_000)
    throw new RangeError("invalid-dungeon-revision");
}

/**
 * One exit policy for an active Dungeon socket and login-time recovery.
 *
 * Both paths require a live, session-specific world lease. The repository
 * validates it under PostgreSQL locks and again immediately before COMMIT.
 * Recovery reserves a pending lease across the world-save boundary and always
 * releases it on success; an active expedition releases its existing lease.
 * No client-facing mutation opcode is installed until the login gate is wired.
 */
export class DungeonAbandonCoordinator {
  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly repository: DungeonAbandonRepository,
  ) {}

  async abandonActive(context: DungeonAbandonContext): Promise<DungeonAbandonResult> {
    validateAbandon(context);
    const isActive = (): boolean =>
      context.isLive() &&
      this.fence.isOwner(context.playerId, context.session) &&
      this.fence.phase(context.playerId) === "active";
    if (!isActive()) throw new Error("dungeon-abandon-session-stale");
    const result = await this.repository.abandon(
      context.playerId, context.runId, context.expectedRevision, isActive,
    );
    // A replaced socket can never release a newer owner's world reservation.
    this.fence.release(context.playerId, context.session);
    return result;
  }

  async abandonOnReconnect(
    context: DungeonRecoveryAbandonContext,
  ): Promise<DungeonAbandonResult> {
    validateAbandon(context);
    return withDungeonWorldLease(
      this.fence, context,
      isActive => this.repository.abandon(
        context.playerId, context.runId, context.expectedRevision, isActive,
      ),
      () => false,
    );
  }
}
