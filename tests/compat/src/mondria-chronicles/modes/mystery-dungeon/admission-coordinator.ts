import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import type { DungeonRun } from "./types.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import { withDungeonWorldLease, type DungeonWorldLeaseContext } from "./world-lease-coordinator.js";

export interface DungeonAdmissionContext extends DungeonWorldLeaseContext {
  /** Identity validated against actual party / PC ownership, never a slot. */
  readonly individualId: string;
  /** Server-validated, story-unlocked GBA stage. */
  readonly stageId?: string;
}
export interface DungeonAdmissionRepository {
  begin(playerId: number, individualId: string, isActive: () => boolean, stageId?: string): Promise<DungeonRun>;
}

/**
 * Admission orchestrator; intentionally not exposed via the world socket yet.
 *
 * Reserve the world-action lock synchronously, BEFORE the world sync yields.
 * Store.begin then locks the PostgreSQL trainer row, verifies the individual
 * and commits a new run only while the original session still owns the lease.
 * The outer socket fence blocks all unrelated client world commands between
 * these boundaries, including newly added legacy opcodes.
 */
export class DungeonAdmissionCoordinator {
  public constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly repository: DungeonAdmissionRepository,
  ) {}

  public async admit(context: DungeonAdmissionContext): Promise<DungeonRun> {
    if (!validPokemonIndividualId(context.individualId))
      throw new RangeError("invalid-dungeon-pokemon-id");
    return withDungeonWorldLease(
      this.fence, context,
      isActive => context.stageId === undefined
        ? this.repository.begin(context.playerId, context.individualId, isActive)
        : this.repository.begin(context.playerId, context.individualId, isActive, context.stageId),
      () => true,
    );
  }
}
