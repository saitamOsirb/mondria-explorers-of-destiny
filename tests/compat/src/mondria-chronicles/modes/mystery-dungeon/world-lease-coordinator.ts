import { DungeonWorldActionFence } from "./world-action-fence.js";

/** Shared authenticated world boundary for admission and crash recovery. */
export interface DungeonWorldLeaseContext {
  readonly playerId: number;
  readonly session: object;
  readonly isLive: () => boolean;
  readonly isWorldIdle: () => boolean;
  readonly onReserved: () => void;
  readonly syncWorldPlayer: (playerId: number) => Promise<void>;
}

/**
 * Holds the world fence across the asynchronous save + PostgreSQL boundary.
 * The server's immutable session identity is the lease token. A null/no-run
 * recovery may elect to release the temporary lease without activating it.
 */
export async function withDungeonWorldLease<T>(
  fence: DungeonWorldActionFence,
  context: DungeonWorldLeaseContext,
  load: (isLeaseActive: () => boolean) => Promise<T>,
  retainLease: (result: T) => boolean,
): Promise<T> {
  if (!context.isWorldIdle()) throw new Error("dungeon-world-busy");
  if (!fence.reserve(context.playerId, context.session))
    throw new Error("dungeon-admission-busy");

  const isLeaseActive = (): boolean =>
    context.isLive() && context.isWorldIdle() &&
    fence.isOwner(context.playerId, context.session) &&
    fence.phase(context.playerId) === "pending";

  try {
    context.onReserved();
    if (!isLeaseActive()) throw new Error("dungeon-admission-session-stale");
    await context.syncWorldPlayer(context.playerId);
    if (!isLeaseActive()) throw new Error("dungeon-admission-session-stale");

    const result = await load(isLeaseActive);
    if (!isLeaseActive()) throw new Error("dungeon-admission-session-stale");
    if (retainLease(result)) {
      if (!fence.activate(context.playerId, context.session))
        throw new Error("dungeon-admission-session-stale");
    } else {
      // No persisted active run: return control to the normal world.
      fence.release(context.playerId, context.session);
    }
    return result;
  } catch (error) {
    // A replaced connection can never release its successor's lease.
    fence.release(context.playerId, context.session);
    throw error;
  }
}
