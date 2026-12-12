import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "pg";
import { PostgresMysteryDungeonStore } from "../src/mondria-chronicles/modes/mystery-dungeon/postgres-dungeon-store.js";
import { localDungeonCompute } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/local-compute.js";
import type { DungeonComputePort } from "../src/mondria-chronicles/modes/mystery-dungeon/dungeon-compute-port.js";

const INDIVIDUAL_ID = "84d84b74-7223-4053-844d-8c320cd16d3e";

/** Simulates the parameterized PG contract; no live database or world mutation. */
function fakeDungeonDb(options: { copies?: number; owned?: number; owner?: number; coopActive?: boolean; compute?: DungeonComputePort } = {}) {
  const sqls: string[] = [];
  let state: Record<string, unknown> | null = null;
  let pastRuns = new Map<string, { state: Record<string, unknown>; revision: number }>();
  let progressLevel = 0;
  let progressExp = 0;
  let storedRevision = 0;
  let starterId: string | null = null;
  let released = 0;
  let savepoint: { state: Record<string, unknown> | null;
    revision: number; level: number; exp: number; starterId: string | null;
    pastRuns: Map<string, { state: Record<string, unknown>; revision: number }> } | null = null;
  const client = {
    async query(statement: string, params: readonly unknown[] = []) {
      sqls.push(statement.trim().replace(/\s+/g, " "));
      const text = statement.trim();
      const rows = (value: unknown[]) => ({ rows: value, rowCount: value.length });
      if (text === "BEGIN") {
        savepoint = { state: state ? structuredClone(state) : null,
          revision: storedRevision, level: progressLevel, exp: progressExp,
          starterId, pastRuns: structuredClone(pastRuns) };
        return rows([]);
      }
      if (text === "ROLLBACK") {
        if (savepoint) {
          state = savepoint.state; storedRevision = savepoint.revision;
          progressLevel = savepoint.level; progressExp = savepoint.exp;
          starterId = savepoint.starterId;
          pastRuns = savepoint.pastRuns;
        }
        savepoint = null;
        return rows([]);
      }
      if (text === "COMMIT") { savepoint = null; return rows([]); }
      if (text.startsWith("SELECT id FROM players"))
        return rows(params[0] === 12 || params[0] === 13 ? [{ id: params[0] }] : []);
      if (text.startsWith("WITH locations AS")) return rows([{
        copies: options.copies ?? 1, owned: options.owned ?? 1, species_id: 25,
      }]);
      if (text.startsWith("SELECT run_id") && text.includes("status = 'active'"))
        return rows(params[0] === 12 && state?.status === "active" ? [{
          run_id: state.runId, pokemon_individual_id: INDIVIDUAL_ID,
          run_json: state, revision: storedRevision, status: state.status,
        }] : []);
      if (text.startsWith("SELECT run_id") && text.includes("run_id = $1")) {
        if (params[1] !== 12) return rows([]);
        const found = state?.runId === params[0]
          ? { state, revision: storedRevision }
          : pastRuns.get(params[0] as string);
        return rows(found ? [{
          run_id: found.state.runId, pokemon_individual_id: INDIVIDUAL_ID,
          run_json: found.state, revision: found.revision, status: found.state.status,
        }] : []);
      }
      // A solo admission must fail when the trainer already owns an active
      // cooperative expedition. This fixture represents a solo-only trainer.
      if (text.startsWith("SELECT 1 FROM dungeon_coop_members") &&
          text.includes("player_id = $1") && text.includes("active = TRUE"))
        return rows(options.coopActive ? [{ active: true }] : []);
      // Mirror the starter's INSERT ON CONFLICT and stable player-scoped lookup.
      // The starter belongs to the transaction: ROLLBACK must undo its claim.
      if (text.startsWith("INSERT INTO dungeon_starters(")) {
        if (params[0] !== 12 || starterId !== null) return rows([]);
        starterId = String(params[1]);
        return { rows: [], rowCount: 1 };
      }
      if (text.startsWith("SELECT pokemon_individual_id FROM dungeon_starters"))
        return rows(starterId !== null && params[0] === 12
          ? [{ pokemon_individual_id: starterId }] : []);
      if (text.startsWith("INSERT INTO dungeon_pokemon_progress")) return rows([]);
      if (text.startsWith("SELECT owner_player_id")) return rows([{
        owner_player_id: options.owner ?? 12,
        dungeon_level: progressLevel, dungeon_experience: progressExp,
        stats_json: {},
      }]);
      if (text.startsWith("INSERT INTO dungeon_runs")) {
        if (state) pastRuns.set(state.runId as string,
          { state: structuredClone(state), revision: storedRevision });
        state = JSON.parse(params[3] as string);
        storedRevision = 0;
        return { rows: [], rowCount: 1 };
      }
      if (text.startsWith("UPDATE dungeon_runs")) {
        if (text.includes("jsonb_build_object")) {
          if (!state || state.runId !== params[0] || params[1] !== 12 ||
              params[3] !== storedRevision || state.status !== "active") return rows([]);
          storedRevision = params[2] as number;
          state = { ...state, status: "abandoned", revision: storedRevision };
        } else {
          if (params[5] !== storedRevision) return rows([]);
          state = JSON.parse(params[2] as string);
          storedRevision = params[3] as number;
        }
        return { rows: [], rowCount: 1 };
      }
      if (text.startsWith("UPDATE dungeon_pokemon_progress")) {
        progressLevel = params[2] as number;
        progressExp = params[3] as number;
        return { rows: [], rowCount: 1 };
      }
      throw new Error("Unexpected query: " + text.slice(0, 90));
    },
    release: () => { released++; },
  };
  const pool = { connect: async () => client } as unknown as Pick<Pool, "connect">;
  const corruptRun = (change: (original: Record<string, unknown>) =>
    Record<string, unknown>): void => {
    if (!state) throw new Error("no-dungeon-run-to-corrupt");
    state = change(state);
  };
  return { store: new PostgresMysteryDungeonStore(pool, options.compute ?? localDungeonCompute), sqls,
    getReleased: () => released,
    getProgress: () => ({ level: progressLevel, exp: progressExp }), corruptRun };
}

