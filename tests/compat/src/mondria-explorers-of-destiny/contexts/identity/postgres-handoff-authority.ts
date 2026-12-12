import type { Pool } from "pg";
import type { ExplorersHandoffClaims } from "../../shared/handoff-ticket.js";
import type { IsChroniclesSessionLive } from "../../shared/chronicles-session.js";
export type { IsChroniclesSessionLive } from "../../shared/chronicles-session.js";



/**
 * Shared PostgreSQL replay protection for all Explorers gateway replicas.
 *
 * A signed ticket is not a session: the identity authority must confirm
 * that the originating authenticated world session still exists.
 */
export class PostgresExplorersHandoffAuthority {
  public constructor(
    private readonly pool: Pool,
    private readonly isChroniclesSessionLive: IsChroniclesSessionLive,
  ) {}

  public async consumeAndAuthorize(claims: ExplorersHandoffClaims): Promise<boolean> {
    const now = Date.now();
    if (claims.expiresAt <= now || claims.issuedAt > now + 5_000 ||
        claims.expiresAt - claims.issuedAt > 45_000) return false;

    // Fail closed if Chronicles cannot verify the actual socket/session.
    if (!await this.isChroniclesSessionLive(claims.playerId, claims.sessionId))
      return false;

    const result = await this.pool.query<{ nonce: string }>(`
INSERT INTO mondria_explorers_handoff_nonces
  (nonce, player_id, session_id, expires_at)
SELECT $1::uuid, $2::bigint, $3::varchar, to_timestamp($4::double precision / 1000.0)
WHERE to_timestamp($4::double precision / 1000.0) > NOW()
ON CONFLICT (nonce) DO NOTHING
RETURNING nonce
`, [claims.nonce, claims.playerId, claims.sessionId, claims.expiresAt]);

    if (result.rowCount !== 1) return false;

    // If the originating socket went away during the DB round-trip, reject.
    return this.isChroniclesSessionLive(claims.playerId, claims.sessionId);
  }

  /** Call periodically from service maintenance; bounded for large databases. */
  public async purgeExpired(limit = 1_000): Promise<number> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10_000)
      throw new RangeError("invalid-purge-limit");
    const result = await this.pool.query(`
DELETE FROM mondria_explorers_handoff_nonces
WHERE nonce IN (
  SELECT nonce FROM mondria_explorers_handoff_nonces
  WHERE expires_at < NOW() - INTERVAL '1 minute'
  ORDER BY expires_at LIMIT $1
)
`, [limit]);
    return result.rowCount ?? 0;
  }
}
