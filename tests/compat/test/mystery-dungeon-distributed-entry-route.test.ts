import assert from "node:assert/strict";
import { test } from "node:test";
import { ClientOpcode, LegacyPacketWriter, OpcodeRouter } from
  "../src/mondria-chronicles/protocol/index.js";
import { ServerSession } from "../src/mondria-chronicles/session/server-session.js";
import { registerMysteryDungeonRosterRoutes } from
  "../src/mondria-chronicles/modes/mystery-dungeon/roster-routes.js";

import { createDungeonPresence as makeTestDungeonPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/create-dungeon-presence.js";
import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const POKEMON = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";

function dispatch(router: OpcodeRouter<ServerSession>, session: ServerSession, body: object) {
  const frame = new LegacyPacketWriter(ClientOpcode.MysteryDungeonCommandV1)
    .writeString(JSON.stringify(body)).finishBody();
  router.dispatch(ClientOpcode.MysteryDungeonCommandV1, session, frame.subarray(1));
}

test("only authenticated world session forwards bounded distributed-entry identity", () => {
  const session = new ServerSession(1, "test");
  session.beginAuthentication();
  session.authenticate(64);
  const routed: unknown[] = [];
  const router = new OpcodeRouter<ServerSession>();
  registerMysteryDungeonRosterRoutes(router, {
    repository: null, isWorldIdle: () => true, onReserved: () => {},
    syncWorldPlayer: async () => {}, send: () => {},
    isActive: current => current === session,
    onDistributedEntry: (_current, request) => routed.push(request),
  }, makeTestDungeonPresence(), testProjectDungeonView);
  dispatch(router, session, {
    version: 1, kind: "distributed-entry", requestId: "enter-1",
    individualId: POKEMON, stageId: "tiny-woods",
  });
  assert.deepEqual(routed, [{
    version: 1, kind: "distributed-entry", requestId: "enter-1",
    individualId: POKEMON, stageId: "tiny-woods",
  }]);
  dispatch(router, session, {
    version: 1, kind: "distributed-entry", requestId: "forged",
    individualId: POKEMON, playerId: 99,
  });
  assert.equal(routed.length, 1);
  session.close();
  dispatch(router, session, {
    version: 1, kind: "distributed-entry", requestId: "closed",
    individualId: POKEMON,
  });
  assert.equal(routed.length, 1);
});
