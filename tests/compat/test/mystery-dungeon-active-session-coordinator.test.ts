import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonActiveSessionCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/active-session-coordinator.js";
import { DungeonAbandonCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/abandon-coordinator.js";
import { DungeonTurnCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/turn-coordinator.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const RUN_ID = "84d84b74-7223-4053-844d-8c320cd16d3e";
const INDIVIDUAL_ID = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const run = beginSkyDungeon({
  runId: RUN_ID, seed: 201, floors: 3,
  pokemon: { individualId: INDIVIDUAL_ID, speciesId: 25 },
});

function lease(fence: DungeonWorldActionFence, session: object, playerId = 12) {
  assert.equal(fence.reserve(playerId, session), true);
  assert.equal(fence.activate(playerId, session), true);
}
function context(session: object, extra: Record<string, unknown> = {}) {
  return { playerId: 12, session, isLive: () => true, ...extra };
}
function harness() {
  const fence = new DungeonWorldActionFence();
  let turns = 0, exits = 0;
  let stored = run;
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      async advance(playerId, runId, action, current) {
        assert.equal(playerId, 12);
        assert.equal(runId, RUN_ID);
        assert.equal(current(), true);
        turns++;
        stored = { ...stored, turn: stored.turn + 1, revision: stored.revision + 1 };
        assert.equal(action.expectedRevision, stored.revision - 1);
        return { accepted: true, run: stored, events: [] };
      },
    }),
    new DungeonAbandonCoordinator(fence, {
      async abandon(playerId, runId, revision, current) {
        assert.equal(playerId, 12);
        assert.equal(runId, RUN_ID);
        assert.equal(revision, stored.revision);
        assert.equal(current(), true);
        exits++;
        return { runId, revision: revision + 1, status: "abandoned" as const,
          alreadyAbandoned: false };
      },
    }), testProjectDungeonView, projectDungeonForTest,
  );
  return { fence, gateway, getTurns: () => turns, getExits: () => exits };
}

test("Only a live, active, exclusive lease may adopt a fog-filtered Dungeon session", () => {
  const { fence, gateway } = harness();
  const session = {}, attacker = {};
  assert.throws(() => gateway.adopt(context(session), run), /handoff-invalid/);
  fence.reserve(12, session);
  assert.throws(() => gateway.adopt(context(session), run), /handoff-invalid/);
  fence.activate(12, session);
  assert.throws(() => gateway.adopt(context(attacker), run), /handoff-invalid/);
  const view = gateway.adopt(context(session), run);
  assert.equal(view.runId, RUN_ID);
  assert.equal(view.revision, 0);
  assert.equal("seed" in view, false);
  assert.equal("traps" in view, false);
  assert.ok(view.floor.rows.some(row => row.includes("?")));
  assert.throws(() => gateway.adopt(context(session), run), /handoff-invalid/);
  assert.throws(() => gateway.view(context(attacker)), /session-stale/);
  assert.equal(gateway.view(context(session)), view);
  assert.equal(gateway.disconnect(context(attacker)), false);
  assert.equal(fence.isLocked(12), true);
  assert.equal(gateway.disconnect(context(session)), true);
  assert.equal(fence.isLocked(12), false);
});