test("Rolled-back starter claim can be retried by the same trainer", async () => {
  let rejectFirst = true;
  const compute: DungeonComputePort = {
    ...localDungeonCompute,
    async beginSolo(input) {
      if (rejectFirst) {
        rejectFirst = false;
        throw new Error("explorers-internal-disconnected");
      }
      return localDungeonCompute.beginSolo(input);
    },
  };
  const { store, sqls } = fakeDungeonDb({ compute });
  await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => true),
    /explorers-internal-disconnected/);
  assert.ok(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_starters")));
  assert.ok(sqls.includes("ROLLBACK"));
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  assert.equal(run.hero.individualId, INDIVIDUAL_ID);
  assert.equal(sqls.filter(sql => sql.startsWith("INSERT INTO dungeon_starters")).length, 2,
    "a rolled-back starter is claimed again on the next admission");
});

test("Solo admission rejects an existing active cooperative membership before writing", async () => {
  const { store, sqls } = fakeDungeonDb({ coopActive: true });
  await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => true),
    /dungeon-coop-run-already-active/);
  assert.ok(sqls.some(sql => sql.includes("FROM dungeon_coop_members")));
  assert.ok(sqls.includes("ROLLBACK"));
  assert.equal(sqls.includes("COMMIT"), false);
  assert.equal(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
});

test("Dungeon admission only uses a single server-owned individual UUID", async () => {
  const { store, sqls, getReleased } = fakeDungeonDb();
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  assert.equal(run.hero.individualId, INDIVIDUAL_ID);
  assert.equal(run.hero.speciesId, 25);
  // A persisted starter restores to the minimum playable Dungeon level.
  assert.equal(run.hero.dungeonLevel, 1);
  assert.equal(run.hero.dungeonExperience, 0);
  assert.equal(run.revision, 0);
  assert.equal((await store.resume(12))?.runId, run.runId);
  assert.equal(sqls.filter(sql => sql === "COMMIT").length, 2);
  assert.equal(getReleased(), 2);
  assert.equal(sqls.some(sql => sql.includes("player_pokedex")), false);
});

test("Non-owner, duplicate-world identity and pending trade all deny admission", async () => {
  for (const settings of [{ owned: 0 }, { copies: 2 }, { owner: 14 }]) {
    const { store, sqls } = fakeDungeonDb(settings);
    await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => true), /dungeon-pokemon/);
    assert.ok(sqls.includes("ROLLBACK"));
    assert.equal(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
  }
});

