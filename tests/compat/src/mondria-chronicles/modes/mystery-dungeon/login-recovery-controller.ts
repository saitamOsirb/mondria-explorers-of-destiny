import { dungeonComputeUnavailable } from "./dungeon-compute-port.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import { DungeonAbandonCoordinator } from "./abandon-coordinator.js";
import { DungeonLoginGate, type DungeonLoginVerdict } from "./login-gate.js";
import { DungeonResumeCoordinator } from "./resume-coordinator.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import type { DungeonAbandonResult, DungeonRun } from "./types.js";
import type { DungeonWorldLeaseContext } from "./world-lease-coordinator.js";

/** Identity must come from a verified account/character selection, not a packet. */
export interface DungeonRecoveryInspection {
  readonly playerId: number;
  readonly session: object;
  readonly isLive: () => boolean;
}

export type DungeonRecoveryChoice = "resume" | "abandon";
export type DungeonRecoveryOutcome =
  | { readonly kind: "resume"; readonly view: DungeonClientView }
  | { readonly kind: "abandon"; readonly result: DungeonAbandonResult };

interface RecoveryTicket {
  readonly playerId: number;
  readonly runId: string;
  readonly revision: number;
  readonly epoch: number;
  resolving: boolean;
}

/**
 * Login-time recovery handshake, still server-only.
 *
 * A verdict belongs to exactly one authenticated character selection, socket
 * identity and inspection epoch. Its run UUID/revision are retained server
 * side: a client choice never supplies those fields. Resolving an older
 * choice, racing a replacement login or changing runs while restoring fails
 * closed. The normal world must NOT be attached until a new successful gate
 * inspection returns allowed:true after an abandon.
 *
 * Resume returns a fog-filtered view while retaining the active Dungeon fence;
 * the caller must hand off that fence to a dedicated Dungeon network runtime
 * or release it on any failed handoff. No live login route calls this yet.
 */
export class DungeonLoginRecoveryController {
  private readonly tickets = new WeakMap<object, RecoveryTicket>();
  private readonly epochs = new WeakMap<object, number>();

  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly gate: DungeonLoginGate,
    private readonly resume: DungeonResumeCoordinator,
    private readonly abandon: DungeonAbandonCoordinator,
    private readonly project: (run: DungeonRun) => Promise<DungeonClientView> =
      dungeonComputeUnavailable,
  ) {}

  /** Invalidate only this socket's unresolved choice (logout/force-login). */
  dismiss(session: object): void {
    this.epochs.set(session, (this.epochs.get(session) ?? 0) + 1);
    this.tickets.delete(session);
    // Connection detach owns release of any already-active expedition lease.
  }

  async inspect(context: DungeonRecoveryInspection): Promise<DungeonLoginVerdict> {
    if (this.fence.isLocked(context.playerId))
      throw new Error("dungeon-recovery-world-busy");
    const epoch = (this.epochs.get(context.session) ?? 0) + 1;
    this.epochs.set(context.session, epoch);
    this.tickets.delete(context.session);
    const current = (): boolean =>
      context.isLive() && this.epochs.get(context.session) === epoch;
    const verdict = await this.gate.inspect(context.playerId, current);
    if (!current()) throw new Error("dungeon-recovery-inspection-stale");
    if (!verdict.allowed) {
      this.tickets.set(context.session, {
        playerId: context.playerId, runId: verdict.runId,
        revision: verdict.revision, epoch, resolving: false,
      });
    }
    return verdict;
  }

  async resolve(
    context: DungeonWorldLeaseContext,
    choice: DungeonRecoveryChoice,
    /** Synchronous handoff: a failed adoption automatically releases the lease. */
    adoptResume?: (view: DungeonClientView) => void,
  ): Promise<DungeonRecoveryOutcome> {
    if (choice !== "resume" && choice !== "abandon")
      throw new RangeError("dungeon-recovery-invalid-choice");
    const ticket = this.tickets.get(context.session);
    if (!ticket || ticket.playerId !== context.playerId)
      throw new Error("dungeon-recovery-inspection-required");
    if (ticket.resolving) throw new Error("dungeon-recovery-choice-busy");
    const current = (): boolean =>
      context.isLive() &&
      this.tickets.get(context.session) === ticket &&
      this.epochs.get(context.session) === ticket.epoch;
    if (!current()) throw new Error("dungeon-recovery-session-stale");
    ticket.resolving = true;
    let retained = false;
    let handedOff = false;
    try {
      if (choice === "abandon") {
        const result = await this.abandon.abandonOnReconnect({
          ...context, runId: ticket.runId, expectedRevision: ticket.revision,
          isLive: current,
        });
        if (!current()) throw new Error("dungeon-recovery-session-stale");
        return { kind: "abandon", result };
      }

      const run = await this.resume.resume({ ...context, isLive: current });
      retained = run !== null;
      if (!current() || !run || run.runId !== ticket.runId ||
          run.revision !== ticket.revision)
        throw new Error("dungeon-recovery-revision-changed");
      // Do not expose seed, hidden tiles, traps or undiscovered enemies.
      const view = await this.project(run);
      if (view.runId !== run.runId || view.revision !== run.revision ||
          view.status !== run.status ||
          view.hero.individualId !== run.hero.individualId)
        throw new Error("dungeon-recovery-projection-drift");
      if (!current()) throw new Error("dungeon-recovery-session-stale");
      // Claim the lease inside the recovery operation, before declaring the
      // handshake successful. An adoption error must not strand the trainer.
      adoptResume?.(view);
      if (!current()) throw new Error("dungeon-recovery-session-stale");
      handedOff = true;
      return { kind: "resume", view };
    } finally {
      if (this.tickets.get(context.session) === ticket)
        this.tickets.delete(context.session);
      // A failed projection/handoff must not leave a player quarantined.
      // The successful resume keeps the lease for the Dungeon runtime.
      if (choice === "resume" && retained && !handedOff)
        this.fence.release(context.playerId, context.session);
    }
  }
}
