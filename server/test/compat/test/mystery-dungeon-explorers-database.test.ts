import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import {
  explorersDatabaseUrlFromEnvironment,
  initializeExplorersPersistence,
} from "../src/mondria-explorers-of-destiny/shared/explorers-database.js";

test("Explorers database must be distinct from Chronicles", () => {
  const base = { DB_NAME: "mondria_chronicles" };
  assert.throws(() => explorersDatabaseUrlFromEnvironment(base), /required/);
  assert.throws(() => explorersDatabaseUrlFromEnvironment({
    ...base, MONDRIA_EXPLORERS_DATABASE_URL: "postgresql://localhost/mondria_chronicles",
  }), /distinct/);
  assert.throws(() => explorersDatabaseUrlFromEnvironment({
    DATABASE_URL: "postgresql://localhost/world_custom",
    MONDRIA_EXPLORERS_DATABASE_URL: "postgresql://localhost/world_custom",
  }), /distinct/);
  assert.equal(explorersDatabaseUrlFromEnvironment({
    ...base, MONDRIA_EXPLORERS_DATABASE_URL: "postgresql://localhost/mondria_explorers",
  }), "postgresql://localhost/mondria_explorers");
});

test("isolated Explorers bootstrap never references Chronicles players table", async () => {
  const statements: string[] = [];
  const pool = { query: async (sql: string) => {
    statements.push(sql);
    return { rows: [], rowCount: 0 };
  } } as unknown as Pool;
  await initializeExplorersPersistence(pool);
  assert.equal(statements.length, 5);
  assert.match(statements[0]!, /CREATE TABLE IF NOT EXISTS/);
  assert.match(statements[1]!, /CREATE INDEX IF NOT EXISTS/);
  assert.match(statements[2]!, /CREATE TABLE IF NOT EXISTS mondria_explorers_runs/);
  assert.match(statements[2]!, /run_json JSONB NOT NULL/);
  assert.match(statements[2]!, /owner_session_id VARCHAR\(128\)/);
  assert.match(statements[2]!, /explorers_run_snapshot_consistent/);
  assert.match(statements[3]!, /CREATE UNIQUE INDEX/);
  assert.match(statements[3]!, /WHERE status = 'active'/);
  assert.match(statements[4]!, /CREATE TABLE IF NOT EXISTS mondria_explorers_cancelled_admissions/);
  assert.match(statements[4]!, /run_id UUID PRIMARY KEY/);
  assert.match(statements[4]!, /pokemon_individual_id UUID NOT NULL/);
  assert.ok(statements.every(sql => !sql.includes("REFERENCES")));
});