test("Dungeon turn CAS commits progress and refuses stale replay without new writes", async () => {
  const { store, sqls } = fakeDungeonDb();
  const original = await store.begin(12, INDIVIDUAL_ID, () => true);
  const stepped = await store.advance(12, original.runId, {
    type: "wait", expectedRevision: 0,
  }, () => true);
  assert.equal(stepped.accepted, true);
  assert.equal(stepped.run.revision, 1);
  const changes = sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length;
  const replayed = await store.advance(12, original.runId, {
    type: "wait", expectedRevision: 0,
  }, () => true);
  assert.equal(replayed.accepted, false);
  if (!replayed.accepted) assert.equal(replayed.reason, "stale");
  assert.equal(sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length, changes);
  assert.equal((await store.resume(12))?.revision, 1);
  assert.equal(sqls.some(sql => sql.startsWith("UPDATE player_party")), false);
  assert.equal(sqls.some(sql => sql.startsWith("UPDATE captured_pokemon")), false);
});

test("Invalid Pokémon UUID is rejected before any database transaction", async () => {
  const { store, sqls } = fakeDungeonDb();
  await assert.rejects(store.begin(12, "party-slot-0", () => true), /invalid-dungeon-pokemon-id/);
  assert.equal(sqls.length, 0);
});

test("Dungeon admission cancels the DB transaction for a stale world lease", async () => {
  const { store, sqls } = fakeDungeonDb();
  let validations = 0;
  await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => ++validations === 1),
    /dungeon-admission-session-stale/);
  assert.equal(validations, 2, "recheck after locking the trainer row");
  assert.ok(sqls.includes("ROLLBACK"));
  assert.equal(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
});

test("Dungeon admission rechecks its lease after INSERT but before COMMIT", async () => {
  const { store, sqls } = fakeDungeonDb();
  let validations = 0;
  // Checks 1-4 cover admission and snapshot construction; check 5 follows INSERT.
  await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => ++validations < 5),
    /dungeon-admission-session-stale/);
  assert.ok(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")));
  assert.ok(sqls.includes("ROLLBACK"));
  assert.equal(sqls.includes("COMMIT"), false);
});

test("Dungeon turn refuses a dead socket before touching PostgreSQL", async () => {
  const { store, sqls } = fakeDungeonDb();
  await assert.rejects(
    store.advance(12, INDIVIDUAL_ID, { type: "wait", expectedRevision: 0 }, () => false),
    /dungeon-turn-session-stale/,
  );
  assert.deepEqual(sqls, []);
});

test("Dungeon turn rolls back when its lease expires after the trainer row lock", async () => {
  const { store, sqls } = fakeDungeonDb();
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  const boundary = sqls.length;
  let checks = 0;
  await assert.rejects(
    store.advance(12, run.runId, { type: "wait", expectedRevision: 0 },
      () => ++checks === 1),
    /dungeon-turn-session-stale/,
  );
  const turnSqls = sqls.slice(boundary);
  assert.equal(checks, 2);
  assert.ok(turnSqls.includes("ROLLBACK"));
  assert.equal(turnSqls.some(sql => sql.startsWith("UPDATE dungeon_runs")), false);
  assert.equal(turnSqls.includes("COMMIT"), false);
});

