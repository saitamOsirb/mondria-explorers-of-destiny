import assert from "node:assert/strict";
import test from "node:test";
import { ExplorersRemoteLobby } from "../src/mondria-explorers-of-destiny/contexts/lobby/lobby-service.js";
import { validLobbyServiceRequest } from "../src/mondria-explorers-of-destiny/contexts/lobby/lobby-protocol.js";

const requestId = "remote-lobby-test-1";

test("distributed lobby accepts authenticated state and disconnect without a local world gateway", async () => {
  const lobby = new ExplorersRemoteLobby();
  const state = { operation: "command", playerId: 42, onlineIds: [42],
    raw: JSON.stringify({ version: 1, kind: "lobby", requestId, action: "state" }) };
  assert.equal(validLobbyServiceRequest(state), true);
  const first = await lobby.execute(state as Parameters<typeof lobby.execute>[0]);
  assert.equal(first.accepted, true);
  assert.equal(first.responses.length, 1);
  assert.equal(first.responses[0]?.requestId, requestId);
  assert.equal(first.responses[0]?.ok, true);
  assert.equal(first.responses[0]?.party, null);

  const disconnected = await lobby.execute({ operation: "disconnect", playerId: 42, onlineIds: [] });
  assert.equal(disconnected.accepted, true);
  assert.deepEqual(disconnected.responses, []);
});

test("distributed lobby rejects unverified selection requests and forged owner IDs", () => {
  const raw = JSON.stringify({
    version: 1, kind: "lobby", requestId,
    action: "create", individualId: "550e8400-e29b-41d4-a716-446655440000",
    stageId: "tiny-woods",
  });
  assert.equal(validLobbyServiceRequest({
    operation: "command", playerId: 42, onlineIds: [42], raw,
  }), false);
  assert.equal(validLobbyServiceRequest({
    operation: "command", playerId: 0, onlineIds: [42], raw,
    selectionVerified: true,
  }), false);
  assert.equal(validLobbyServiceRequest({
    operation: "command", playerId: 42, onlineIds: [42], raw,
    selectionVerified: true,
  }), true);
});