test("Turns are serialized by exact revision; committed abandonment ends the session", async () => {
  const { fence, gateway, getTurns, getExits } = harness();
  const session = {};
  lease(fence, session);
  gateway.adopt(context(session), run);
  const first = await gateway.turn(context(session), {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(first.kind, "turn");
  if (first.kind === "turn") {
    assert.equal(first.accepted, true);
    assert.equal(first.view.revision, 1);
    assert.equal(first.closed, false);
  }
  const stale = await gateway.turn(context(session), {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(stale.kind, "rejected");
  if (stale.kind === "rejected") assert.equal(stale.reason, "STALE");
  assert.equal(getTurns(), 1);
  const abandoned = await gateway.abandon(context(session), 1);
  assert.equal(abandoned.kind, "abandon");
  if (abandoned.kind === "abandon") {
    assert.equal(abandoned.result.revision, 2);
    assert.equal(abandoned.closed, true);
  }
  assert.equal(getExits(), 1);
  assert.equal(fence.isLocked(12), false);
  await assert.rejects(gateway.turn(context(session), {
    type: "wait", expectedRevision: 1,
  }), /session-stale/);
});

test("Concurrent commands are rejected while an in-flight turn is waiting for storage", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  lease(fence, session);
  let finish!: (run: typeof run) => void;
  const waiting = new Promise<typeof run>(resolve => { finish = resolve; });
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      advance: async (_id, _runId, _action, current) => {
        assert.equal(current(), true);
        return { accepted: true, run: await waiting, events: [] };
      },
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView, projectDungeonForTest,
  );
  gateway.adopt(context(session), run);
  const first = gateway.turn(context(session), { type: "wait", expectedRevision: 0 });
  const concurrent = await gateway.turn(context(session), {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(concurrent.kind, "rejected");
  if (concurrent.kind === "rejected") assert.equal(concurrent.reason, "BUSY");
  const exit = await gateway.abandon(context(session), 0);
  assert.equal(exit.kind, "rejected");
  if (exit.kind === "rejected") assert.equal(exit.reason, "BUSY");
  finish({ ...run, revision: 1, turn: 1 });
  assert.equal((await first).kind, "turn");
  assert.equal(fence.phase(12), "active");
  gateway.disconnect(context(session));
});

test("Stale in-flight socket cannot send a turn result or clear its replacement's lease", async () => {
  const fence = new DungeonWorldActionFence();
  const former = {}, replacement = {};
  lease(fence, former);
  let finish!: (run: typeof run) => void;
  const waiting = new Promise<typeof run>(resolve => { finish = resolve; });
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      advance: async () => ({ accepted: true, run: await waiting, events: [] }),
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView, projectDungeonForTest,
  );
  gateway.adopt(context(former), run);
  const pending = gateway.turn(context(former), { type: "wait", expectedRevision: 0 });
  assert.equal(gateway.disconnect(context(former)), true);
  lease(fence, replacement);
  gateway.adopt(context(replacement), run);
  finish({ ...run, revision: 1, turn: 1 });
  await assert.rejects(pending, /session-stale/);
  assert.equal(fence.isOwner(12, replacement), true);
  assert.equal(fence.phase(12), "active");
  gateway.disconnect(context(replacement));
});

test("Terminal turn closes only the owner and returns no main-world authorization", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  lease(fence, session);
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      advance: async () => ({
        accepted: true, run: { ...run, revision: 1, turn: 1,
          status: "cleared" as const }, events: [],
      }),
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView, projectDungeonForTest,
  );
  gateway.adopt(context(session), run);
  const completed = await gateway.turn(context(session), {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(completed.kind, "turn");
  if (completed.kind === "turn") {
    assert.equal(completed.closed, true);
    assert.equal(completed.view.status, "cleared");
  }
  assert.equal(fence.isLocked(12), false);
  assert.throws(() => gateway.view(context(session)), /session-stale/);
});

test("A released terminal lease cannot leave an obsolete in-memory session blocking a successor", () => {
  const { fence, gateway } = harness();
  const former = {}, successor = {};
  lease(fence, former);
  gateway.adopt(context(former), run);
  // Emulate the narrow interval after a successful DB exit released the
  // lease, but before the old asynchronous reply removed its session record.
  assert.equal(fence.release(12, former), true);
  lease(fence, successor);
  gateway.adopt(context(successor), run);
  assert.equal(gateway.disconnect(context(former)), false);
  assert.equal(fence.isOwner(12, successor), true);
  assert.equal(gateway.view(context(successor)).runId, RUN_ID);
  gateway.disconnect(context(successor));
});

test("Remote projection cannot publish an obsolete socket turn after a replacement login", async () => {
  const fence = new DungeonWorldActionFence();
  const former = {}, replacement = {};
  lease(fence, former);
  let resolveProjection!: (value: ReturnType<DungeonActiveSessionCoordinator["view"]>) => void;
  const projection = new Promise<ReturnType<DungeonActiveSessionCoordinator["view"]>>(
    resolve => { resolveProjection = resolve; });
  let projecting!: () => void;
  const called = new Promise<void>(resolve => { projecting = resolve; });
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      advance: async () => ({
        accepted: true as const,
        run: { ...run, revision: 1, turn: 1 }, events: [],
      }),
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }),
    async () => { projecting(); return projection; }, projectDungeonForTest,
  );
  gateway.adopt(context(former), run);
  const oldView = gateway.view(context(former));
  const pending = gateway.turn(context(former), {
    type: "wait", expectedRevision: 0,
  });
  await called;
  assert.equal(gateway.disconnect(context(former)), true);
  lease(fence, replacement);
  gateway.adopt(context(replacement), run);
  resolveProjection({ ...oldView, revision: 1 });
  await assert.rejects(pending, /dungeon-active-session-stale/);
  assert.equal(gateway.view(context(replacement)).revision, 0);
  assert.equal(fence.isOwner(12, replacement), true);
  gateway.disconnect(context(replacement));
});

test("Invalid asynchronous Dungeon projection cannot update the live session", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  lease(fence, session);
  const gateway = new DungeonActiveSessionCoordinator(
    fence,
    new DungeonTurnCoordinator(fence, {
      advance: async () => ({
        accepted: true as const,
        run: { ...run, revision: 1, turn: 1 }, events: [],
      }),
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }),
    async () => ({ ...gateway.view(context(session)), revision: 100 }), projectDungeonForTest,
  );
  gateway.adopt(context(session), run);
  await assert.rejects(gateway.turn(context(session), {
    type: "wait", expectedRevision: 0,
  }), /dungeon-active-projection-drift/);
  assert.equal(fence.isLocked(12), false);
});
