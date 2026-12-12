import type { DungeonLiveCommandController } from "./live-command-controller.js";
import type { DungeonWorldActionFence } from "./world-action-fence.js";

/**
 * Revoke a pre-world recovery socket after its ticket/epoch was invalidated.
 * A pending database continuation must lose its lease immediately, even
 * though the session has no authenticated world playerId yet.
 *
 * Both cleanup operations compare the exact socket identity: a late detach
 * from the old connection cannot release the successor's Dungeon reservation.
 */
export function releaseDungeonRecoverySocketLease(
  fence: Pick<DungeonWorldActionFence, "release">,
  live: Pick<DungeonLiveCommandController, "disconnect"> | null,
  playerId: number,
  session: object,
): void {
  live?.disconnect(playerId, session);
  fence.release(playerId, session);
}
