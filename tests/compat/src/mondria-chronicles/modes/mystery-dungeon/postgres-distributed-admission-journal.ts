import type { Pool, PoolClient } from "pg";
import { signExplorersCancellation } from "../../../shared/explorers-admission-cancellation.js";
import type { DungeonRun } from "./types.js";
import type { PostgresMysteryDungeonStore } from "./postgres-dungeon-store.js";
import {
  admissionSnapshotMatches, signExplorersAdmission, verifyExplorersAdmission, EXPLORERS_ADMISSION_TTL_MS,
} from "../../../shared/explorers-admission-permit.js";
import type { DistributedAdmissionRecord } from "./distributed-admission-reconciler.js";

/**
 * Durable world-side journal. It is deliberately NOT an alternative Pokémon
 * inventory: all ownership and world progression remain in Chronicles.
 */
export class PostgresDistributedAdmissionJournal {
  constructor(
    private readonly pool: Pick<Pool, "connect" | "query">,
    private readonly admissionSecret: string,
    private readonly ownership: Pick<PostgresMysteryDungeonStore, "validateDistributedAdmissionOwnership" | "buildInitialRunForDistributedAdmission">,
  ) {}

  /**
   * Caller must own the authenticated world fence. The injected validator
   * must check the selected Pokémon, party/PC uniqueness, trade and active
   * dungeon/coop state using THIS transaction after the trainer-row lock.
   */
  async prepare(
    record: DistributedAdmissionRecord,
    isLeaseActive: () => boolean,
  ): Promise<boolean> {
    const claims = verifyExplorersAdmission(this.admissionSecret, record.permit);
    if (!claims || !admissionSnapshotMatches(claims, record.snapshot) ||
        claims.playerId !== record.playerId ||
        claims.sessionId !== record.sessionId ||
        claims.runId !== record.runId ||
        claims.expiresAt !== record.permitExpiresAt)
      throw new Error("invalid-distributed-admission-permit");
    if (!isLeaseActive()) throw new Error("distributed-admission-session-stale");

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const owner = await client.query(
        "SELECT id FROM players WHERE id = $1::bigint FOR UPDATE",
        [record.playerId],
      );
      if (owner.rows.length !== 1 || !isLeaseActive())
        throw new Error("distributed-admission-owner-stale");
      await this.ownership.validateDistributedAdmissionOwnership(
        client, record.playerId, claims.pokemonIndividualId,
      );
      if (!isLeaseActive()) throw new Error("distributed-admission-session-stale");
      const inserted = await this.insertRecord(client, record, claims.pokemonIndividualId);
      if (inserted.rowCount !== 1 || !isLeaseActive()) {
        await client.query("ROLLBACK");
        return false;
      }
      await client.query("COMMIT");
      return true;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Keep original cause. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  private async insertRecord(
    client: PoolClient, record: DistributedAdmissionRecord, pokemonId: string,
  ): Promise<{ rowCount: number | null }> {
    return client.query(`
INSERT INTO dungeon_distributed_admissions
 (run_id, player_id, pokemon_individual_id, original_session_id,
  run_json, admission_permit, cancellation_token, permit_expires_at)
VALUES ($1::uuid, $2::bigint, $3::uuid, $4::varchar, $5::jsonb,
        $6::text, $7::text, to_timestamp($8::double precision / 1000.0))
ON CONFLICT DO NOTHING
RETURNING run_id
`, [record.runId, record.playerId, pokemonId, record.sessionId,
      JSON.stringify(record.snapshot), record.permit,
      record.cancellationToken, record.permitExpiresAt]);
  }

  /**
   * Authoritative path: build run AND reserve it under the same trainer lock,
   * with no browser-supplied seed, run UUID, species or snapshot.
   */
  async prepareGenerated(
    playerId: number, sessionId: string, individualId: string,
    isLeaseActive: () => boolean, stageId?: string,
  ): Promise<DistributedAdmissionRecord | null> {
    if (!isLeaseActive()) throw new Error("distributed-admission-session-stale");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const owner = await client.query(
        "SELECT id FROM players WHERE id = $1::bigint FOR UPDATE", [playerId],
      );
      if (owner.rows.length !== 1 || !isLeaseActive())
        throw new Error("distributed-admission-owner-stale");
      const snapshot = await this.ownership.buildInitialRunForDistributedAdmission(
        client, playerId, individualId, isLeaseActive, stageId,
      );
      if (!isLeaseActive()) throw new Error("distributed-admission-session-stale");
      const now = Date.now();
      const permitExpiresAt = now + EXPLORERS_ADMISSION_TTL_MS;
      const record: DistributedAdmissionRecord = {
        playerId, sessionId, runId: snapshot.runId, snapshot,
        permit: signExplorersAdmission(
          this.admissionSecret, playerId, sessionId, snapshot, now,
        ),
        cancellationToken: signExplorersCancellation(this.admissionSecret, {
          playerId, sessionId, runId: snapshot.runId,
          pokemonIndividualId: snapshot.hero.individualId,
          permitExpiresAt: new Date(permitExpiresAt),
        }),
        permitExpiresAt,
      };
      const inserted = await this.insertRecord(client, record, individualId);
      if (inserted.rowCount !== 1 || !isLeaseActive()) {
        await client.query("ROLLBACK");
        return null;
      }
      await client.query("COMMIT");
      return record;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Preserve original cause. */ }
      throw error;
    } finally { client.release(); }
  }

  /** Pre-world login gate: no character can reattach while an expedition owns it. */
  async hasUnresolvedForPlayer(playerId: number): Promise<boolean> {
    if (!Number.isSafeInteger(playerId) || playerId < 1)
      throw new RangeError("invalid-distributed-owner");
    const result = await this.pool.query(`
SELECT 1 FROM dungeon_distributed_admissions
WHERE player_id=$1::bigint AND phase IN ('prepared','accepted')
LIMIT 1
`, [playerId]);
    return result.rows.length !== 0;
  }

  /** Recovery scans only unresolved rows; tokens never appear in public APIs. */
  async pending(limit = 100): Promise<DistributedAdmissionRecord[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000)
      throw new RangeError("invalid-distributed-admission-limit");
    const rows = await this.pool.query<{
      player_id: string | number; original_session_id: string;
      run_id: string; run_json: DungeonRun; admission_permit: string;
      cancellation_token: string; permit_expires_at_ms: string | number;
    }>(`
SELECT player_id, original_session_id, run_id, run_json,
       admission_permit, cancellation_token,
       (EXTRACT(EPOCH FROM permit_expires_at) * 1000)::bigint AS permit_expires_at_ms
FROM dungeon_distributed_admissions
WHERE phase = 'prepared'
ORDER BY created_at, run_id
LIMIT $1
`, [limit]);
    return rows.rows.map(row => ({
      playerId: Number(row.player_id), sessionId: row.original_session_id,
      runId: row.run_id, snapshot: row.run_json,
      permit: row.admission_permit, cancellationToken: row.cancellation_token,
      permitExpiresAt: Number(row.permit_expires_at_ms),
    }));
  }

  /** CAS state transitions: a cancelled run can never become accepted. */
  async confirm(
    record: Pick<DistributedAdmissionRecord, "runId" | "playerId" | "sessionId">,
    outcome: "accepted" | "cancelled",
  ): Promise<boolean> {
    const result = await this.pool.query(`
UPDATE dungeon_distributed_admissions
SET phase = $4::varchar, updated_at = NOW()
WHERE run_id = $1::uuid AND player_id = $2::bigint
  AND original_session_id = $3::varchar AND phase = 'prepared'
RETURNING run_id
`, [record.runId, record.playerId, record.sessionId, outcome]);
    if (result.rowCount === 1) return true;
    const current = await this.pool.query<{ phase: string }>(`
SELECT phase FROM dungeon_distributed_admissions
WHERE run_id = $1::uuid AND player_id = $2::bigint
  AND original_session_id = $3::varchar
`, [record.runId, record.playerId, record.sessionId]);
    return current.rows[0]?.phase === outcome;
  }

  /** Only the current authenticated Chronicles session can recover its accepted run. */
  async acceptedBySession(playerId: number, sessionId: string): Promise<{ readonly runId: string } | null> {
    if (!Number.isSafeInteger(playerId) || playerId <= 0 ||
        !/^[a-zA-Z0-9._:-]{8,128}$/.test(sessionId))
      throw new Error("invalid-distributed-reconnect-identity");
    const result = await this.pool.query<{ run_id: string }>(`
SELECT run_id FROM dungeon_distributed_admissions
WHERE player_id = $1::bigint AND original_session_id = $2::varchar
  AND phase = 'accepted'
ORDER BY updated_at DESC LIMIT 2
`, [playerId, sessionId]);
    // Ambiguous active ownership must fail closed; never guess a run.
    return result.rows.length === 1 ? { runId: result.rows[0]!.run_id } : null;
  }

  /**
   * Reconciliation queue for accepted runs; never expose permits or tokens.
   * Terminal snapshots are fetched from Explorers through private IPC.
   */
  async accepted(limit = 50): Promise<readonly {
    readonly playerId: number; readonly sessionId: string; readonly runId: string;
  }[]> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000)
      throw new RangeError("invalid-distributed-settlement-limit");
    const rows = await this.pool.query<{
      player_id: number | string; original_session_id: string; run_id: string;
    }>(`
SELECT player_id, original_session_id, run_id
FROM dungeon_distributed_admissions
WHERE phase = 'accepted'
ORDER BY updated_at, run_id
LIMIT $1
`, [limit]);
    return rows.rows.map(row => ({
      playerId: Number(row.player_id), sessionId: row.original_session_id,
      runId: row.run_id,
    }));
  }

  /**
   * Legacy status-only shortcut is deliberately disabled: changing phase
   * without writing the terminal run and progression would silently lose
   * rewards and release ownership. Use PostgresDistributedTerminalSettlement.
   */
  async markSettled(_runId: string, _playerId: number): Promise<never> {
    throw new Error("distributed-settlement-requires-atomic-terminal-commit");
  }
}
