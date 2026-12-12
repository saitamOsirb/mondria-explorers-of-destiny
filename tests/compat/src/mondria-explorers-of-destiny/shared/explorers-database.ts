import type { Pool } from "pg";

/**
 * Explorers owns its persistence connection. The identity process must not
 * share a writable game database with its independently deployed service.
 */
export function explorersDatabaseUrlFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): string {
  const raw = environment.MONDRIA_EXPLORERS_DATABASE_URL?.trim();
  if (!raw) throw new Error("MONDRIA_EXPLORERS_DATABASE_URL is required for the Explorers socket.");

  const url = new URL(raw);
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:")
    throw new Error("Explorers requires a PostgreSQL database URL.");
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!name || name.includes("/"))
    throw new Error("Explorers database name is invalid.");

  const chroniclesUrl = environment.DATABASE_URL?.trim();
  const chroniclesName = chroniclesUrl
    ? decodeURIComponent(new URL(chroniclesUrl).pathname.slice(1))
    : environment.DB_NAME?.trim() || "mondria_chronicles";
  if (name === chroniclesName || name === "mondria_chronicles")
    throw new Error("Explorers must use a database distinct from Chronicles.");

  return url.href;
}

/**
 * Dedicated, idempotent schema bootstrap for the Explorers database.
 * There is deliberately no foreign key to Chronicles.players: identities
 * are checked through Chronicles' live-session authority instead.
 */
export async function initializeExplorersPersistence(pool: Pool): Promise<void> {
  await pool.query(`
CREATE TABLE IF NOT EXISTS mondria_explorers_handoff_nonces (
  nonce UUID PRIMARY KEY,
  player_id BIGINT NOT NULL,
  session_id VARCHAR(128) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
  await pool.query(`
CREATE INDEX IF NOT EXISTS idx_mondria_explorers_handoff_expiry
  ON mondria_explorers_handoff_nonces(expires_at)`);
  // This table is not a second writer for existing Chronicles runs.
  // Admission and world Pokémon ownership must move before it is used.
  await pool.query(`
CREATE TABLE IF NOT EXISTS mondria_explorers_runs (
  run_id UUID PRIMARY KEY,
  player_id BIGINT NOT NULL CHECK (player_id > 0),
  owner_session_id VARCHAR(128) NOT NULL CHECK (length(owner_session_id) > 0),
  run_json JSONB NOT NULL,
  revision INTEGER NOT NULL CHECK (revision BETWEEN 0 AND 1999999999),
  status TEXT NOT NULL CHECK (status IN ('active', 'cleared', 'fainted', 'abandoned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT explorers_run_snapshot_consistent CHECK (
    jsonb_typeof(run_json) = 'object'
    AND run_json ->> 'runId' IS NOT NULL
    AND run_json ->> 'runId' = run_id::text
    AND run_json ->> 'revision' IS NOT NULL
    AND run_json ->> 'revision' = revision::text
    AND run_json ->> 'status' IS NOT NULL
    AND run_json ->> 'status' = status
  )
)`);
  await pool.query(`
CREATE UNIQUE INDEX IF NOT EXISTS idx_mondria_explorers_one_active_run
  ON mondria_explorers_runs(player_id) WHERE status = 'active'`);
  // Permanent cancellation tombstones are part of the ownership protocol.
  // Do not purge them while a late admission could be retried.
  await pool.query(`
CREATE TABLE IF NOT EXISTS mondria_explorers_cancelled_admissions (
  run_id UUID PRIMARY KEY,
  player_id BIGINT NOT NULL CHECK (player_id > 0),
  original_session_id VARCHAR(128) NOT NULL,
  pokemon_individual_id UUID NOT NULL,
  cancelled_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`);
}
