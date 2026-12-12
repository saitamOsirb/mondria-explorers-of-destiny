import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Pool } from "pg";
import { PostgresMysteryDungeonStore } from
  "../src/mondria-chronicles/modes/mystery-dungeon/postgres-dungeon-store.js";

/**
 * Opt-in disposable PostgreSQL regression test. This never touches live
 * tables, and only drops its own randomly named schema after the test.
 */
import { localDungeonCompute } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/local-compute.js";

test("three-member dungeon snapshots use atomic revisions and isolate concurrent teams",
  { skip: !process.env.DUNGEON_TEST_DATABASE_URL }, async () => {
  const pool = new Pool({
    connectionString: process.env.DUNGEON_TEST_DATABASE_URL, max: 6,
  });
  const schema = "md_coop_" + randomUUID().replace(/-/g, "");
  const quoted = '"' + schema + '"';
  const admin = await pool.connect();
  let created = false;
  try {
    await admin.query("CREATE SCHEMA " + quoted);
    created = true;
    await admin.query("SET search_path TO " + quoted);
    await admin.query("CREATE TABLE players (id BIGINT PRIMARY KEY)");
    await admin.query("CREATE TABLE player_party (" +
      "player_id BIGINT NOT NULL REFERENCES players(id)," +
      "individual_id UUID NOT NULL,pokedex_number INTEGER NOT NULL)");
    await admin.query("CREATE TABLE captured_pokemon (" +
      "player_id BIGINT NOT NULL REFERENCES players(id)," +
      "individual_id UUID NOT NULL,pokedex_number INTEGER NOT NULL)");
    for (const migration of [
      "029_mystery_dungeon_persistence.sql",
      "031_mystery_dungeon_abandon.sql",
      "037_mystery_dungeon_coop_instances.sql",
      "038_mystery_dungeon_starters.sql",
      "039_mystery_dungeon_starter_nickname.sql",
    ]) {
      await admin.query(await readFile(
        new URL("../migrations/" + migration, import.meta.url), "utf8",
      ));
    }
    const ids = [1, 2, 3, 4, 5, 6];
    const pokemon = ids.map(() => randomUUID());
    for (let i = 0; i < ids.length; i++) {
      await admin.query("INSERT INTO players(id) VALUES ($1)", [ids[i]]);
      await admin.query(
        "INSERT INTO dungeon_starters(player_id,pokemon_individual_id) VALUES ($1,$2)",
        [ids[i], pokemon[i]],
      );
      await admin.query(
        "INSERT INTO player_party(player_id,individual_id,pokedex_number) " +
        "VALUES ($1,$2,$3)", [ids[i], pokemon[i], [25,1,4][i % 3]],
      );
    }
    const scoped = {
      connect: async () => {
        const client = await pool.connect();
        try {
          await client.query("SET search_path TO " + quoted);
          return client;
        } catch (error) {
          client.release();
          throw error;
        }
      },
    };
    const storeA = new PostgresMysteryDungeonStore(scoped, localDungeonCompute);
    const storeB = new PostgresMysteryDungeonStore(scoped, localDungeonCompute);
    const ticket = (offset, seed) => ({
      instanceId: randomUUID(),
      stageId: "tiny-woods", seed,
      members: ids.slice(offset, offset + 3).map((playerId, i) => ({
        playerId, individualId: pokemon[offset + i],
      })),
    });
    const firstTicket = ticket(0, 1111);
    const secondTicket = ticket(3, 2222);
    const [a, b] = await Promise.all([
      storeA.beginCoop(firstTicket, () => true),
      storeB.beginCoop(secondTicket, () => true),
    ]);
    assert.equal(a.heroes.length, 3);
    assert.equal(b.heroes.length, 3);
    assert.notEqual(a.instanceId, b.instanceId);
    assert.notEqual(a.dungeon.seed, b.dungeon.seed);
    assert.equal((await storeB.resumeCoop(2, () => true))?.instanceId, a.instanceId);
    assert.equal((await storeA.resumeCoop(5, () => true))?.instanceId, b.instanceId);
    assert.equal(await storeA.resumeCoop(999, () => true), null);
    await assert.rejects(storeA.begin(1, pokemon[0], () => true, "tiny-woods"),
      /coop-run-already-active/);
    await assert.rejects(storeA.beginCoop({
      ...firstTicket, instanceId: randomUUID(),
    }, () => true), /coop-run-active/);

    const turns = await Promise.all([
      storeA.advanceCoop(1, a.instanceId, {
        type: "wait", expectedRevision: 0,
      }, () => true),
      storeB.advanceCoop(2, a.instanceId, {
        type: "wait", expectedRevision: 0,
      }, () => true),
    ]);
    assert.equal(turns.filter(turn => turn.accepted).length, 1);
    assert.equal(turns.filter(turn => !turn.accepted &&
      turn.reason === "stale").length, 1);
    assert.equal((await storeA.resumeCoop(3, () => true))?.dungeon.revision, 1);
    assert.equal((await storeB.resumeCoop(4, () => true))?.dungeon.revision, 0);
    await assert.rejects(
      storeA.advanceCoop(4, a.instanceId, {
        type: "wait", expectedRevision: 1,
      }, () => true), /member-not-active/,
    );

    const before = await admin.query(
      "SELECT instance_id,revision,status FROM dungeon_coop_instances ORDER BY instance_id",
    );
    assert.equal(before.rows.length, 2);
    assert.equal(
      (await admin.query("SELECT COUNT(*)::integer AS n FROM dungeon_coop_members WHERE active")).rows[0]?.n,
      6,
    );
    await assert.rejects(
      storeA.abandonCoop(1, a.instanceId, 0, () => true),
      /abandon-stale/,
    );
    assert.equal((await storeB.resumeCoop(2, () => true))?.dungeon.revision, 1);
    const exit = await storeA.abandonCoop(2, a.instanceId, 1, () => true);
    assert.equal(exit.status, "abandoned");
    assert.equal(exit.revision, 2);
    assert.equal(await storeB.resumeCoop(1, () => true), null);
    assert.equal((await storeB.resumeCoop(5, () => true))?.dungeon.revision, 0);
    assert.equal(
      (await admin.query("SELECT COUNT(*)::integer AS n FROM dungeon_coop_members WHERE active")).rows[0]?.n,
      3,
    );
    // Ending one co-op expedition permits the trainer to start a distinct solo run.
    const solo = await storeA.begin(1, pokemon[0], () => true, "tiny-woods");
    assert.equal(solo.hero.individualId, pokemon[0]);
    await assert.rejects(
      storeA.beginCoop({
        ...secondTicket, instanceId: randomUUID(),
      }, () => false),
      /admission-session-stale/,
    );
    const final = await admin.query(
      "SELECT player_id,individual_id,pokedex_number FROM player_party ORDER BY player_id",
    );
    assert.deepEqual(final.rows.map(row => Number(row.player_id)), ids);
    assert.deepEqual(final.rows.map(row => row.individual_id), pokemon);
  } finally {
    try {
      if (created) {
        await admin.query("RESET search_path");
        await admin.query("DROP SCHEMA " + quoted + " CASCADE");
      }
    } finally {
      admin.release();
      await pool.end();
    }
  }
});
