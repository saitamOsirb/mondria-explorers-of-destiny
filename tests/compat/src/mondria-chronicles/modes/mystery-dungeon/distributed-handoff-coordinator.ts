import { signExplorersHandoff } from "../../../shared/explorers-handoff-ticket.js";
import { ServerSessionPhase, type ServerSession } from "../../session/server-session.js";
import type { DungeonWorldActionFence } from "./world-action-fence.js";
import type { PostgresDistributedAdmissionJournal } from "./postgres-distributed-admission-journal.js";
import type { DistributedDungeonAdmissionReconciler } from "./distributed-admission-reconciler.js";

export type DungeonHandoffResult =
  | { readonly status: "accepted"; readonly ticket: string; readonly runId: string }
  | { readonly status: "cancelled"; readonly runId: string }
  | { readonly status: "uncertain"; readonly runId: string };

export interface DungeonHandoffContext {
  readonly playerId: number;
  readonly session: ServerSession;
  readonly isLive: () => boolean;
  readonly isWorldIdle: () => boolean;
  readonly onReserved: () => void;
  readonly syncWorldPlayer: (playerId: number) => Promise<void>;
  /** Atomically detach world presence while keeping this socket as Dungeon owner. */
  readonly onCommittedHandoff: () => void;
  /** Only a Pokémon UUID chosen from the validated world roster. */
  readonly individualId: string;
  /** Server-validated stage; unlocked again inside the locked DB transaction. */
  readonly stageId?: string;
}

/**
 * One-way world → Explorers transition. No public opcode is registered here.
 * The run UUID, seed, species and snapshot are generated INSIDE the same
 * Chronicles transaction that inserts its durable reservation.
 */
export class DistributedDungeonHandoffCoordinator {
  constructor(
    private readonly fence: DungeonWorldActionFence,
    private readonly journal: Pick<PostgresDistributedAdmissionJournal, "prepareGenerated" | "confirm">,
    private readonly admission: Pick<DistributedDungeonAdmissionReconciler, "submit">,
    private readonly handoffSecret: string,
  ) {
    if (handoffSecret.length < 32)
      throw new Error("distributed-handoff-secret-too-short");
  }

  async admit(context: DungeonHandoffContext): Promise<DungeonHandoffResult> {
    const { playerId, session } = context;
    if (!Number.isSafeInteger(playerId) || playerId < 1 ||
        session.playerId !== playerId ||
        !context.isLive() || !context.isWorldIdle())
      throw new Error("distributed-handoff-context-invalid");
    if (!this.fence.reserve(playerId, session))
      throw new Error("distributed-handoff-busy");

    let prepared = false;
    const live = () => context.isLive() && context.isWorldIdle() &&
      this.fence.isOwner(playerId, session) &&
      this.fence.phase(playerId) === "pending";
    try {
      context.onReserved();
      if (!live()) throw new Error("distributed-handoff-session-stale");
      await context.syncWorldPlayer(playerId);
      if (!live()) throw new Error("distributed-handoff-session-stale");

      const record = await this.journal.prepareGenerated(
        playerId, session.attestationId, context.individualId, live, context.stageId,
      );
      if (!record) throw new Error("distributed-handoff-prepare-conflict");
      prepared = true;
      const outcome = await this.admission.submit(record);
      if (outcome.status === "uncertain")
        return { status: "uncertain", runId: record.runId };
      if (!await this.journal.confirm(record, outcome.status))
        return { status: "uncertain", runId: record.runId };
      if (outcome.status === "cancelled") {
        this.fence.release(playerId, session);
        return { status: "cancelled", runId: record.runId };
      }
      if (!live()) return { status: "uncertain", runId: record.runId };
      if (!this.fence.activate(playerId, session))
        return { status: "uncertain", runId: record.runId };
      context.onCommittedHandoff();
      if (session.phase !== ServerSessionPhase.DungeonActive)
        throw new Error("distributed-handoff-world-detach-incomplete");
      return { status: "accepted", runId: record.runId,
        ticket: signExplorersHandoff(this.handoffSecret, playerId, session.attestationId) };
    } catch (error) {
      // An accepted remote run may outlive the initiating socket.
      // Once prepared, the journal + DB ownership guards stay authoritative.
      if (!prepared) this.fence.release(playerId, session);
      throw error;
    }
  }
}
