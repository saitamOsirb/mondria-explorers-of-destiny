import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { PostgresDistributedTerminalSettlement, validateDistributedTerminalSnapshot } from
  "../src/mondria-chronicles/modes/mystery-dungeon/distributed-terminal-settlement.js";

const playerId = 19;
const runId = "8fb13067-e0a2-4312-ac42-c38d6bcb5dd5";
const pokemonId = "3b9b21bc-8daa-4fe3-9046-8934091ba42f";
const originalSessionId = "session-verified-1234";
const initial = beginSkyDungeon({ runId, seed: 4451, floors: 3,
  pokemon: { individualId: pokemonId, speciesId: 25 } });
const terminal = { ...initial, status: "cleared" as const,
  revision: 1, turn: 1 };
const checkpoint = { run: terminal, revision: 1, status: "cleared" as const };

test("trusted terminal snapshot rejects stage, owner, seed and revision drift", () => {
  assert.equal(validateDistributedTerminalSnapshot(initial, checkpoint,
    runId, pokemonId)?.status, "cleared");
  for (const run of [
    { ...terminal, seed: terminal.seed + 1 },
    { ...terminal, hero: { ...terminal.hero, individualId: runId } },
    { ...terminal, hero: { ...terminal.hero, speciesId: 4 } },
    { ...terminal, revision: 0 },
  ]) {
    assert.throws(() => validateDistributedTerminalSnapshot(initial,
      { run, revision: run.revision, status: "cleared" }, runId, pokemonId));
  }
  assert.equal(validateDistributedTerminalSnapshot(initial,
    { run: initial, revision: 0, status: "active" }, runId, pokemonId), null);
});

function fixture(phase: string, currentLevel = initial.hero.dungeonLevel) {
  const queries: string[] = [];
  let released = false;
  let commitCount = 0;
  let rollbackCount = 0;
  const client = {
    async query(sql: string) {
      sql = sql.trim();
      queries.push(sql);
      if (sql === "COMMIT") commitCount++;
      if (sql === "ROLLBACK") rollbackCount++;
      if (sql.startsWith("SELECT id FROM players"))
        return { rows: [{ id: playerId }], rowCount: 1 };
      if (sql.includes("FROM dungeon_distributed_admissions"))
        return { rows: [{ phase, pokemon_individual_id: pokemonId, run_json: initial }], rowCount: 1 };
      if (sql.includes("FROM dungeon_pokemon_progress"))
        return { rows: [{ owner_player_id: playerId,
          dungeon_level: currentLevel,
          dungeon_experience: initial.hero.dungeonExperience }], rowCount: 1 };
      if (sql.startsWith("INSERT INTO dungeon_runs") ||
          sql.startsWith("UPDATE dungeon_pokemon_progress") ||
          sql.startsWith("UPDATE dungeon_distributed_admissions"))
        return { rows: [{ run_id: runId }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release() { released = true; },
  };
  const pool = { connect: async () => client } as unknown as
    ConstructorParameters<typeof PostgresDistributedTerminalSettlement>[0];
  return { settlement: new PostgresDistributedTerminalSettlement(pool),
    queries, counts: () => ({ released, commitCount, rollbackCount }) };
}
const input = { playerId, runId, originalSessionId, checkpoint };
test("settles journal, saved terminal run and mode progress in one commit", async () => {
  const mock = fixture("accepted");
  assert.equal(await mock.settlement.settle(input), "settled");
  assert.equal(mock.queries.filter(sql => sql.startsWith("INSERT INTO dungeon_runs")).length, 1);
  assert.equal(mock.queries.filter(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")).length, 1);
  assert.equal(mock.queries.filter(sql => sql.startsWith("UPDATE dungeon_distributed_admissions")).length, 1);
  assert.deepEqual(mock.counts(), { released: true, commitCount: 1, rollbackCount: 0 });
});
test("duplicate settlement is a no-op and cannot apply progress twice", async () => {
  const mock = fixture("settled");
  assert.equal(await mock.settlement.settle(input), "already-settled");
  assert.equal(mock.queries.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
  assert.equal(mock.queries.some(sql => sql.startsWith("UPDATE dungeon_pokemon_progress")), false);
  assert.deepEqual(mock.counts(), { released: true, commitCount: 1, rollbackCount: 0 });
});
test("non-terminal checkpoint cannot mark accepted journal settled", async () => {
  const mock = fixture("accepted");
  assert.equal(await mock.settlement.settle({ ...input,
    checkpoint: { run: initial, revision: 0, status: "active" } }), "not-terminal");
  assert.equal(mock.queries.some(sql => sql.startsWith("UPDATE dungeon_distributed_admissions")), false);
});
test("unexpected current progression rolls back without releasing the ownership guard", async () => {
  const mock = fixture("accepted", initial.hero.dungeonLevel + 1);
  await assert.rejects(mock.settlement.settle(input), /progress-stale/);
  assert.deepEqual(mock.counts(), { released: true, commitCount: 0, rollbackCount: 1 });
});

test("cancelled admission cannot be settled or create a terminal run", async () => {
  const mock = fixture("cancelled");
  assert.equal(await mock.settlement.settle(input), "not-accepted");
  assert.equal(mock.queries.some(sql => sql.startsWith("INSERT INTO dungeon_runs")), false);
  assert.deepEqual(mock.counts(), { released: true, commitCount: 1, rollbackCount: 0 });
});
test("invalid owner and run identity are rejected before any database access", async () => {
  const mock = fixture("accepted");
  await assert.rejects(mock.settlement.settle({ ...input, playerId: 0 }), /invalid-distributed-settlement-owner/);
  await assert.rejects(mock.settlement.settle({ ...input, runId: "not-a-uuid" }), /invalid-distributed-settlement-owner/);
  assert.deepEqual(mock.queries, []);
});
