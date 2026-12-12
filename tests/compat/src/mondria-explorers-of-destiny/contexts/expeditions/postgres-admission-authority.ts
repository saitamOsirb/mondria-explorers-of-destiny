import type { Pool } from "pg";
import {
  admissionSnapshotMatches, verifyExplorersAdmission,
} from "../../shared/admission-permit.js";
import type { IsChroniclesSessionLive } from "../../shared/chronicles-session.js";
import { verifyExplorersCancellation } from "../../shared/admission-cancellation.js";
import { PostgresExplorersRunStore } from "./postgres-run-store.js";

/**
 * The internal recipient of a future Chronicles-approved admission.
 *
 * The public browser socket cannot invoke this class. A permit only proves
 * that Chronicles signed an exact snapshot; world ownership must be locked
 * durably before Chronicle-side issuance is ever activated.
 */
export class PostgresExplorersAdmissionAuthority {
  constructor(
    private readonly pool: Pick<Pool, "connect">,
    private readonly secret: string,
    private readonly isChroniclesSessionLive: IsChroniclesSessionLive,
  ) {}

  /**
   * The run's UUID and one-active-run uniqueness make successful acceptance
   * single-use without another nonce table. The source session must still be
   * live at entry and immediately before the transaction commits.
   */
  async accept(permit: string, snapshot: unknown): Promise<boolean> {
    const claims = verifyExplorersAdmission(this.secret, permit);
    if (!claims || !admissionSnapshotMatches(claims, snapshot)) return false;
    if (!await this.isChroniclesSessionLive(claims.playerId, claims.sessionId))
      return false;

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      if (!await this.isChroniclesSessionLive(claims.playerId, claims.sessionId)) {
        await client.query("ROLLBACK");
        return false;
      }
      // Serialize admission with cancellation, even across service workers.
      // Hash collisions only over-serialize; they never grant permissions.
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1::text, 78112))",
        [claims.runId],
      );
      const cancelled = await client.query(`
SELECT 1 FROM mondria_explorers_cancelled_admissions
WHERE run_id = $1::uuid LIMIT 1
`, [claims.runId]);
      if (cancelled.rows.length !== 0) {
        await client.query("ROLLBACK");
        return false;
      }
      const runs = new PostgresExplorersRunStore(client);
      const created = await runs.create({
        playerId: claims.playerId, sessionId: claims.sessionId,
      }, snapshot);
      if (!created || !await this.isChroniclesSessionLive(
        claims.playerId, claims.sessionId,
      )) {
        await client.query("ROLLBACK");
        return false;
      }
      await client.query("COMMIT");
      return true;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Preserve original failure. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Post-expiry negative proof. The same per-run advisory transaction lock
   * prevents a pending accept() from committing after this tombstone.
   * Existing checkpoints always win; they must be ACKed, not cancelled.
   */
  async cancelIfUnadmitted(cancellationToken: string): Promise<boolean> {
    const claims = verifyExplorersCancellation(this.secret, cancellationToken);
    if (!claims) return false;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1::text, 78112))",
        [claims.runId],
      );
      const checkpoint = await client.query(`
SELECT run_id FROM mondria_explorers_runs WHERE run_id = $1::uuid LIMIT 1
`, [claims.runId]);
      if (checkpoint.rows.length !== 0) {
        await client.query("ROLLBACK");
        return false;
      }
      await client.query(`
INSERT INTO mondria_explorers_cancelled_admissions
  (run_id, player_id, original_session_id, pokemon_individual_id)
VALUES ($1::uuid, $2::bigint, $3::varchar, $4::uuid)
ON CONFLICT (run_id) DO NOTHING
`, [claims.runId, claims.playerId, claims.sessionId, claims.pokemonIndividualId]);
      const confirmed = await client.query<{
        player_id: string | number; original_session_id: string;
        pokemon_individual_id: string;
      }>(`
SELECT player_id, original_session_id, pokemon_individual_id
FROM mondria_explorers_cancelled_admissions WHERE run_id = $1::uuid
`, [claims.runId]);
      const row = confirmed.rows[0];
      if (!row || Number(row.player_id) !== claims.playerId ||
          row.original_session_id !== claims.sessionId ||
          row.pokemon_individual_id !== claims.pokemonIndividualId) {
        await client.query("ROLLBACK");
        return false;
      }
      await client.query("COMMIT");
      return true;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Keep original failure. */ }
      throw error;
    } finally {
      client.release();
    }
  }
}
