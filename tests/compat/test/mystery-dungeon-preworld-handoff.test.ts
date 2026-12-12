import assert from "node:assert/strict";
import test from "node:test";
import {
  ClientOpcode, LegacyPacketWriter, LegacyPacketReader, OpcodeRouter, ServerOpcode,
} from "../src/mondria-chronicles/protocol/index.js";
import { ServerSession, ServerSessionPhase } from "../src/mondria-chronicles/session/server-session.js";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";
import { DungeonLoginGate } from "../src/mondria-chronicles/modes/mystery-dungeon/login-gate.js";
import { DungeonLoginRecoveryController } from "../src/mondria-chronicles/modes/mystery-dungeon/login-recovery-controller.js";
import { DungeonResumeCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/resume-coordinator.js";
import { DungeonAbandonCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/abandon-coordinator.js";
import { DungeonLiveCommandController } from "../src/mondria-chronicles/modes/mystery-dungeon/live-command-controller.js";
import { registerMysteryDungeonRosterRoutes } from "../src/mondria-chronicles/modes/mystery-dungeon/roster-routes.js";

import { createDungeonPresence as makeTestDungeonPresence } from "../src/mondria-explorers-of-destiny/contexts/expeditions/town/create-dungeon-presence.js";
import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const PLAYER_ID = 64;
const RUN_ID = "84d84b74-7223-4053-844d-8c320cd16d3e";
const INDIVIDUAL_ID = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const newRun = () => beginSkyDungeon({ runId: RUN_ID, seed: 201, floors: 3,
  pokemon: { individualId: INDIVIDUAL_ID, speciesId: 25 } });
const tick = () => new Promise(resolve => setImmediate(resolve));
function request(router, session, value) {
  const writer = new LegacyPacketWriter(ClientOpcode.MysteryDungeonCommandV1)
    .writeString(JSON.stringify(value));
  router.dispatch(ClientOpcode.MysteryDungeonCommandV1, session,
    writer.finishBody().subarray(1));
}
function packet(frame) {
  assert.equal(frame[4], ServerOpcode.MysteryDungeonEventV1);
  const reader = new LegacyPacketReader(frame.subarray(5));
  return JSON.parse(reader.readString());
}
function harness() {
  let run = newRun();
  const repo = {
    async resume(playerId, active) {
      assert.equal(playerId, PLAYER_ID);
      assert.equal(active?.() ?? true, true);
      return run.status === "active" ? run : null;
    },
    async begin() { throw new Error("must-not-start-in-recovery"); },
    async advance(playerId, runId, action, active) {
      assert.equal(playerId, PLAYER_ID);
      assert.equal(runId, RUN_ID);
      assert.equal(action.expectedRevision, run.revision);
      assert.equal(active(), true);
      run = { ...run, revision: run.revision + 1, turn: run.turn + 1 };
      return { accepted: true, run, events: [] };
    },
    async abandon(playerId, runId, revision, active) {
      assert.equal(playerId, PLAYER_ID);
      assert.equal(runId, RUN_ID);
      assert.equal(revision, run.revision);
      assert.equal(active(), true);
      run = { ...run, revision: run.revision + 1, status: "abandoned" };
      return { runId, revision: run.revision,
        status: "abandoned", alreadyAbandoned: false };
    },
  };
  const fence = new DungeonWorldActionFence();
  const recovery = new DungeonLoginRecoveryController(fence,
    new DungeonLoginGate(repo),
    new DungeonResumeCoordinator(fence, repo),
    new DungeonAbandonCoordinator(fence, repo), testProjectDungeonView);
  return { repo, fence, recovery,
    live: new DungeonLiveCommandController(fence, repo, testProjectDungeonView) };
}

test("Recovery phases cannot authenticate world before a durable decision", () => {
  const session = new ServerSession(1, "test");
  session.beginAuthentication();
  session.requireDungeonRecovery();
  assert.equal(session.phase, ServerSessionPhase.DungeonRecovery);
  assert.equal(session.playerId, null);
  assert.equal(session.beginAuthentication(), false);
  assert.throws(() => session.requireDungeonRecovery(), /phase-invalid/);
  session.enterDungeon(PLAYER_ID);
  assert.equal(session.phase, ServerSessionPhase.DungeonActive);
  assert.equal(session.playerId, PLAYER_ID);
  assert.throws(() => session.authenticate(PLAYER_ID), /Cannot authenticate/);
  session.markPacket(100);
  assert.equal(session.isIdleAt(500, 100), true);

  const second = new ServerSession(2, "test");
  second.beginAuthentication();
  second.authenticateAccount(9);
  second.requireDungeonRecovery();
  second.authenticate(PLAYER_ID);
  assert.equal(second.phase, ServerSessionPhase.Authenticated);
});

test("Pre-world and Dungeon phases route only their own command handlers", () => {
  const session = new ServerSession(1, "test");
  const router = new OpcodeRouter(), pending = [], commands = [], readCalls = [];
  registerMysteryDungeonRosterRoutes(router, {
    repository: null, isWorldIdle: () => true, onReserved: () => {},
    async syncWorldPlayer() { readCalls.push("save"); },
    send: () => {},
    isActive: () => false,
    isDungeonActive: current => current === session,
    onRecoveryCommand(current, raw) { pending.push([current, JSON.parse(raw).kind]); },
    onActiveCommand(current, raw) {
      commands.push([current, JSON.parse(raw).kind]); return true;
    },
  }, makeTestDungeonPresence(), testProjectDungeonView);
  session.beginAuthentication();
  session.requireDungeonRecovery();
  request(router, session, { version: 1, kind: "recovery-choice",
    requestId: "recover", choice: "resume" });
  assert.deepEqual(pending, [[session, "recovery-choice"]]);
  assert.deepEqual(commands, []);
  assert.deepEqual(readCalls, []);
  session.enterDungeon(PLAYER_ID);
  request(router, session, { version: 1, kind: "turn", requestId: "turn1",
    action: { type: "wait", expectedRevision: 0 } });
  assert.deepEqual(commands, [[session, "turn"]]);
  request(router, session, { version: 1, kind: "roster", requestId: "r1" });
  assert.deepEqual(commands.at(-1), [session, "roster"],
    "Dungeon-only routing never enters the world roster path");
  assert.deepEqual(readCalls, []);
});

test("Persisted run enters Dungeon-only ownership; commands retain its lease", async () => {
  const h = harness(), session = new ServerSession(3, "test");
  session.beginAuthentication();
  const verdict = await h.recovery.inspect({
    playerId: PLAYER_ID, session, isLive: () => true,
  });
  assert.equal(verdict.allowed, false);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  session.requireDungeonRecovery();
  const stillLive = () => session.phase === ServerSessionPhase.DungeonRecovery ||
    session.phase === ServerSessionPhase.DungeonActive;
  const outcome = await h.recovery.resolve({
    playerId: PLAYER_ID, session, isLive: stillLive,
    isWorldIdle: () => true, onReserved: () => {},
    syncWorldPlayer: async () => {},
  }, "resume", view =>
    h.live.adoptRecovered({ playerId: PLAYER_ID, session, isLive: stillLive }, view));
  assert.equal(outcome.kind, "resume");
  session.enterDungeon(PLAYER_ID);
  assert.equal(h.fence.isOwner(PLAYER_ID, session), true);
  assert.equal(h.fence.phase(PLAYER_ID), "active");
  const sent = [];
  const accepted = h.live.accept(JSON.stringify({
    version: 1, kind: "turn", requestId: "turn1",
    action: { type: "wait", expectedRevision: 0 },
  }), {
    playerId: PLAYER_ID, session, isLive: stillLive,
    isWorldIdle: () => false, onReserved: () => {},
    syncWorldPlayer: async () => { throw new Error("world-not-attached"); },
  }, value => sent.push(packet(value)));
  assert.equal(accepted, true);
  await tick();
  assert.equal(sent[0].kind, "turn");
  assert.equal(sent[0].view.revision, 1);
  assert.equal(h.fence.isOwner(PLAYER_ID, session), true);
  h.live.disconnect(PLAYER_ID, session);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
});

test("Committed pre-world abandonment must pass a fresh inspection to enter world", async () => {
  const h = harness(), session = new ServerSession(4, "test");
  session.beginAuthentication();
  assert.equal((await h.recovery.inspect({
    playerId: PLAYER_ID, session, isLive: () => true,
  })).allowed, false);
  session.requireDungeonRecovery();
  const live = () => session.phase === ServerSessionPhase.DungeonRecovery;
  const outcome = await h.recovery.resolve({
    playerId: PLAYER_ID, session, isLive: live,
    isWorldIdle: () => true, onReserved: () => {},
    syncWorldPlayer: async () => {},
  }, "abandon");
  assert.equal(outcome.kind, "abandon");
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  const checked = await h.recovery.inspect({
    playerId: PLAYER_ID, session, isLive: live,
  });
  assert.deepEqual(checked, { allowed: true });
  session.authenticate(PLAYER_ID);
  assert.equal(session.phase, ServerSessionPhase.Authenticated);
});


test("A world character can transfer to Dungeon only once, without losing identity", () => {
  const world = new ServerSession(10, "test");
  assert.equal(world.beginAuthentication(), true);
  world.authenticate(PLAYER_ID);
  world.transferWorldToDungeon(PLAYER_ID);
  assert.equal(world.phase, ServerSessionPhase.DungeonActive);
  assert.equal(world.playerId, PLAYER_ID);
  assert.throws(() => world.transferWorldToDungeon(PLAYER_ID), /transfer-phase-invalid/);
  assert.throws(() => world.authenticate(PLAYER_ID), /Cannot authenticate/);
  const wrong = new ServerSession(11, "test");
  wrong.beginAuthentication();
  wrong.authenticate(PLAYER_ID);
  assert.throws(() => wrong.transferWorldToDungeon(PLAYER_ID + 1), /transfer-phase-invalid/);
  assert.equal(wrong.phase, ServerSessionPhase.Authenticated);
});
