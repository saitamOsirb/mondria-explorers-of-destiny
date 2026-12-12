import { validPokemonIndividualId } from "../../world/pokemon-individual-id.js";
import { DungeonAbandonCoordinator } from "./abandon-coordinator.js";
import { dungeonComputeUnavailable } from "./dungeon-compute-port.js";
import type { DungeonClientView } from "../../../shared/dungeon-client-view.js";
import { DungeonWorldActionFence } from "./world-action-fence.js";
import type { DungeonTurnCoordinator } from "./turn-coordinator.js";
import type { DungeonAction, DungeonAbandonResult, DungeonEvent,
  DungeonRun, DungeonStepResult } from "./types.js";

export interface DungeonSocketIdentity {
  readonly playerId: number;
  /** An opaque, connection-owned object. Not a client-provided identifier. */
  readonly session: object;
  readonly isLive: () => boolean;
}

type StepReason = Extract<DungeonStepResult, { readonly accepted: false }>["reason"];
type DungeonRejectReason = "BUSY" | "STALE";

export type DungeonActiveReply =
  | { readonly kind: "rejected"; readonly reason: DungeonRejectReason;
      readonly view: DungeonClientView }
  | { readonly kind: "turn"; readonly accepted: boolean;
      readonly reason?: StepReason; readonly view: DungeonClientView;
      readonly events: readonly DungeonEvent[]; readonly closed: boolean }
  | { readonly kind: "abandon"; readonly result: DungeonAbandonResult;
      readonly closed: true };

interface DungeonActiveState {
  readonly playerId: number;
  readonly session: object;
  readonly isLive: () => boolean;
  readonly runId: string;
  view: DungeonClientView;
  busy: boolean;
}

/**
 * Server-side dedicated Dungeon session. No main-world player is attached.
 *
 * The run identity comes only from an already verified admit/resume result,
 * never the command packet. One socket and its active world-action fence own
 * the run. PostgreSQL serializes accepted turns under the trainer row lock;
 * an obsolete socket fails the transaction callback and cannot clear a new
 * owner's lease on disconnect/force-login.
 *
 * This coordinator deliberately does NOT register a public opcode: the
 * pre-world login and separate Dungeon rendering runtime must be rolled out
 * together, or a recovering player could be stranded without an exit UI.
 */