test("Dungeon turn rolls back both writes when disconnected before COMMIT", async () => {
  const { store, sqls } = fakeDungeonDb();
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  const boundary = sqls.length;
  let checks = 0;
  await assert.rejects(
    store.advance(12, run.runId, { type: "wait", expectedRevision: 0 },
      () => ++checks < 4),
    /dungeon-turn-session-stale/,
  );
  const turnSqls = sqls.slice(boundary);
  assert.equal(checks, 4);
  assert.ok(turnSqls.some(sql => sql.startsWith("UPDATE dungeon_runs")));
  assert.ok(turnSqls.some(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")));
  assert.ok(turnSqls.includes("ROLLBACK"));
  assert.equal(turnSqls.includes("COMMIT"), false);
});

test("Dungeon turn rechecks the lease at the transaction COMMIT boundary", async () => {
  const { store, sqls } = fakeDungeonDb();
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  const boundary = sqls.length;
  let checks = 0;
  await assert.rejects(
    store.advance(12, run.runId, { type: "wait", expectedRevision: 0 },
      () => ++checks < 5),
    /dungeon-turn-session-stale/,
  );
  const turnSqls = sqls.slice(boundary);
  assert.equal(checks, 5);
  assert.ok(turnSqls.some(sql => sql.startsWith("UPDATE dungeon_runs")));
  assert.ok(turnSqls.some(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")));
  assert.ok(turnSqls.includes("ROLLBACK"));
  assert.equal(turnSqls.includes("COMMIT"), false);
});

test("Session-bound Dungeon resume checks the connection before acquiring PostgreSQL", async () => {
  const { store, sqls } = fakeDungeonDb();
  await assert.rejects(store.resume(12, () => false), /dungeon-resume-session-stale/);
  assert.deepEqual(sqls, []);
});

test("Session-bound Dungeon resume rolls back if the socket disappears behind the trainer lock", async () => {
  const { store, sqls } = fakeDungeonDb();
  let checks = 0;
  await assert.rejects(store.resume(12, () => ++checks === 1),
    /dungeon-resume-session-stale/);
  assert.equal(checks, 2);
  assert.ok(sqls.includes("ROLLBACK"));
  assert.equal(sqls.includes("COMMIT"), false);
  assert.equal(sqls.some(sql => sql.startsWith("SELECT run_id")), false);
});

test("Session-bound Dungeon resume rechecks ownership and the pre-COMMIT lease", async () => {
  const { store, sqls } = fakeDungeonDb();
  const created = await store.begin(12, INDIVIDUAL_ID, () => true);
  const boundary = sqls.length;
  let checks = 0;
  await assert.rejects(store.resume(12, () => ++checks < 5),
    /dungeon-resume-session-stale/);
  assert.equal(checks, 5);
  const read = sqls.slice(boundary);
  assert.ok(read.some(sql => sql.startsWith("WITH locations AS")));
  assert.ok(read.includes("ROLLBACK"));
  assert.equal(read.includes("COMMIT"), false);
  assert.equal(read.some(sql => sql.startsWith("UPDATE ")), false);
  assert.ok(created.runId.length > 0);
});

test("A missing persisted run returns null and releases a read-only transaction", async () => {
  const { store, sqls } = fakeDungeonDb();
  let checks = 0;
  assert.equal(await store.resume(12, () => { checks++; return true; }), null);
  assert.equal(checks, 4);
  assert.ok(sqls.includes("COMMIT"));
  assert.equal(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
});

test("Dungeon reconnect rejects oversized or inconsistent saved floor geometry", async () => {
  for (const corrupt of [
    (run: Record<string, unknown>) => ({
      ...run, floor: { ...(run.floor as object), width: 2_000_000 },
    }),
    (run: Record<string, unknown>) => ({
      ...run, floor: { ...(run.floor as object), rows: ["unbounded"] },
    }),
  ]) {
    const { store, corruptRun } = fakeDungeonDb();
    await store.begin(12, INDIVIDUAL_ID, () => true);
    corruptRun(corrupt);
    await assert.rejects(store.resume(12), /invalid-dungeon-run-snapshot/);
  }
});

test("Dungeon reconnect rejects malformed Pokémon and progression snapshots", async () => {
  for (const corrupt of [
    (run: Record<string, unknown>) => ({
      ...run, hero: { ...(run.hero as object), x: 100_000 },
    }),
    (run: Record<string, unknown>) => ({
      ...run, hero: { ...(run.hero as object), hp: 50_000 },
    }),
    (run: Record<string, unknown>) => ({
      ...run, dungeonId: "unknown-world",
    }),
    (run: Record<string, unknown>) => ({
      ...run, bag: Array.from({ length: 100 }, () =>
        ({ kind: "ration", quantity: 1 })),
    }),
  ]) {
    const { store, corruptRun } = fakeDungeonDb();
    await store.begin(12, INDIVIDUAL_ID, () => true);
    corruptRun(corrupt);
    await assert.rejects(store.resume(12), /invalid-dungeon-run-snapshot/);
  }
});

test("A corrupt durable run cannot advance or rewrite Dungeon-only progress", async () => {
  const { store, sqls, corruptRun } = fakeDungeonDb();
  const created = await store.begin(12, INDIVIDUAL_ID, () => true);
  corruptRun(original => ({ ...original,
    floor: { ...(original.floor as object), height: 99_999 },
  }));
  const before = sqls.length;
  await assert.rejects(store.advance(12, created.runId,
    { type: "wait", expectedRevision: 0 }, () => true),
  /invalid-dungeon-run-snapshot/);
  const turnQueries = sqls.slice(before);
  assert.ok(turnQueries.includes("ROLLBACK"));
  assert.equal(turnQueries.some(sql => sql.startsWith("UPDATE ")), false);
  assert.equal(turnQueries.includes("COMMIT"), false);
});

test("Dungeon abandonment is durable, terminal and cannot award progress or world items", async () => {
  const { store, sqls, getProgress } = fakeDungeonDb();
  const saved = await store.begin(12, INDIVIDUAL_ID, () => true);
  const before = getProgress();
  const boundary = sqls.length;
  const closed = await store.abandon(12, saved.runId, 0, () => true);
  assert.deepEqual(closed, {
    runId: saved.runId, status: "abandoned", revision: 1, alreadyAbandoned: false,
  });
  assert.equal(await store.resume(12), null);
  assert.deepEqual(getProgress(), before);
  const statements = sqls.slice(boundary);
  assert.equal(statements.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length, 1);
  assert.equal(statements.some(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")), false);
  assert.equal(statements.some(sql => sql.startsWith("UPDATE player_party")), false);
  assert.equal(statements.some(sql => sql.startsWith("UPDATE captured_pokemon")), false);
  assert.equal(statements.some(sql => sql.startsWith("INSERT INTO")), false);
  const next = await store.begin(12, INDIVIDUAL_ID, () => true);
  assert.notEqual(next.runId, saved.runId, "a finished expedition does not block a fresh run");
});

test("Abandonment retries are idempotent and cannot cancel a newer active run", async () => {
  const { store, sqls } = fakeDungeonDb();
  const first = await store.begin(12, INDIVIDUAL_ID, () => true);
  await store.abandon(12, first.runId, 0, () => true);
  const writes = sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length;
  const retry = await store.abandon(12, first.runId, 0, () => true);
  assert.equal(retry.alreadyAbandoned, true);
  assert.equal(retry.revision, 1);
  assert.equal(sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length, writes);
  const newer = await store.begin(12, INDIVIDUAL_ID, () => true);
  await assert.rejects(store.abandon(12, first.runId, 1, () => true),
    /dungeon-run-not-active/);
  assert.equal((await store.resume(12))?.runId, newer.runId);
});

test("Abandonment requires matching trainer, run UUID and exact revision", async () => {
  const { store, sqls } = fakeDungeonDb();
  const original = await store.begin(12, INDIVIDUAL_ID, () => true);
  const writes = sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length;
  await assert.rejects(store.abandon(13, original.runId, 0, () => true),
    /dungeon-run-not-found/);
  await assert.rejects(store.abandon(12, INDIVIDUAL_ID, 0, () => true),
    /dungeon-run-not-found/);
  await assert.rejects(store.abandon(12, original.runId, 1, () => true),
    /dungeon-abandon-revision-stale/);
  await assert.rejects(store.abandon(12, "party-slot-1", 0, () => true),
    /invalid-dungeon-run-id/);
  await assert.rejects(store.abandon(12, original.runId, -1, () => true),
    /invalid-dungeon-revision/);
  assert.equal(sqls.filter(sql => sql.startsWith("UPDATE dungeon_runs")).length, writes);
  assert.equal((await store.resume(12))?.runId, original.runId);
});

test("Abandonment rolls back on a lost session at every asynchronous boundary", async () => {
  const { store, sqls } = fakeDungeonDb();
  const original = await store.begin(12, INDIVIDUAL_ID, () => true);
  for (const allowedChecks of [0, 1, 2, 3, 4]) {
    let checks = 0;
    const boundary = sqls.length;
    await assert.rejects(store.abandon(
      12, original.runId, 0, () => ++checks <= allowedChecks,
    ), /dungeon-abandon-session-stale/);
    const attempted = sqls.slice(boundary);
    if (allowedChecks === 0) assert.deepEqual(attempted, []);
    else assert.ok(attempted.includes("ROLLBACK"));
    assert.equal(attempted.includes("COMMIT"), false);
    assert.equal((await store.resume(12))?.revision, 0, "rolled-back exit left run active");
  }
  const success = await store.abandon(12, original.runId, 0, () => true);
  assert.equal(success.revision, 1);
});

test("The owner can close a malformed snapshot without loading a corrupt Dungeon floor", async () => {
  const { store, corruptRun } = fakeDungeonDb();
  const original = await store.begin(12, INDIVIDUAL_ID, () => true);
  corruptRun(run => ({ ...run, floor: { ...(run.floor as object), rows: [] } }));
  await assert.rejects(store.resume(12), /invalid-dungeon-run-snapshot/);
  const result = await store.abandon(12, original.runId, 0, () => true);
  assert.equal(result.status, "abandoned");
  assert.equal(await store.resume(12), null);
});

test("Dungeon reconnect validates private enemy memory without requiring it on old runs", async () => {
  const { store, corruptRun } = fakeDungeonDb();
  const started = await store.begin(12, INDIVIDUAL_ID, () => true);
  assert.equal((await store.resume(12))?.runId, started.runId,
    "legacy snapshots without AI memory remain readable");
  const remembered = { x: started.hero.x, y: started.hero.y, turn: 0 };
  corruptRun(run => ({
    ...run,
    enemies: (run.enemies as Record<string, unknown>[]).map((enemy, index) =>
      index === 0 ? { ...enemy, lastSeen: remembered } : enemy),
  }));
  assert.deepEqual((await store.resume(12))?.enemies[0]?.lastSeen, remembered);
  const continued = await store.advance(
    12, started.runId, { type: "wait", expectedRevision: 0 }, () => true,
  );
  assert.equal(continued.accepted, true);
  assert.deepEqual((await store.resume(12))?.enemies[0]?.lastSeen, remembered,
    "accepted dungeon turns serialize the enemy memory for reconnect");
  corruptRun(run => ({
    ...run,
    enemies: (run.enemies as Record<string, unknown>[]).map((enemy, index) =>
      index === 0 ? { ...enemy, lastSeen: { x: 999, y: 0, turn: 0 } } : enemy),
  }));
  await assert.rejects(store.resume(12), /invalid-dungeon-run-snapshot/);
});

test("remote compute failure during admission rolls back all ownership locks and inserts", async () => {
  const compute: DungeonComputePort = {
    ...localDungeonCompute,
    async beginSolo() { throw new Error("explorers-internal-disconnected"); },
  };
  const { store, sqls } = fakeDungeonDb({ compute });
  await assert.rejects(store.begin(12, INDIVIDUAL_ID, () => true),
    /explorers-internal-disconnected/);
  assert.ok(sqls.includes("ROLLBACK"));
  assert.equal(sqls.includes("COMMIT"), false);
  assert.equal(sqls.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
  assert.equal(await store.resume(12), null);
});

test("remote compute failure during a solo turn cannot change run or Pokémon progress", async () => {
  let failStep = false;
  const compute: DungeonComputePort = {
    ...localDungeonCompute,
    async stepSolo(run, action) {
      if (failStep) throw new Error("explorers-internal-timeout");
      return localDungeonCompute.stepSolo(run, action);
    },
  };
  const { store, sqls, getProgress } = fakeDungeonDb({ compute });
  const run = await store.begin(12, INDIVIDUAL_ID, () => true);
  const progress = getProgress();
  const before = sqls.length;
  failStep = true;
  await assert.rejects(store.advance(12, run.runId,
    { type: "wait", expectedRevision: 0 }, () => true), /explorers-internal-timeout/);
  const attempted = sqls.slice(before);
  assert.ok(attempted.includes("ROLLBACK"));
  assert.equal(attempted.includes("COMMIT"), false);
  assert.equal(attempted.some(sql => sql.startsWith("UPDATE dungeon_runs")), false);
  assert.equal(attempted.some(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")), false);
  assert.deepEqual(getProgress(), progress);
  assert.equal((await store.resume(12))?.revision, 0);
});
