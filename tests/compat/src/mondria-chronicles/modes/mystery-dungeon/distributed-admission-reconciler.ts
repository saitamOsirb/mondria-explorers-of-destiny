import type { ExplorersInternalClient } from "./explorers-internal-client.js";

/** Exact identities are taken from a committed Chronicles admission journal. */
export interface DistributedAdmissionRecord {
  readonly playerId: number;
  readonly sessionId: string;
  readonly runId: string;
  readonly permit: string;
  readonly snapshot: object;
  readonly cancellationToken: string;
  readonly permitExpiresAt: number;
}

export type DistributedAdmissionOutcome =
  | { readonly status: "accepted" }
  | { readonly status: "cancelled" }
  | { readonly status: "uncertain" };

export const ADMISSION_CANCEL_GRACE_MS = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION = /^[A-Za-z0-9._:-]{8,128}$/;

function validRecord(row: DistributedAdmissionRecord): void {
  if (!Number.isSafeInteger(row.playerId) || row.playerId < 1 ||
      !SESSION.test(row.sessionId) || !UUID.test(row.runId) ||
      !Number.isSafeInteger(row.permitExpiresAt) ||
      typeof row.permit !== "string" || row.permit.length < 1 ||
      typeof row.cancellationToken !== "string" || row.cancellationToken.length < 1 ||
      !row.snapshot || typeof row.snapshot !== "object" || Array.isArray(row.snapshot))
    throw new Error("invalid-distributed-admission-record");
}

function booleanField(value: unknown, field: "exists" | "accepted" | "cancelled"): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      typeof (value as Record<string, unknown>)[field] !== "boolean")
    throw new Error("invalid-explorers-admission-reply");
  return (value as Record<string, boolean>)[field]!;
}

/**
 * Safely resolves a potentially lost admission ACK. No mutation of the world
 * Pokémon is done here: the caller MUST retain its durable ownership lease
 * while status remains uncertain or accepted.
 *
 * A negative checkpoint lookup alone is NEVER proof that a delayed admit
 * cannot commit. Only a post-expiry tombstone from Explorers may authorize
 * the caller to roll back the world-side prepared reservation.
 */
export class DistributedDungeonAdmissionReconciler {
  constructor(private readonly remote: Pick<ExplorersInternalClient, "request">) {}

  async status(row: DistributedAdmissionRecord): Promise<DistributedAdmissionOutcome> {
    validRecord(row);
    try {
      const result = await this.remote.request("checkpoint.status", {
        playerId: row.playerId, sessionId: row.sessionId, runId: row.runId,
      });
      return booleanField(result, "exists") ? { status: "accepted" } : { status: "uncertain" };
    } catch {
      return { status: "uncertain" };
    }
  }

  /** Call once per prepared admission. Never automatically repeat after timeout. */
  async submit(row: DistributedAdmissionRecord): Promise<DistributedAdmissionOutcome> {
    validRecord(row);
    try {
      const result = await this.remote.request("expedition.admit", {
        permit: row.permit, snapshot: row.snapshot,
      });
      // Even a refusal can mean an earlier acceptance of this same run.
      // Read the durable checkpoint rather than guessing from a response.
      booleanField(result, "accepted");
    } catch {
      // Lost ACK or unavailable recipient: checkpoint reconciliation below.
    }
    return this.status(row);
  }

  /**
   * Called by a journal-driven recovery worker after permit expiry + grace.
   * Never releases ownership on a timeout, absent checkpoint or ambiguous 409.
   */
  async cancelExpired(
    row: DistributedAdmissionRecord, now = Date.now(),
  ): Promise<DistributedAdmissionOutcome> {
    validRecord(row);
    const seen = await this.status(row);
    if (seen.status === "accepted") return seen;
    if (!Number.isSafeInteger(now) ||
        now < row.permitExpiresAt + ADMISSION_CANCEL_GRACE_MS)
      return { status: "uncertain" };
    try {
      const result = await this.remote.request("expedition.cancel-unadmitted", {
        cancellationToken: row.cancellationToken,
      });
      if (booleanField(result, "cancelled")) return { status: "cancelled" };
    } catch {
      // Never assume a network exception means the remote run is absent.
    }
    return this.status(row);
  }
}