export class DungeonActiveSessionCoordinator {
  private readonly sessions = new Map<number, DungeonActiveState>();

  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly turns: Pick<DungeonTurnCoordinator, "advance">,
    private readonly exits: DungeonAbandonCoordinator,
    private readonly project: (run: DungeonRun) => Promise<DungeonClientView> =
      dungeonComputeUnavailable,
    private readonly projectInitial?: (run: DungeonRun) => DungeonClientView,
  ) {}

  private current(
    context: DungeonSocketIdentity, state: DungeonActiveState,
  ): boolean {
    return this.sessions.get(context.playerId) === state &&
      state.playerId === context.playerId &&
      state.session === context.session &&
      context.isLive() && state.isLive() &&
      this.fence.isOwner(context.playerId, context.session) &&
      this.fence.phase(context.playerId) === "active";
  }

  private owned(context: DungeonSocketIdentity): DungeonActiveState {
    const state = this.sessions.get(context.playerId);
    if (!state || !this.current(context, state))
      throw new Error("dungeon-active-session-stale");
    return state;
  }

  /**
   * Adopt the active lease AFTER an authorized admission or recovery.
   * Both server-run and fog-filtered recovered views are accepted, but only
   * when the same session already owns an active reservation.
   */
  adopt(
    context: DungeonSocketIdentity, source: DungeonRun | DungeonClientView,
  ): DungeonClientView {
    if (!Number.isSafeInteger(context.playerId) || context.playerId < 1 ||
        !validPokemonIndividualId(source.runId) ||
        !Number.isSafeInteger(source.revision) || source.revision < 0 ||
        source.revision >= 2_000_000_000 || source.status !== "active" ||
        !context.isLive() ||
        !this.fence.isOwner(context.playerId, context.session) ||
        this.fence.phase(context.playerId) !== "active")
      throw new Error("dungeon-active-handoff-invalid");
    const previous = this.sessions.get(context.playerId);
    // An already-committed exit may have released its lease before its
    // response continuation runs. Do not let that stale in-memory record
    // block a newer, legitimately reserved socket.
    if (previous && !this.fence.isOwner(context.playerId, previous.session))
      this.sessions.delete(context.playerId);
    if (this.sessions.has(context.playerId))
      throw new Error("dungeon-active-handoff-invalid");
    const view = "seed" in source ? this.projectInitial?.(source) : source;
    if (!view) throw new Error("explorers-compute-unavailable");
    this.sessions.set(context.playerId, {
      playerId: context.playerId,
      session: context.session,
      isLive: context.isLive,
      runId: source.runId,
      view,
      busy: false,
    });
    return view;
  }

  /** Re-send a snapshot without inspecting or revealing internal floor state. */
  view(context: DungeonSocketIdentity): DungeonClientView {
    return this.owned(context).view;
  }

  /** Never queue concurrent turns or accept a stale client revision. */
  async turn(
    context: DungeonSocketIdentity, action: DungeonAction,
  ): Promise<DungeonActiveReply> {
    const state = this.owned(context);
    if (state.busy) return { kind: "rejected", reason: "BUSY", view: state.view };
    if (action.expectedRevision !== state.view.revision)
      return { kind: "rejected", reason: "STALE", view: state.view };
    state.busy = true;
    try {
      const step = await this.turns.advance({
        ...context, runId: state.runId, action,
        isLive: () => this.current(context, state),
      });
      const terminal = step.accepted && step.run.status !== "active";
      // TurnCoordinator already released the fence on a committed final turn.
      // The old socket may receive that result only if no successor now owns
      // the same player's reservation.
      if (terminal
        ? this.sessions.get(context.playerId) !== state ||
          !context.isLive() || !state.isLive() ||
          this.fence.isLocked(context.playerId)
        : !this.current(context, state))
        throw new Error("dungeon-active-session-stale");
      // A different DB process or corrupted store cannot silently replace
      // the run or advance two revisions under one client turn.
      const nextRevision = state.view.revision + (step.accepted ? 1 : 0);
      if (step.run.runId !== state.runId ||
          step.run.revision !== nextRevision ||
          (step.run.status !== "active" && !step.accepted)) {
        this.disconnect(context);
        throw new Error("dungeon-active-revision-drift");
      }
      let view: DungeonClientView;
      try { view = await this.project(step.run); }
      catch (error) {
        this.disconnect(context);
        throw error;
      }
      // Projection may cross the private WS and outlive the original socket.
      // Never emit a stale owner's result or overwrite a replacement's state.
      if (terminal
        ? this.sessions.get(context.playerId) !== state ||
          !context.isLive() || !state.isLive() ||
          this.fence.isLocked(context.playerId)
        : !this.current(context, state))
        throw new Error("dungeon-active-session-stale");
      if (view.runId !== step.run.runId || view.revision !== step.run.revision ||
          view.status !== step.run.status ||
          view.hero.individualId !== step.run.hero.individualId) {
        this.disconnect(context);
        throw new Error("dungeon-active-projection-drift");
      }
      state.view = view;
      const closed = step.run.status !== "active";
      if (closed) this.disconnect(context);
      return step.accepted
        ? { kind: "turn", accepted: true, view, events: step.events, closed }
        : { kind: "turn", accepted: false, reason: step.reason,
            view, events: [], closed: false };
    } finally {
      state.busy = false;
    }
  }

  /** Close without rewards, using only the server-owned run and exact CAS. */
  async abandon(
    context: DungeonSocketIdentity, expectedRevision: number,
  ): Promise<DungeonActiveReply> {
    const state = this.owned(context);
    if (state.busy) return { kind: "rejected", reason: "BUSY", view: state.view };
    if (state.view.revision !== expectedRevision)
      return { kind: "rejected", reason: "STALE", view: state.view };
    state.busy = true;
    try {
      const result = await this.exits.abandonActive({
        ...context, runId: state.runId, expectedRevision,
        isLive: () => this.current(context, state),
      });
      // AbandonCoordinator releases the reservation after a committed exit.
      // The original session must still be present, but cannot require the
      // released reservation to validate its already-committed response.
      if (this.sessions.get(context.playerId) !== state ||
          !context.isLive() || !state.isLive() ||
          this.fence.isLocked(context.playerId))
        throw new Error("dungeon-active-session-stale");
      if (result.runId !== state.runId ||
          result.revision !== expectedRevision + 1 ||
          result.status !== "abandoned") {
        this.sessions.delete(context.playerId);
        throw new Error("dungeon-active-abandon-result-invalid");
      }
      this.sessions.delete(context.playerId);
      return { kind: "abandon", result, closed: true };
    } finally {
      state.busy = false;
    }
  }

  /** Idempotent ownership-checked cleanup for logout, disconnect and replacement. */
  disconnect(context: DungeonSocketIdentity): boolean {
    const state = this.sessions.get(context.playerId);
    if (!state || state.session !== context.session) return false;
    this.sessions.delete(context.playerId);
    this.fence.release(context.playerId, context.session);
    return true;
  }
}
