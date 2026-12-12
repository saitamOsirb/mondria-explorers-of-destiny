import assert from "node:assert/strict";
import test from "node:test";
import { ClientOpcode, LegacyPacketReader, LegacyPacketWriter, OpcodeRouter,
  ServerOpcode } from "../src/mondria-chronicles/protocol/index.js";
import { ServerSession } from "../src/mondria-chronicles/session/server-session.js";
import { decodeDungeonReadRequest, registerMysteryDungeonRosterRoutes } from
  "../src/mondria-chronicles/modes/mystery-dungeon/roster-routes.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { createDungeonPresence as makeTestDungeonPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/create-dungeon-presence.js";
import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const command = requestId => ({ version: 1, kind: "town-save", requestId });
const nextTick = () => new Promise(resolve => setImmediate(resolve));

function authenticated(playerId = 64) {
  const session = new ServerSession(1, "test");
  session.beginAuthentication();
  session.authenticate(playerId);
  return session;
}

function request(router, session, value) {
  const writer = new LegacyPacketWriter(ClientOpcode.MysteryDungeonCommandV1)
    .writeString(JSON.stringify(value));
  router.dispatch(ClientOpcode.MysteryDungeonCommandV1, session, writer.finishBody().subarray(1));
}

function response(frame) {
  assert.equal(frame[4], ServerOpcode.MysteryDungeonEventV1);
  return JSON.parse(new LegacyPacketReader(frame.subarray(5)).readString());
}

test("base bed sync request cannot impersonate another trainer or add fields", () => {
  const valid = command("md_bed_1_abc");
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(valid)), valid);
  assert.equal(decodeDungeonReadRequest(JSON.stringify({ ...valid, playerId: 2 })), null);
  assert.equal(decodeDungeonReadRequest(JSON.stringify({ ...valid, worldLevel: 99 })), null);
  assert.equal(decodeDungeonReadRequest(JSON.stringify({ ...valid, kind: "town-save-all" })), null);
  assert.equal(decodeDungeonReadRequest(JSON.stringify({ ...valid, requestId: "bad/id" })), null);
  assert.equal(decodeDungeonReadRequest("not-json"), null);
  assert.equal(decodeDungeonReadRequest("x".repeat(193)), null);
});

test("bed acknowledges only after the authenticated world save, under the lease", async () => {
  const router = new OpcodeRouter(), session = authenticated();
  const fence = new DungeonWorldActionFence(), packets = [], calls = [];
  let releaseSave;
  const saveBarrier = new Promise(resolve => { releaseSave = resolve; });
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true,
    onReserved: playerId => calls.push(["reserve", playerId]),
    admissionFence: fence,
    repository: {
      async listOwned() { throw new Error("do-not-read-roster"); },
      async resume() { throw new Error("do-not-read-run"); },
    },
    async syncWorldPlayer(playerId) { calls.push(["persist", playerId]); await saveBarrier; },
    isActive: s => s === session,
    send: frame => packets.push(frame),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, { ...command("spoof"), playerId: 1000 });
  assert.equal(packets.length, 0);
  request(router, session, command("save-1"));
  assert.equal(fence.isLocked(64), true);
  assert.deepEqual(calls, [["reserve", 64], ["persist", 64]]);
  assert.equal(packets.length, 0, "no save confirmation before persistence resolves");
  releaseSave();
  await nextTick();
  assert.deepEqual(response(packets[0]), {
    version: 1, kind: "town-save", requestId: "save-1", ok: true,
  });
  assert.equal(fence.isLocked(64), false);
});

test("bed fails closed when the character is busy and never calls persistence", () => {
  const router = new OpcodeRouter(), session = authenticated(), packets = [];
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => false,
    onReserved: () => { throw new Error("must-not-reserve"); },
    admissionFence: new DungeonWorldActionFence(),
    repository: { async listOwned() { return []; }, async resume() { return null; } },
    async syncWorldPlayer() { throw new Error("must-not-save"); },
    isActive: s => s === session, send: frame => packets.push(frame),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, command("busy-1"));
  assert.deepEqual(response(packets[0]), {
    version: 1, kind: "town-save", requestId: "busy-1", ok: false,
    error: "WORLD_BUSY",
  });
});
