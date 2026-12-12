import type { Pool } from "pg";
import type { DungeonRun, DungeonStatus } from "./engine/types.js";
import { validateExplorersRunOwner } from "./expedition-owner.js";
import type { ExplorersRunOwner } from "./expedition-owner.js";
import { validateExplorersCheckpoint } from "./expedition-checkpoint.js";
export type { ExplorersRunOwner } from "./expedition-owner.js";

import type { ExplorersRunSnapshot } from "../../../shared/explorers-run-snapshot.js";
export type { ExplorersRunSnapshot } from "../../../shared/explorers-run-snapshot.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/**
 * Prepared persistence boundary for future Explorer-owned solo expeditions.
 *
 * Never called by the existing Chronicles turn path: crossing databases
 * requires a separately verified world Pokémon admission and ownership lease.
 * This store performs single-writer CAS and never issues world rewards.
 */
export class PostgresExplorersRunStore {
  public constructor(private readonly pool: Pick<Pool, "query">) {}

  /** Only call after Chronicles has atomically authorized admission. */
  public async create(owner: ExplorersRunOwner, run: DungeonRun): Promise<boolean> {
    validateExplorersRunOwner(owner);
    validateExplorersCheckpoint(run);
    if (run.status !== "active" || run.revision !== 0)
      throw new RangeError("explorers-run-must-start-active");
    const result = await this.pool.query(`
INSERT INTO mondria_explorers_runs
  (run_id, player_id, owner_session_id, run_json, revision, status)
VALUES ($1::uuid, $2::bigint, $3::varchar, $4::jsonb, $5::integer, $6::text)
ON CONFLICT DO NOTHING
RETURNING run_id
`, [run.runId, owner.playerId, owner.sessionId, JSON.stringify(run), 0, "active"]);
    return result.rowCount === 1;
  }

  /**
   * Identity is checked in the WHERE clause even for reads. A decoded
   * JSONB payload must pass the domain restore validator before gameplay.
   */
  public async read(
    owner: ExplorersRunOwner, runId: string,
  ): Promise<ExplorersRunSnapshot | null> {
    validateExplorersRunOwner(owner);
    if (!UUID.test(runId)) throw new RangeError("invalid-explorers-run-id");
    const result = await this.pool.query<{
      run_json: unknown; revision: number; status: DungeonStatus;
    }>(`
SELECT run_json, revision, status FROM mondria_explorers_runs
WHERE run_id = $1::uuid AND player_id = $2::bigint
  AND owner_session_id = $3::varchar
`, [runId, owner.playerId, owner.sessionId]);
    const row = result.rows[0];
    if (!row) return null;
    return { run: row.run_json, revision: row.revision, status: row.status };
  }

  /**
   * Resolve the only active run using authenticated claims, never a browser
   * runId. Finished runs remain available only through the private checkpoint
   * reader used by Chronicle's settlement worker.
   */
  public async readActive(owner: ExplorersRunOwner): Promise<ExplorersRunSnapshot | null> {
    validateExplorersRunOwner(owner);
    const result = await this.pool.query<{
      run_json: unknown; revision: number; status: DungeonStatus;
    }>(`
SELECT run_json, revision, status FROM mondria_explorers_runs
WHERE player_id = $1::bigint AND owner_session_id = $2::varchar
  AND status = 'active'
LIMIT 1
`, [owner.playerId, owner.sessionId]);
    const row = result.rows[0];
    return row
      ? { run: row.run_json, revision: row.revision, status: row.status }
      : null;
  }

  /**
   * Exactly one revision per accepted turn. Stale, replaced-session, finished
   * and duplicate submissions cannot mutate the checkpoint. The engine must
   * calculate and validate `next` on the server before this call.
   */
  public async checkpoint(
    owner: ExplorersRunOwner, next: DungeonRun, expectedRevision: number,
  ): Promise<boolean> {
    validateExplorersRunOwner(owner);
    validateExplorersCheckpoint(next);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
        expectedRevision >= 1_999_999_999 ||
        next.revision !== expectedRevision + 1)
      throw new RangeError("invalid-explorers-run-transition");
    const result = await this.pool.query(`
UPDATE mondria_explorers_runs
SET run_json = $4::jsonb, revision = $5::integer,
    status = $6::text, updated_at = NOW()
WHERE run_id = $1::uuid AND player_id = $2::bigint
  AND owner_session_id = $3::varchar
  AND revision = $7::integer AND status = 'active'
  AND run_json ->> 'dungeonId' = $8::text
  AND run_json ->> 'seed' = $9::text
  AND run_json ->> 'totalFloors' = $10::text
  AND run_json -> 'hero' ->> 'individualId' = $11::text
RETURNING revision
`, [next.runId, owner.playerId, owner.sessionId,
      JSON.stringify(next), next.revision, next.status, expectedRevision,
      next.dungeonId, String(next.seed), String(next.totalFloors),
      next.hero.individualId]);
    return result.rowCount === 1;
  }
}
