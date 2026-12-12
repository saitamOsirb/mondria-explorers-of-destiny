import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { decodeDistributedDungeonReconnect } from
  "../src/mondria-chronicles/modes/mystery-dungeon/distributed-reconnect-wire.js";
import { PostgresDistributedAdmissionJournal } from
  "../src/mondria-chronicles/modes/mystery-dungeon/postgres-distributed-admission-journal.js";
import { signExplorersHandoff, verifyExplorersHandoff } from
  "../src/mondria-explorers-of-destiny/shared/handoff-ticket.js";

const secret = "distributed-reconnect-integration-secret-for-tests";
const sessionId = "authenticated-chronicles-session-3";
const runId = "d3f93c48-103c-4872-9b2b-7cedce7d9800";

test("secondary reconnect never accepts client-owned identity or run", () => {
  const valid = { version: 1, kind: "distributed-reconnect", requestId: "r_1" };
  assert.deepEqual(decodeDistributedDungeonReconnect(JSON.stringify(valid)), valid);
  for (const extra of [{ runId }, { playerId: 3 }, { sessionId }, { ticket: "secret" }]) {
    assert.equal(decodeDistributedDungeonReconnect(JSON.stringify({ ...valid, ...extra })), null);
  }
  assert.equal(decodeDistributedDungeonReconnect(JSON.stringify({ ...valid, requestId: "!" })), null);
});

test("journal scopes reconnection to accepted run and exact original session", async () => {
  const queries: { sql: string; params: unknown[] }[] = [];
  let rows: { run_id: string }[] = [{ run_id: runId }];
  const pool = {
    query: async (sql: string, params: unknown[]) => {
      queries.push({ sql, params });
      return { rows, rowCount: rows.length };
    },
  } as unknown as Pick<Pool, "connect" | "query">;
  const journal = new PostgresDistributedAdmissionJournal(pool, secret, {} as never);
  assert.deepEqual(await journal.acceptedBySession(3, sessionId), { runId });
  assert.deepEqual(queries[0]!.params, [3, sessionId]);
  assert.match(queries[0]!.sql, /phase = 'accepted'/);
  rows = [{ run_id: runId }, { run_id: "other" }];
  assert.equal(await journal.acceptedBySession(3, sessionId), null);
  rows = [];
  assert.equal(await journal.acceptedBySession(3, sessionId), null);
  await assert.rejects(() => journal.acceptedBySession(3, "forged"), /invalid-distributed-reconnect-identity/);
});

test("reconnect issues distinct expiring handoff tickets for same authoritative session", () => {
  const oldTicket = signExplorersHandoff(secret, 3, sessionId);
  const newTicket = signExplorersHandoff(secret, 3, sessionId);
  assert.notEqual(newTicket, oldTicket);
  assert.equal(verifyExplorersHandoff(secret, newTicket)?.sessionId, sessionId);
  assert.equal(verifyExplorersHandoff(secret, newTicket)?.playerId, 3);
});
