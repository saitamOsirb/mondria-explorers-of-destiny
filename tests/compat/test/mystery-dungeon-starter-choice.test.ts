import assert from "node:assert/strict";
import test from "node:test";
import { ClientOpcode, LegacyPacketReader, LegacyPacketWriter, OpcodeRouter,
  ServerOpcode } from "../src/mondria-chronicles/protocol/index.js";
import { ServerSession } from "../src/mondria-chronicles/session/server-session.js";
import { decodeDungeonReadRequest, registerMysteryDungeonRosterRoutes } from
  "../src/mondria-chronicles/modes/mystery-dungeon/roster-routes.js";
import { validDungeonStarterNickname } from
  "../src/mondria-chronicles/modes/mystery-dungeon/starter-nickname.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { createDungeonPresence as makeTestDungeonPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/create-dungeon-presence.js";
import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const UUID = "113daf46-93cb-44b1-885f-ff87d16cd2a0";
const choice = id => ({ version: 1, kind: "starter-choice", requestId: id,
  individualId: UUID, nickname: "Chispita" });
const nextTick = () => new Promise(resolve => setImmediate(resolve));

function authenticated() {
  const session = new ServerSession(1, "test");
  session.beginAuthentication();
  session.authenticate(64);
  return session;
}
function request(router, session, payload) {
  const writer = new LegacyPacketWriter(ClientOpcode.MysteryDungeonCommandV1)
    .writeString(JSON.stringify(payload));
  router.dispatch(ClientOpcode.MysteryDungeonCommandV1, session, writer.finishBody().subarray(1));
}
function response(frame) {
  assert.equal(frame[4], ServerOpcode.MysteryDungeonEventV1);
  return JSON.parse(new LegacyPacketReader(frame.subarray(5)).readString());
}

test("starter request rejects spoofed owners, malformed names and extra keys", () => {
  assert.deepEqual(decodeDungeonReadRequest(JSON.stringify(choice("ok1"))), choice("ok1"));
  for (const bad of [
    { ...choice("spoof"), playerId: 999 },
    { ...choice("bad-name"), nickname: "<script>" },
    { ...choice("bad-id"), individualId: "party-slot-0" },
    { ...choice("bad-kind"), kind: "starter-change" },
  ]) assert.equal(decodeDungeonReadRequest(JSON.stringify(bad)), null);
  assert.equal(validDungeonStarterNickname("Ámbar"), true);
  assert.equal(validDungeonStarterNickname("\u202eevil"), false);
});

test("server locks the world and commits the first choice before acknowledging", async () => {
  const session = authenticated(), router = new OpcodeRouter(), packets = [], calls = [];
  const fence = new DungeonWorldActionFence();
  let release;
  const barrier = new Promise(resolve => { release = resolve; });
  registerMysteryDungeonRosterRoutes(router, {
    isWorldIdle: () => true, admissionFence: fence,
    onReserved: id => calls.push(["reserved", id]),
    repository: {
      async listOwned() { throw new Error("roster-read-unwanted"); },
      async resume() { throw new Error("run-read-unwanted"); },
      async chooseStarter(playerId, individualId, nickname, isActive) {
        calls.push(["choice", playerId, individualId, nickname]);
        assert.equal(isActive(), true);
        await barrier;
        if (!isActive()) throw new Error("session-stale");
        return { individualId, nickname };
      },
    },
    async syncWorldPlayer(id) { calls.push(["sync", id]); },
    isActive: s => s === session, send: packet => packets.push(packet),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  request(router, session, choice("first"));
  assert.equal(fence.isLocked(64), true);
  await nextTick();
  assert.equal(packets.length, 0);
  assert.deepEqual(calls, [["reserved", 64], ["sync", 64],
    ["choice", 64, UUID, "Chispita"]]);
  release();
  await nextTick();
  assert.deepEqual(response(packets[0]), { version: 1, kind: "starter-choice",
    requestId: "first", ok: true, starter: { individualId: UUID, nickname: "Chispita" } });
  assert.equal(fence.isLocked(64), false);
});
