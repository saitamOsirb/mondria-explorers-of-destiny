import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { beginSkyDungeon } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { signExplorersAdmission, verifyExplorersAdmission, admissionSnapshotMatches } from
  "../src/mondria-explorers-of-destiny/shared/admission-permit.js";
import { PostgresDistributedAdmissionJournal } from
  "../src/mondria-chronicles/modes/mystery-dungeon/postgres-distributed-admission-journal.js";

const SECRET = "chronicles-distributed-admission-journal-secret";
const PLAYER = 64;
const SESSION = "chronicles-session-64";
const POKEMON = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const RUN = "84d84b74-7223-4053-844d-8c320cd16d3e";

function record() {
  const snapshot = beginSkyDungeon({
    runId: RUN, seed: 10, floors: 3,
    pokemon: { individualId: POKEMON, speciesId: 25 },
  });
  const now = Date.now();
  return {
    playerId: PLAYER, sessionId: SESSION, runId: RUN, snapshot,
    permit: signExplorersAdmission(SECRET, PLAYER, SESSION, snapshot, now),
    cancellationToken: "private-signed-cancellation",
    permitExpiresAt: now + 30_000,
  };
}

function database(validate: (player: number, pokemon: string) => Promise<void> = async () => {}) {
  const statements: string[] = [];
  let released = 0;
  const client = {
    async query(sql: string) {
      statements.push(sql.trim());
      if (sql.includes("SELECT id FROM players"))
        return { rows: [{ id: PLAYER }], rowCount: 1 };
      if (sql.includes("INSERT INTO dungeon_distributed_admissions"))
        return { rows: [{ run_id: RUN }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release() { released++; },
  };
  const pool = {
    connect: async () => client,
    query: async (sql: string) => {
      statements.push(sql.trim());
      return { rows: [], rowCount: 0 };
    },
  } as unknown as Pick<Pool, "connect" | "query">;
  return { journal: new PostgresDistributedAdmissionJournal(pool, SECRET, {
      validateDistributedAdmissionOwnership: async (_client, player, pokemon) =>
        validate(player, pokemon),
      buildInitialRunForDistributedAdmission: async () => record().snapshot,
    }),
    statements, get released() { return released; } };
}

test("journal prepares only after trainer lock and world ownership validation", async () => {
  let checked = false;
  const db = database(async (player, pokemon) => {
    assert.equal(player, PLAYER);
    assert.equal(pokemon, POKEMON);
    assert.match(db.statements[1]!, /SELECT id FROM players/);
    checked = true;
  });
  const saved = await db.journal.prepare(record(), () => true);
  assert.equal(saved, true);
  assert.equal(checked, true);
  assert.match(db.statements[0]!, /^BEGIN/);
  assert.match(db.statements[2]!, /INSERT INTO dungeon_distributed_admissions/);
  assert.equal(db.statements.at(-1), "COMMIT");
  assert.equal(db.released, 1);
});

test("lost world lease rolls back before recording a transfer", async () => {
  let current = true;
  const db = database(async () => { current = false; });
  await assert.rejects(db.journal.prepare(record(), () => current), /session-stale/);
  assert.equal(db.statements.at(-1), "ROLLBACK");
  assert.equal(db.statements.some(sql => sql.includes("INSERT INTO dungeon_distributed_admissions")), false);
  assert.equal(db.released, 1);
});

test("forged player or expired permit cannot prepare a distributed run", async () => {
  const db = database();
  await assert.rejects(db.journal.prepare({ ...record(), playerId: 99 },
    () => true), /invalid-distributed-admission-permit/);
  assert.deepEqual(db.statements, []);
});

test("only a previously accepted run can enter the settlement stage", async () => {
  const queries: string[] = [];
  const pool = {
    connect: async () => { throw new Error("not-needed"); },
    query: async (sql: string) => {
      queries.push(sql);
      return { rows: [], rowCount: 0 };
    },
  } as unknown as Pick<Pool, "connect" | "query">;
  const journal = new PostgresDistributedAdmissionJournal(pool, SECRET, {
    validateDistributedAdmissionOwnership: async () => {},
    buildInitialRunForDistributedAdmission: async () => record().snapshot,
  });
  await assert.rejects(journal.markSettled(RUN, PLAYER),
    /distributed-settlement-requires-atomic-terminal-commit/);
  assert.deepEqual(queries, []);
});

test("server-generated run and signed permit are prepared in one world transaction", async () => {
  const db = database();
  const generated = await db.journal.prepareGenerated(
    PLAYER, SESSION, POKEMON, () => true,
  );
  assert.ok(generated);
  assert.equal(generated.playerId, PLAYER);
  assert.equal(generated.sessionId, SESSION);
  assert.equal((generated.snapshot as { hero: { individualId: string } }).hero.individualId, POKEMON);
  assert.match(generated.permit, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  const claims = verifyExplorersAdmission(SECRET, generated.permit);
  assert.ok(claims, "the generated permit must verify with the real HMAC verifier");
  assert.equal(claims.playerId, PLAYER);
  assert.equal(claims.sessionId, SESSION);
  assert.equal(claims.runId, generated.runId);
  assert.equal(claims.pokemonIndividualId, POKEMON);
  assert.equal(admissionSnapshotMatches(claims, generated.snapshot), true);
  const [payload, signature] = generated.permit.split(".");
  const alteredSignature = (signature![0] === "A" ? "B" : "A") + signature!.slice(1);
  assert.equal(verifyExplorersAdmission(SECRET, payload + "." + alteredSignature), null);
  assert.equal(verifyExplorersAdmission(SECRET, generated.permit, claims.expiresAt), null);
  assert.equal(db.statements[0], "BEGIN");
  assert.match(db.statements[1]!, /SELECT id FROM players/);
  assert.match(db.statements[2]!, /INSERT INTO dungeon_distributed_admissions/);
  assert.equal(db.statements.at(-1), "COMMIT");
  assert.equal(db.statements.some(sql => /INSERT INTO dungeon_runs/.test(sql)), false);
});
