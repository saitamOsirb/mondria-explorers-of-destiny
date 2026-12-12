import type { DungeonRun } from "./types.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import { withDungeonWorldLease, type DungeonWorldLeaseContext } from "./world-lease-coordinator.js";

export interface DungeonResumeRepository {
  /** Must verify current party/PC ownership under the trainer row lock. */
  resume(playerId: number, isResumeActive: () => boolean): Promise<DungeonRun | null>;
}

/**
 * Crash/reconnect recovery for an already-persisted Dungeon run.
 *
 * Server-only: the network exposes no resume mutation yet. World movement
 * remains fenced until the original socket disconnects or the run ends.
 * A missing run releases the temporary world lease; a stolen Pokémon,
 * invalid snapshot or obsolete connection fails closed and releases it.
 */
export class DungeonResumeCoordinator {
  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly repository: DungeonResumeRepository,
  ) {}

  resume(context: DungeonWorldLeaseContext): Promise<DungeonRun | null> {
    return withDungeonWorldLease(
      this.fence, context,
      isActive => this.repository.resume(context.playerId, isActive),
      run => run !== null,
    );
  }
}
