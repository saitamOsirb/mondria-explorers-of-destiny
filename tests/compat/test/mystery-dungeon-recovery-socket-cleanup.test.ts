import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonLoginGate } from "../src/mondria-chronicles/modes/mystery-dungeon/login-gate.js";
import { DungeonResumeCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/resume-coordinator.js";
import { DungeonAbandonCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/abandon-coordinator.js";
import { DungeonLoginRecoveryController } from "../src/mondria-chronicles/modes/mystery-dungeon/login-recovery-controller.js";
import { DungeonLiveCommandController } from "../src/mondria-chronicles/modes/mystery-dungeon/live-command-controller.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { releaseDungeonRecoverySocketLease } from "../src/mondria-chronicles/modes/mystery-dungeon/recovery-socket-cleanup.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const PLAYER_ID = 12;
const run = beginSkyDungeon({
  runId: "84d84b74-7223-4053-844d-8c320cd16d3e",
  seed: 201, floors: 3,
  pokemon: {
    individualId: "93f1d17b-1217-4ca2-9ced-74a1d22afc1a",
    speciesId: 25,
  },
});

function context(session, isLive = () => true) {
  return {
    playerId: PLAYER_ID, session, isLive, isWorldIdle: () => true,
    onReserved: () => {}, syncWorldPlayer: async () => {},
  };
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test("A forced replacement immediately reclaims a pending recovery lease", async () => {
  const fence = new DungeonWorldActionFence();
  const former = {}, replacement = {};
  const delayed = deferred();
  let resumed = 0;
  let oldCallback;
  const recovery = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, {
      resume: async (_playerId, active) => {
        resumed++;
        if (resumed === 1) {
          oldCallback = active;
          return delayed.promise;
        }
        return run;
      },
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView,
  );

  await recovery.inspect(context(former));
  const old = recovery.resolve(context(former), "resume");
  await new Promise(done => setImmediate(done));
  assert.equal(fence.phase(PLAYER_ID), "pending");
  assert.equal(oldCallback(), true);

  // Server force-login invalidates the original ticket, then revokes only
  // that socket's in-flight lease before inspecting its replacement.
  recovery.dismiss(former);
  releaseDungeonRecoverySocketLease(fence, null, PLAYER_ID, former);
  assert.equal(oldCallback(), false);
  assert.equal(fence.isLocked(PLAYER_ID), false);

  const verdict = await recovery.inspect(context(replacement));
  assert.equal(verdict.allowed, false);
  assert.equal((await recovery.resolve(context(replacement), "resume")).kind, "resume");
  assert.equal(fence.isOwner(PLAYER_ID, replacement), true);
  assert.equal(fence.phase(PLAYER_ID), "active");

  delayed.resolve(run);
  await assert.rejects(old, /dungeon-admission-session-stale/);
  assert.equal(fence.isOwner(PLAYER_ID, replacement), true);
  assert.equal(fence.phase(PLAYER_ID), "active");
  releaseDungeonRecoverySocketLease(fence, null, PLAYER_ID, replacement);
});

test("A disconnected pre-world abandonment cannot commit after its lease is revoked", async () => {
  const fence = new DungeonWorldActionFence();
  const former = {}, replacement = {};
  const blockedCommit = deferred();
  let committed = 0;
  let activeCheck;
  const recovery = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, {
      resume: async () => { throw new Error("unexpected-resume"); },
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async (_playerId, runId, revision, active) => {
        activeCheck = active;
        await blockedCommit.promise;
        if (!active()) throw new Error("dungeon-abandon-session-stale");
        committed++;
        return { runId, revision: revision + 1, status: "abandoned",
          alreadyAbandoned: false };
      },
    }), testProjectDungeonView,
  );

  await recovery.inspect(context(former));
  const old = recovery.resolve(context(former), "abandon");
  await new Promise(done => setImmediate(done));
  assert.equal(fence.isOwner(PLAYER_ID, former), true);
  assert.equal(activeCheck(), true);

  // The pre-world socket has no world player attached, but still owns a lease.
  recovery.dismiss(former);
  releaseDungeonRecoverySocketLease(fence, null, PLAYER_ID, former);
  assert.equal(activeCheck(), false);
  assert.equal(fence.reserve(PLAYER_ID, replacement), true);
  blockedCommit.resolve();
  await assert.rejects(old, /dungeon-abandon-session-stale/);
  assert.equal(committed, 0);
  assert.equal(fence.isOwner(PLAYER_ID, replacement), true);
  releaseDungeonRecoverySocketLease(fence, null, PLAYER_ID, former);
  assert.equal(fence.isOwner(PLAYER_ID, replacement), true);
  releaseDungeonRecoverySocketLease(fence, null, PLAYER_ID, replacement);
});

test("A force-revoked adopted run cannot erase the successor's active state", () => {
  const fence = new DungeonWorldActionFence();
  const live = new DungeonLiveCommandController(fence, {}, testProjectDungeonView);
  const former = {}, replacement = {};
  const view = projectDungeonClientView(run);
  const socket = session => ({
    playerId: PLAYER_ID, session, isLive: () => true,
  });

  assert.equal(fence.reserve(PLAYER_ID, former), true);
  assert.equal(fence.activate(PLAYER_ID, former), true);
  live.adoptRecovered(socket(former), view);

  releaseDungeonRecoverySocketLease(fence, live, PLAYER_ID, former);
  assert.equal(live.disconnect(PLAYER_ID, former), false);
  assert.equal(fence.isLocked(PLAYER_ID), false);

  assert.equal(fence.reserve(PLAYER_ID, replacement), true);
  assert.equal(fence.activate(PLAYER_ID, replacement), true);
  live.adoptRecovered(socket(replacement), view);
  // A delayed disconnect from former must neither evict its replacement
  // from the in-memory Dungeon controller nor unlock its active lease.
  releaseDungeonRecoverySocketLease(fence, live, PLAYER_ID, former);
  assert.equal(fence.isOwner(PLAYER_ID, replacement), true);
  assert.equal(fence.phase(PLAYER_ID), "active");
  assert.equal(live.disconnect(PLAYER_ID, replacement), true);
  assert.equal(fence.isLocked(PLAYER_ID), false);
});
