import type { Pool } from "pg";
import { restoreRun, progressStats } from "./postgres-dungeon-store.js";
import type { DungeonRun } from "./types.js";
import type { ExplorersRunSnapshot } from "../../../shared/explorers-run-snapshot.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type DistributedSettlementOutcome =
  "settled" | "already-settled" | "not-terminal" | "not-accepted";

/**
 * Validate a trusted *internal* checkpoint against its original Chronicle
 * reservation. Browser messages must never call this path.
 */
export function validateDistributedTerminalSnapshot(
  first: DungeonRun, checkpoint: ExplorersRunSnapshot, runId: string,
  pokemonId: string,
): DungeonRun | null {
  if (!UUID.test(runId) || !UUID.test(pokemonId) ||
      !checkpoint || typeof checkpoint !== "object" ||
      !Number.isSafeInteger(checkpoint.revision) ||
      !["cleared", "fainted", "abandoned"].includes(checkpoint.status))
    return null;
  const last = restoreRun({
    run_id: runId, pokemon_individual_id: pokemonId,
    run_json: checkpoint.run, revision: checkpoint.revision,
    status: checkpoint.status,
  });
  if (first.runId !== last.runId || first.hero.individualId !== last.hero.individualId ||
      first.hero.speciesId !== last.hero.speciesId ||
      first.seed !== last.seed || first.dungeonId !== last.dungeonId ||
      first.totalFloors !== last.totalFloors ||
      first.status !== "active" || first.revision !== 0 ||
      last.revision < 1 || last.turn < first.turn ||
      last.hero.dungeonLevel < first.hero.dungeonLevel ||
      last.hero.dungeonExperience < first.hero.dungeonExperience)
    throw new Error("distributed-settlement-checkpoint-drift");
  return last;
}

/**
 * World-only atomic settlement. The caller must obtain the checkpoint via
 * authenticated, service-token-protected Explorers IPC with exact owner and
 * original session ID; no public WebSocket uses this class.
 *
 * Only Dungeon-specific progress is copied. No world Pokémon HP, inventory,
 * experience, money or rewards can be granted by this method.
 */
export class PostgresDistributedTerminalSettlement {
  constructor(private readonly pool: Pick<Pool, "connect">) {}

  async settle(input: {
    readonly playerId: number;
    readonly runId: string;
    readonly originalSessionId: string;
    readonly checkpoint: ExplorersRunSnapshot;
  }): Promise<DistributedSettlementOutcome> {
    if (!Number.isSafeInteger(input.playerId) || input.playerId < 1 ||
        !UUID.test(input.runId) || input.originalSessionId.length < 8 ||
        input.originalSessionId.length > 128)
      throw new RangeError("invalid-distributed-settlement-owner");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Trainer row is always locked first, matching all admission and roster
      // mutations. The journal lock then serializes duplicate workers.
      const owner = await client.query(
        "SELECT id FROM players WHERE id=$1::bigint FOR UPDATE", [input.playerId]);
      if (owner.rows.length !== 1)
        throw new Error("distributed-settlement-owner-missing");
      const selected = await client.query<{
        phase: string; pokemon_individual_id: string; run_json: DungeonRun;
      }>(`
SELECT phase, pokemon_individual_id, run_json
FROM dungeon_distributed_admissions
WHERE run_id=$1::uuid AND player_id=$2::bigint
  AND original_session_id=$3::varchar FOR UPDATE
`, [input.runId, input.playerId, input.originalSessionId]);
      const record = selected.rows[0];
      if (!record) return await this.finishNoop(client, "not-accepted");
      if (record.phase === "settled")
        return await this.finishNoop(client, "already-settled");
      if (record.phase !== "accepted")
        return await this.finishNoop(client, "not-accepted");
      const original = restoreRun({
        run_id: input.runId, pokemon_individual_id: record.pokemon_individual_id,
        revision: 0, status: "active", run_json: record.run_json,
      });
      const terminal = validateDistributedTerminalSnapshot(
        original, input.checkpoint, input.runId, record.pokemon_individual_id,
      );
      if (!terminal) return await this.finishNoop(client, "not-terminal");
      const progress = await client.query<{
        owner_player_id: number | string; dungeon_level: number;
        dungeon_experience: number;
      }>(`
SELECT owner_player_id, dungeon_level, dungeon_experience
FROM dungeon_pokemon_progress
WHERE pokemon_individual_id=$1::uuid FOR UPDATE
`, [record.pokemon_individual_id]);
      const saved = progress.rows[0];
      if (!saved || Number(saved.owner_player_id) !== input.playerId ||
          saved.dungeon_level !== original.hero.dungeonLevel ||
          saved.dungeon_experience !== original.hero.dungeonExperience)
        throw new Error("distributed-settlement-progress-stale");

      // Insert terminal run, progress and journal transition together.
      // One global run UUID plus the journal row lock give exactly-once effects.
      const inserted = await client.query(`
INSERT INTO dungeon_runs
 (run_id,player_id,pokemon_individual_id,run_json,revision,status)
VALUES ($1::uuid,$2::bigint,$3::uuid,$4::jsonb,$5::integer,$6::varchar)
ON CONFLICT DO NOTHING RETURNING run_id
`, [input.runId, input.playerId, record.pokemon_individual_id,
        JSON.stringify(terminal), terminal.revision, terminal.status]);
      if (inserted.rowCount !== 1)
        throw new Error("distributed-settlement-run-conflict");
      const applied = await client.query(`
UPDATE dungeon_pokemon_progress
SET dungeon_level=$3, dungeon_experience=$4, stats_json=$5::jsonb,
    revision=revision+1, updated_at=NOW()
WHERE pokemon_individual_id=$1::uuid AND owner_player_id=$2::bigint
`, [record.pokemon_individual_id, input.playerId,
        terminal.hero.dungeonLevel, terminal.hero.dungeonExperience,
        progressStats(terminal.hero)]);
      if (applied.rowCount !== 1)
        throw new Error("distributed-settlement-progress-conflict");
      const finished = await client.query(`
UPDATE dungeon_distributed_admissions
SET phase='settled', updated_at=NOW()
WHERE run_id=$1::uuid AND player_id=$2::bigint
  AND original_session_id=$3::varchar AND phase='accepted'
RETURNING run_id
`, [input.runId, input.playerId, input.originalSessionId]);
      if (finished.rowCount !== 1)
        throw new Error("distributed-settlement-phase-conflict");
      await client.query("COMMIT");
      return "settled";
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* Preserve root cause. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  private async finishNoop(
    client: { query: (sql: string) => Promise<unknown> },
    result: Exclude<DistributedSettlementOutcome, "settled">,
  ): Promise<DistributedSettlementOutcome> {
    await client.query("COMMIT");
    return result;
  }
}
