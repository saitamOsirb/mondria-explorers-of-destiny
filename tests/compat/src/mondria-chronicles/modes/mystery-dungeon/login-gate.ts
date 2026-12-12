import type { DungeonRun } from "./types.js";

export interface DungeonLoginGateRepository {
  /** Read-only; checks durable Pokémon ownership under the trainer row lock. */
  resume(playerId: number, isSessionCurrent: () => boolean): Promise<DungeonRun | null>;
}

export type DungeonLoginVerdict =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: "ACTIVE_DUNGEON";
      readonly runId: string; readonly revision: number };

/**
 * Read-only character-entry gate for future persistent Dungeon networking.
 *
 * Caller MUST check the verdict before attaching the character to the world.
 * Not wired into production login until players can actually resume or
 * cancel an old expedition; otherwise valid accounts could be stranded.
 */
export class DungeonLoginGate {
  constructor(private readonly repository: DungeonLoginGateRepository) {}

  async inspect(
    playerId: number,
    isSessionCurrent: () => boolean,
  ): Promise<DungeonLoginVerdict> {
    if (!Number.isSafeInteger(playerId) || playerId < 1)
      throw new RangeError("invalid-dungeon-owner");
    if (!isSessionCurrent()) throw new Error("dungeon-login-session-stale");
    // The repository checks the callback again after row locks and before
    // returning. Do not trust an orphaned async result after force-login.
    const run = await this.repository.resume(playerId, isSessionCurrent);
    if (!isSessionCurrent()) throw new Error("dungeon-login-session-stale");
    return run === null ? { allowed: true } :
      { allowed: false, reason: "ACTIVE_DUNGEON",
        runId: run.runId, revision: run.revision };
  }
}
