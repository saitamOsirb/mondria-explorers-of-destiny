import { DungeonAbandonCoordinator, type DungeonAbandonRepository } from "./abandon-coordinator.js";
import { DungeonActiveSessionCoordinator, type DungeonSocketIdentity } from "./active-session-coordinator.js";
import { dungeonComputeUnavailable } from "./dungeon-compute-port.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import type { DungeonRun } from "./types.js";
import { decodeDungeonActiveCommand, type DungeonActiveCommand } from "./active-command-protocol.js";
import { dungeonGameErrorFrame, dungeonGameReplyFrame, dungeonGameSessionFrame } from "./active-event-protocol.js";
import { DungeonAdmissionCoordinator, type DungeonAdmissionRepository } from "./admission-coordinator.js";
import { DungeonTurnCoordinator, type DungeonTurnRepository } from "./turn-coordinator.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import type { DungeonWorldLeaseContext } from "./world-lease-coordinator.js";

export interface DungeonLiveRepository
  extends DungeonAdmissionRepository, DungeonTurnRepository, DungeonAbandonRepository {
  projectView?(run: DungeonRun): Promise<DungeonClientView>;
}

export interface DungeonLiveSocketContext extends DungeonWorldLeaseContext {
  /** All identity and liveness fields come from the authenticated server socket. */
  readonly session: object;
  readonly playerId: number;
  /** Synchronous post-commit world cleanup, socket retained for Dungeon only. */
  readonly onCommittedStart: () => void;
  /** A committed run must never leave a usable world socket after handoff failure. */
  readonly abortCommittedStart: () => void;
}

export type DungeonLiveSend = (payload: Uint8Array) => void;

/**
 * Socket-level Dungeon gameplay ingress. No world entity may act during
 * its active fence; the existing coordinators own transaction semantics.
 *
 * This controller does not implement or bypass authentication: its caller
 * MUST bind the context to a live, currently owned WebSocket and gate its
 * registration behind the server rollout flag. No packet contains a player
 * or run ID. The same outer session is reused only while it still owns the
 * world-action lease.
 */
export class DungeonLiveCommandController {
  private readonly admission: DungeonAdmissionCoordinator;
  private readonly active: DungeonActiveSessionCoordinator;
  /** A completed run cannot fall through to world opcodes on its old socket. */
  private readonly finished = new Map<number, object>();
  private readonly projectInitial: (run: DungeonRun) => Promise<DungeonClientView>;

  constructor(
    private readonly fence: DungeonWorldActionFence,
    repository: DungeonLiveRepository,
    projectFallback: (run: DungeonRun) => Promise<DungeonClientView> = dungeonComputeUnavailable,
  ) {
    this.projectInitial = repository.projectView?.bind(repository) ?? projectFallback;
    this.admission = new DungeonAdmissionCoordinator(fence, repository);
    this.active = new DungeonActiveSessionCoordinator(
      fence,
      new DungeonTurnCoordinator(fence, repository),
      new DungeonAbandonCoordinator(fence, repository),
      this.projectInitial,
    );
  }

  /**
   * Returns false for other Dungeon commands (roster/recovery); malformed
   * start/turn/abandon commands cannot trigger any database mutation.
   */
  accept(
    raw: string, context: DungeonLiveSocketContext, send: DungeonLiveSend,
  ): boolean {
    const command = decodeDungeonActiveCommand(raw);
    if (!command) return false;
    void this.process(command, context, send).catch((error: unknown) => {
      // Do not echo PostgreSQL, authentication or internal runtime exceptions.
      if (!context.isLive()) return;
      const code = error instanceof Error && (
        error.message === "dungeon-world-busy" ||
        error.message === "dungeon-admission-busy"
      ) ? "WORLD_BUSY" : error instanceof Error &&
        error.message === "dungeon-stage-locked" ? "STORY_LOCKED" : "UNAVAILABLE";
      // Log only the operation and classified reason, never the Pokémon ID,
      // SQL text, session token or private exception payload.
      console.warn("[explorers] dungeon command failed", {
        operation: command.kind,
        reason: code,
        diagnostic: error instanceof Error ? error.name : "UnknownError",
      });
      const frame = dungeonGameErrorFrame(command.requestId, code);
      if (frame) {
        try { send(frame); } catch { /* Disconnect cleanup owns the fence. */ }
      }
    });
    return true;
  }

  private async process(
    command: DungeonActiveCommand,
    context: DungeonLiveSocketContext,
    send: DungeonLiveSend,
  ): Promise<void> {
    if (!context.isLive()) return;
    if (this.hasFinishedSession(context.playerId, context.session))
      throw new Error("dungeon-finished-session-requires-logout");
    if (command.kind === "start") {
      const run = await this.admission.admit({
        ...context, individualId: command.individualId,
        stageId: command.stageId ?? "tiny-woods",
      });
      // A successful BEGIN has committed. The active lease MUST be adopted
      // and the result sent on the very same socket, or released on failure.
      try {
        if (!context.isLive()) throw new Error("dungeon-start-socket-stale");
        // PostgreSQL already committed. Remove the overworld actor before
        // registering Dungeon ownership or delivering its first view.
        context.onCommittedStart();
        if (!context.isLive()) throw new Error("dungeon-start-handoff-stale");
        const view = this.active.adopt(context,
          await this.projectInitial(run));
        const frame = dungeonGameSessionFrame(view, command.requestId);
        if (!frame || !context.isLive())
          throw new Error("dungeon-start-session-frame-unavailable");
        send(frame);
      } catch (error) {
        this.active.disconnect(context);
        this.fence.release(context.playerId, context.session);
        // A durable run may exist even when projection/transport fails. Close
        // the original socket; the next login must use the recovery gate.
        context.abortCommittedStart();
        throw error;
      }
      return;
    }

    try {
      const result = command.kind === "turn"
        ? await this.active.turn(context, command.action)
        : await this.active.abandon(context, command.expectedRevision);
      // Mark the socket BEFORE sending a terminal reply, since the active
      // coordinator already released the lease on committed completion.
      if (context.isLive() && result.kind !== "rejected" && result.closed)
        this.finished.set(context.playerId, context.session);
      if (!context.isLive()) return;
      const frame = dungeonGameReplyFrame(command.requestId, command.kind, result);
      if (!frame) throw new Error("dungeon-reply-frame-unavailable");
      send(frame);
    } finally {
      // A commit may release the fence before a later projection or socket
      // failure. Fail closed, including if the client never receives a reply.
      if (context.isLive() && !this.fence.isOwner(context.playerId, context.session))
        this.finished.set(context.playerId, context.session);
    }
  }

  /** Synchronous ownership handoff from a pre-world recovery ticket. */
  adoptRecovered(context: DungeonSocketIdentity, view: DungeonClientView): void {
    this.active.adopt(context, view);
  }

  /** Prevent a finished Dungeon socket from performing overworld actions. */
  hasFinishedSession(playerId: number, session: object): boolean {
    return this.finished.get(playerId) === session;
  }

  /** Logout/force-login cannot unlock a replacement socket's active run. */
  disconnect(playerId: number, session: object): boolean {
    if (this.hasFinishedSession(playerId, session)) this.finished.delete(playerId);
    return this.active.disconnect({
      playerId, session, isLive: () => false,
    });
  }
}
