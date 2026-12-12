import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import { WebSocket, type RawData } from "ws";

const TOKEN = "local-explorers-smoke-test-token-32-chars";
process.env.MONDRIA_EXPLORERS_SERVICE_TOKEN = TOKEN;
const { createExplorersComputeServer } = await import(
  "../src/mondria-explorers-of-destiny/bootstrap/compute-service.js"
);
import { isDungeonComputeRequest } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/compute-engine.js";

interface Reply {
  version: number;
  kind: string;
  requestId: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

function internalRequest(socket: WebSocket, operation: string, payload: unknown): Promise<Reply> {
  const requestId = randomUUID();
  return new Promise<Reply>((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off("message", onMessage);
      reject(new Error("internal-ws-timeout"));
    }, 2_000);
    function onMessage(raw: RawData): void {
      let response: Reply;
      try { response = JSON.parse(raw.toString()) as Reply; }
      catch { return; }
      if (response.requestId !== requestId) return;
      clearTimeout(timeout);
      socket.off("message", onMessage);
      resolve(response);
    }
    socket.on("message", onMessage);
    socket.send(JSON.stringify({ version: 1, kind: "internal.request",
      requestId, operation, payload }));
  });
}

test("only typed dungeon compute commands are admitted", () => {
  assert.equal(isDungeonComputeRequest(null), false);
  assert.equal(isDungeonComputeRequest({ operation: "world.move" }), false);
  assert.equal(isDungeonComputeRequest({ operation: "solo.begin", input: null }), false);
  assert.equal(isDungeonComputeRequest({ operation: "coop.begin", instanceId: "x", seed: 1,
    stageId: "forest", members: [] }), true);
});

test("Explorers accepts private WS and no longer offers gameplay HTTP POST routes", async () => {
  const server = createExplorersComputeServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `127.0.0.1:${address.port}`;
  let socket: WebSocket | null = null;
  try {
    assert.equal((await fetch(`http://${base}/health`)).status, 200);
    assert.equal((await fetch(`http://${base}/v1/compute`, { method: "POST" })).status, 404);
    const unauthorized = new WebSocket(`ws://${base}/internal/explorers`);
    await assert.rejects(once(unauthorized, "open"), /401/);
    socket = new WebSocket(`ws://${base}/internal/explorers`, {
      headers: { "x-mondria-service-token": TOKEN },
    });
    await once(socket, "open");
    const [ok, bad, lobby] = await Promise.all([
      internalRequest(socket, "compute", {
        operation: "solo.begin",
        input: {
          runId: "deeedb9b-a526-40f7-9166-e13a8a706ac2", seed: 7241,
          stageId: "tiny-woods",
          pokemon: { individualId: "a67d32b3-52d5-4637-893c-6f63def01f43", speciesId: 1 },
        },
      }),
      internalRequest(socket, "compute", { operation: "world.move" }),
      internalRequest(socket, "lobby", { operation: "disconnect", playerId: 42, onlineIds: [42] }),
    ]);
    assert.equal(ok.ok, true);
    assert.equal((ok.result as { runId: string }).runId,
      "deeedb9b-a526-40f7-9166-e13a8a706ac2");
    assert.equal(bad.ok, false);
    assert.equal(bad.error, "invalid-compute-request");
    assert.equal(lobby.ok, true);
    assert.equal(lobby.requestId.length, 36);
  } finally {
    socket?.terminate();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
});

test("checkpoint, admission and cancellation preserve authenticated WS contracts", async () => {
  const server = createExplorersComputeServer(async () => true, async () => null,
    async () => false, async () => false);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const socket = new WebSocket(`ws://127.0.0.1:${address.port}/internal/explorers`, {
    headers: { "x-mondria-service-token": TOKEN },
  });
  try {
    await once(socket, "open");
    const query = { playerId: 42, sessionId: "chronicles-live-session",
      runId: "deeedb9b-a526-40f7-9166-e13a8a706ac2" };
    const answers = await Promise.all([
      internalRequest(socket, "checkpoint.status", query),
      internalRequest(socket, "checkpoint.read", query),
      internalRequest(socket, "expedition.admit", { permit: "placeholder", snapshot: {} }),
      internalRequest(socket, "expedition.cancel-unadmitted", { cancellationToken: "placeholder" }),
    ]);
    assert.deepEqual(answers.map(a => a.result),
      [{ exists: true }, { checkpoint: null }, { accepted: false }, { cancelled: false }]);
    assert.ok(answers.every(a => a.ok));
    const malformed = internalRequest(socket, "checkpoint.read", { playerId: -5 });
    assert.equal((await malformed).error, "invalid-checkpoint-query");
  } finally {
    socket.terminate();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
});
