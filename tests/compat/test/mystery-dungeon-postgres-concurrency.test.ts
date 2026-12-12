import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Pool } from "pg";
import { PostgresMysteryDungeonStore } from "../src/mondria-chronicles/modes/mystery-dungeon/postgres-dungeon-store.js";
import { assertDungeonSnapshotOwnership } from "../src/mondria-chronicles/modes/mystery-dungeon/ownership-save-guard.js";

import { localDungeonCompute } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/local-compute.js";

const POKEMON_A = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const POKEMON_B = "c61caeb5-5d7d-43a9-a052-f0a13d3f0eba";

/**
 * Opt-in real PostgreSQL concurrency fixture.
 *
 * Use a dedicated, disposable test DB via DUNGEON_TEST_DATABASE_URL.
 * Never uses public/player tables. A random schema is created and only that
 * exact schema is removed in finally. No production game process is started.
 */
test("Mystery Dungeon PostgreSQL: concurrent begin/turn, rollback and reconnect",
  { skip: !process.env.DUNGEON_TEST_DATABASE_URL }, async () => {
    const pool = new Pool({
      connectionString: process.env.DUNGEON_TEST_DATABASE_URL,
      max: 5,
    });
    const schema = "md_it_" + randomUUID().replace(/-/g, "");
    const sqlSchema = '"' + schema + '"';
    const admin = await pool.connect().catch(async error => {
      await pool.end();
      throw error;
    });
    let created = false;
    try {
      await admin.query(`CREATE SCHEMA ${sqlSchema}`);
      created = true;
      await admin.query(`SET search_path TO ${sqlSchema}`);
      await admin.query("CREATE TABLE players (id BIGINT PRIMARY KEY)");
      await admin.query(`CREATE TABLE player_party (
        player_id BIGINT NOT NULL REFERENCES players(id),
        individual_id UUID NOT NULL, pokedex_number INTEGER NOT NULL
      )`);
      await admin.query(`CREATE TABLE captured_pokemon (
        player_id BIGINT NOT NULL REFERENCES players(id),
        individual_id UUID NOT NULL, pokedex_number INTEGER NOT NULL
      )`);
      const migration = await readFile(
        new URL("../migrations/029_mystery_dungeon_persistence.sql", import.meta.url),
        "utf8",
      );
      await admin.query(migration);
      const abandonMigration = await readFile(
        new URL("../migrations/031_mystery_dungeon_abandon.sql", import.meta.url),
        "utf8",
      );
      await admin.query(abandonMigration);
      await admin.query(await readFile(
        new URL("../migrations/037_mystery_dungeon_coop_instances.sql", import.meta.url), "utf8",
      ));
      await admin.query(await readFile(
        new URL("../migrations/038_mystery_dungeon_starters.sql", import.meta.url), "utf8",
      ));
      await admin.query(await readFile(
        new URL("../migrations/039_mystery_dungeon_starter_nickname.sql", import.meta.url), "utf8",
      ));
      await admin.query("INSERT INTO players(id) VALUES (12),(13)");
      await admin.query(
        "INSERT INTO player_party(player_id,individual_id,pokedex_number) VALUES (12,$1,25),(13,$2,133)",
        [POKEMON_A, POKEMON_B],
      );

      // Each checkout has its own search_path; PostgreSQL row locks, not a
      // singleton JS mock, serialize commands across pool clients.
      const scoped = {
        connect: async () => {
          const client = await pool.connect();
          try {
            await client.query(`SET search_path TO ${sqlSchema}`);
            return client;
          } catch (error) {
            client.release();
            throw error;
          }
        },
      } as unknown as Pick<Pool, "connect">;
      const storeA = new PostgresMysteryDungeonStore(scoped, localDungeonCompute);
      const storeB = new PostgresMysteryDungeonStore(scoped, localDungeonCompute);

      const begins = await Promise.allSettled([
        storeA.begin(12, POKEMON_A, () => true),
        storeB.begin(12, POKEMON_A, () => true),
      ]);
      assert.equal(begins.filter(result => result.status === "fulfilled").length, 1);
      assert.equal(begins.filter(result => result.status === "rejected").length, 1);
      const winner = begins.find(result => result.status === "fulfilled");
      assert.ok(winner && winner.status === "fulfilled");
      const original = winner.value;
      const active = await admin.query(
        "SELECT COUNT(*)::integer AS total FROM dungeon_runs WHERE player_id=12 AND status='active'",
      );
      assert.equal(active.rows[0]?.total, 1, "partial unique index prohibits a second active run");

      const turns = await Promise.all([
        storeA.advance(12, original.runId, { type: "wait", expectedRevision: 0 }, () => true),
        storeB.advance(12, original.runId, { type: "wait", expectedRevision: 0 }, () => true),
      ]);
      assert.equal(turns.filter(turn => turn.accepted).length, 1);
      assert.equal(turns.filter(turn => !turn.accepted && turn.reason === "stale").length, 1);
      const revision = await admin.query(
        "SELECT revision FROM dungeon_runs WHERE run_id=$1", [original.runId],
      );
      const progress = await admin.query(
        "SELECT revision FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1",
        [POKEMON_A],
      );
      assert.equal(revision.rows[0]?.revision, 1);
      assert.equal(progress.rows[0]?.revision, 1);

      let checks = 0;
      await assert.rejects(
        storeA.advance(12, original.runId, { type: "wait", expectedRevision: 1 },
          () => ++checks < 5),
        /dungeon-turn-session-stale/,
      );
      assert.equal(checks, 5, "abort after both UPDATE statements but before COMMIT");
      const afterRollback = await admin.query(
        "SELECT revision FROM dungeon_runs WHERE run_id=$1", [original.runId],
      );
      const progressAfterRollback = await admin.query(
        "SELECT revision FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1",
        [POKEMON_A],
      );
      assert.equal(afterRollback.rows[0]?.revision, 1);
      assert.equal(progressAfterRollback.rows[0]?.revision, 1);

      // A disconnect after a successful begin leaves a durable run. The
      // replacement process may resume it but cannot create a duplicate.
      const resumed = await storeB.resume(12, () => true);
      assert.equal(resumed?.runId, original.runId);
      assert.equal(resumed?.revision, 1);
      await assert.rejects(
        storeB.begin(12, POKEMON_A, () => true),
        /dungeon-run-already-active/,
      );
      const world = await admin.query(
        "SELECT player_id,pokedex_number FROM player_party WHERE individual_id=$1",
        [POKEMON_A],
      );
      assert.deepEqual(world.rows.map(row => Number(row.player_id)), [12]);
      assert.equal(world.rows[0]?.pokedex_number, 25);

      // Voluntary exit is a status/revision change only. Lost recovery sockets
      // cannot commit it, and replays never alter Pokémon or reward data.
      checks = 0;
      await assert.rejects(
        storeA.abandon(12, original.runId, 1, () => ++checks < 5),
        /dungeon-abandon-session-stale/,
      );
      assert.equal(checks, 5);
      const stillPlaying = await admin.query(
        "SELECT status,revision FROM dungeon_runs WHERE run_id=$1", [original.runId],
      );
      assert.equal(stillPlaying.rows[0]?.status, "active");
      assert.equal(stillPlaying.rows[0]?.revision, 1);
      const ended = await storeB.abandon(12, original.runId, 1, () => true);
      assert.equal(ended.status, "abandoned");
      assert.equal(ended.revision, 2);
      assert.equal(ended.alreadyAbandoned, false);
      assert.equal((await storeA.abandon(12, original.runId, 1, () => true)).alreadyAbandoned, true);
      assert.equal(await storeB.resume(12, () => true), null);
      const persistedExit = await admin.query(
        "SELECT status,revision,run_json->>'status' AS json_status, " +
        "(run_json->>'revision')::integer AS json_revision FROM dungeon_runs WHERE run_id=$1",
        [original.runId],
      );
      assert.deepEqual(persistedExit.rows[0], {
        status: "abandoned", revision: 2, json_status: "abandoned", json_revision: 2,
      });
      const progressAfterExit = await admin.query(
        "SELECT revision FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1",
        [POKEMON_A],
      );
      assert.equal(progressAfterExit.rows[0]?.revision, 1,
        "abandonment cannot give EXP, loot or world Pokémon progress");

      const alternative = "33333333-3333-4333-8333-333333333333";
      await admin.query(
        "INSERT INTO player_party(player_id,individual_id,pokedex_number) VALUES (12,$1,4)",
        [alternative],
      );
      await assert.rejects(
        storeA.begin(12, alternative, () => true), /dungeon-starter-already-chosen/,
      );
      const newRun = await storeA.begin(12, POKEMON_A, () => true);
      assert.ok(newRun.hero.dungeonLevel >= 1);
      assert.notEqual(newRun.runId, original.runId);
      await assert.rejects(
        storeB.abandon(12, original.runId, 2, () => true),
        /dungeon-run-not-active/,
      );
      assert.equal((await storeB.resume(12, () => true))?.runId, newRun.runId);

      // A missing socket during the final COMMIT boundary rolls back the
      // entire second trainer admission, including progress INSERT.
      checks = 0;
      await assert.rejects(
        storeA.begin(13, POKEMON_B, () => ++checks < 5),
        /dungeon-admission-session-stale/,
      );
      assert.equal(checks, 5);
      const abandoned = await admin.query(
        "SELECT COUNT(*)::integer AS total FROM dungeon_runs WHERE player_id=13",
      );
      const abandonedProgress = await admin.query(
        "SELECT COUNT(*)::integer AS total FROM dungeon_pokemon_progress WHERE pokemon_individual_id=$1",
        [POKEMON_B],
      );
      assert.equal(abandoned.rows[0]?.total, 0);
      assert.equal(abandonedProgress.rows[0]?.total, 0);

      // Ownership snapshot checks forbid silently transferring a Pokémon
      // whose Dungeon EXP belongs to the original trainer.
      await admin.query("BEGIN");
      try {
        await admin.query(
          "UPDATE player_party SET player_id=13 WHERE individual_id=$1",
          [POKEMON_A],
        );
        await assert.rejects(
          assertDungeonSnapshotOwnership(admin, 12, [], []),
          /dungeon-pokemon-ownership-transfer-blocked/,
        );
      } finally {
        await admin.query("ROLLBACK");
      }
      const originalOwner = await admin.query(
        "SELECT player_id FROM player_party WHERE individual_id=$1",
        [POKEMON_A],
      );
      assert.equal(Number(originalOwner.rows[0]?.player_id), 12);
    } finally {
      try {
        if (created) {
          await admin.query("RESET search_path");
          await admin.query(`DROP SCHEMA ${sqlSchema} CASCADE`);
        }
      } finally {
        admin.release();
        await pool.end();
      }
    }
  });
