import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonLoginGate } from "../src/mondria-chronicles/modes/mystery-dungeon/login-gate.js";
import { DungeonResumeCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/resume-coordinator.js";
import { DungeonAbandonCoordinator } from "../src/mondria-chronicles/modes/mystery-dungeon/abandon-coordinator.js";
import { DungeonLoginRecoveryController } from "../src/mondria-chronicles/modes/mystery-dungeon/login-recovery-controller.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const RUN_ID = "84d84b74-7223-4053-844d-8c320cd16d3e";
const INDIVIDUAL_ID = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const run = beginSkyDungeon({
  runId: RUN_ID, seed: 201, floors: 3,
  pokemon: { individualId: INDIVIDUAL_ID, speciesId: 25 },
});

function context(session: object, overrides: Record<string, unknown> = {}) {
  return {
    playerId: 12, session, isLive: () => true, isWorldIdle: () => true,
    onReserved: () => {}, syncWorldPlayer: async () => {}, ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (result: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

function harness() {
  const fence = new DungeonWorldActionFence();
  let stored: typeof run | null = run;
  let commits = 0;
  let reads = 0;
  const gate = new DungeonLoginGate({
    async resume(_playerId, current) {
      assert.equal(current(), true);
      reads++;
      return stored;
    },
  });
  const resume = new DungeonResumeCoordinator(fence, {
    async resume(_playerId, valid) {
      assert.equal(valid(), true);
      return stored;
    },
  });
  const abandon = new DungeonAbandonCoordinator(fence, {
    async abandon(_playerId, runId, revision, valid) {
      assert.equal(valid(), true);
      assert.equal(runId, RUN_ID);
      assert.equal(revision, 0);
      stored = null;
      commits++;
      return { runId, revision: 1, status: "abandoned" as const,
        alreadyAbandoned: false };
    },
  });
  return {
    fence, controller: new DungeonLoginRecoveryController(fence, gate, resume, abandon, testProjectDungeonView),
    setStored: (value: typeof run | null) => { stored = value; },
    getCommits: () => commits, getReads: () => reads,
  };
}

test("A trainer without a durable run is allowed into the world with no recovery ticket", async () => {
  const { controller, fence, setStored } = harness();
  setStored(null);
  const session = {};
  assert.deepEqual(await controller.inspect(context(session)), { allowed: true });
  await assert.rejects(controller.resolve(context(session), "abandon"),
    /dungeon-recovery-inspection-required/);
  assert.equal(fence.isLocked(12), false);
});

test("A saved expedition must be abandoned before a fresh world-entry verdict", async () => {
  const { controller, fence, getCommits, getReads } = harness();
  const session = {}, events: string[] = [];
  const inspected = await controller.inspect(context(session));
  assert.deepEqual(inspected, {
    allowed: false, reason: "ACTIVE_DUNGEON", runId: RUN_ID, revision: 0,
  });
  const oldContinuation = fence.snapshotWorldContinuation(12);
  const result = await controller.resolve(context(session, {
    onReserved: () => { events.push("fence"); },
    syncWorldPlayer: async () => { events.push("sync"); },
  }), "abandon");
  assert.equal(result.kind, "abandon");
  if (result.kind === "abandon") {
    assert.equal(result.result.revision, 1);
    assert.equal(result.result.alreadyAbandoned, false);
  }
  assert.deepEqual(events, ["fence", "sync"]);
  assert.equal(getCommits(), 1);
  assert.equal(fence.isLocked(12), false);
  assert.equal(fence.mayContinueWorld(12, oldContinuation), false);
  // The result alone does not authorize world attachment; inspect again.
  await assert.rejects(controller.resolve(context(session), "abandon"),
    /dungeon-recovery-inspection-required/);
  assert.deepEqual(await controller.inspect(context(session)), { allowed: true });
  assert.equal(getReads(), 2);
});

test("Resume returns only visible map data and retains the active world lease", async () => {
  const { controller, fence } = harness();
  const session = {};
  await controller.inspect(context(session));
  const result = await controller.resolve(context(session), "resume");
  assert.equal(result.kind, "resume");
  if (result.kind === "resume") {
    assert.equal(result.view.runId, RUN_ID);
    assert.equal(result.view.revision, 0);
    assert.equal(result.view.hero.individualId, INDIVIDUAL_ID);
    assert.equal("seed" in result.view, false);
    assert.equal("rooms" in result.view.floor, false);
    assert.equal("traps" in result.view, false);
    assert.ok(result.view.floor.rows.some(row => row.includes("?")));
  }
  assert.equal(fence.isOwner(12, session), true);
  assert.equal(fence.phase(12), "active");
  await assert.rejects(controller.inspect(context(session)),
    /dungeon-recovery-world-busy/);
  assert.equal(fence.release(12, session), true);
});

test("Revision drift after inspection releases a resumed lease and requires reinspection", async () => {
  const { controller, fence, setStored } = harness();
  const session = {};
  await controller.inspect(context(session));
  setStored({ ...run, revision: 1 });
  await assert.rejects(controller.resolve(context(session), "resume"),
    /dungeon-recovery-revision-changed/);
  assert.equal(fence.isLocked(12), false);
  await assert.rejects(controller.resolve(context(session), "resume"),
    /dungeon-recovery-inspection-required/);
  assert.deepEqual(await controller.inspect(context(session)), {
    allowed: false, reason: "ACTIVE_DUNGEON", runId: RUN_ID, revision: 1,
  });
});

test("A competing resolve from the same socket cannot repeat an in-flight choice", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  const pending = deferred<typeof run | null>();
  let calls = 0;
  const controller = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, {
      resume: async (_id, active) => {
        assert.equal(active(), true);
        calls++;
        return pending.promise;
      },
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView,
  );
  await controller.inspect(context(session));
  const first = controller.resolve(context(session), "resume");
  await new Promise<void>(done => setImmediate(done));
  await assert.rejects(controller.resolve(context(session), "abandon"),
    /dungeon-recovery-choice-busy/);
  assert.equal(calls, 1);
  pending.resolve(run);
  const result = await first;
  assert.equal(result.kind, "resume");
  assert.equal(calls, 1);
  fence.release(12, session);
});

test("Force-login invalidates an old pending choice without unlocking its successor", async () => {
  const fence = new DungeonWorldActionFence();
  const former = {}, replacement = {};
  const pending = deferred<typeof run | null>();
  let callback!: () => boolean;
  const controller = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, {
      resume: async (_id, active) => {
        callback = active;
        return pending.promise;
      },
    }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView,
  );
  await controller.inspect(context(former));
  const old = controller.resolve(context(former), "resume");
  await new Promise<void>(done => setImmediate(done));
  assert.equal(callback(), true);
  controller.dismiss(former);
  assert.equal(callback(), false);
  assert.equal(fence.release(12, former), true);
  assert.equal(fence.reserve(12, replacement), true);
  pending.resolve(run);
  await assert.rejects(old, /dungeon-admission-session-stale/);
  assert.equal(fence.isOwner(12, replacement), true);
  assert.equal(fence.phase(12), "pending");
  fence.release(12, replacement);
});

test("A later inspection invalidates an earlier asynchronous verdict on the same socket", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  const old = deferred<typeof run | null>();
  let reads = 0;
  const controller = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({
      resume: async () => (++reads === 1 ? old.promise : Promise.resolve(run)),
    }),
    new DungeonResumeCoordinator(fence, { resume: async () => run }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }), testProjectDungeonView,
  );
  const first = controller.inspect(context(session));
  const second = await controller.inspect(context(session));
  assert.equal(second.allowed, false);
  old.resolve(run);
  await assert.rejects(first, /dungeon-login-session-stale/);
  assert.equal(reads, 2);
  // Only the latest inspection produced a usable ticket.
  const result = await controller.resolve(context(session), "resume");
  assert.equal(result.kind, "resume");
  fence.release(12, session);
});

test("Invalid choice or changed character cannot act on a recovery ticket", async () => {
  const { controller, fence, getCommits } = harness();
  const session = {};
  await controller.inspect(context(session));
  await assert.rejects(controller.resolve(context(session), "delete" as "abandon"),
    /dungeon-recovery-invalid-choice/);
  await assert.rejects(controller.resolve({ ...context(session), playerId: 13 }, "abandon"),
    /dungeon-recovery-inspection-required/);
  assert.equal(getCommits(), 0);
  assert.equal(fence.isLocked(12), false);
  const result = await controller.resolve(context(session), "abandon");
  assert.equal(result.kind, "abandon");
});

test("Unavailable world entry and dead socket fail without persisting a recovery decision", async () => {
  const { controller, fence, getCommits } = harness();
  const session = {};
  await controller.inspect(context(session));
  await assert.rejects(controller.resolve(context(session, {
    isWorldIdle: () => false,
  }), "abandon"), /dungeon-world-busy/);
  assert.equal(getCommits(), 0);
  assert.equal(fence.isLocked(12), false);
  await assert.rejects(controller.resolve(context(session), "abandon"),
    /dungeon-recovery-inspection-required/);
  await assert.rejects(controller.inspect(context(session, {
    isLive: () => false,
  })), /dungeon-login-session-stale/);
});

test("A failed synchronous recovery handoff releases the active lease and consumes its ticket", async () => {
  const { controller, fence } = harness();
  const session = {};
  await controller.inspect(context(session));
  await assert.rejects(controller.resolve(context(session), "resume", () => {
    assert.equal(fence.phase(12), "active");
    throw new Error("dedicated-runtime-not-ready");
  }), /dedicated-runtime-not-ready/);
  assert.equal(fence.isLocked(12), false);
  await assert.rejects(controller.resolve(context(session), "resume"),
    /dungeon-recovery-inspection-required/);
});

test("A successful synchronous recovery handoff owns the lease before responding", async () => {
  const { controller, fence } = harness();
  const session = {};
  await controller.inspect(context(session));
  let adopted = false;
  const resolved = await controller.resolve(context(session), "resume", view => {
    assert.equal(view.runId, RUN_ID);
    assert.equal(view.revision, 0);
    assert.equal(fence.isOwner(12, session), true);
    adopted = true;
  });
  assert.equal(adopted, true);
  assert.equal(resolved.kind, "resume");
  assert.equal(fence.phase(12), "active");
  fence.release(12, session);
});

test("Remote recovery projection failure releases only the original Dungeon lease", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  const controller = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, { resume: async () => run }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }),
    async () => { throw new Error("explorers-internal-disconnected"); },
  );
  await controller.inspect(context(session));
  await assert.rejects(controller.resolve(context(session), "resume"),
    /explorers-internal-disconnected/);
  assert.equal(fence.isLocked(12), false);
  await assert.rejects(controller.resolve(context(session), "resume"),
    /dungeon-recovery-inspection-required/);
});

test("Remote recovery rejects projection drift and releases the reservation", async () => {
  const fence = new DungeonWorldActionFence();
  const session = {};
  const controller = new DungeonLoginRecoveryController(
    fence,
    new DungeonLoginGate({ resume: async () => run }),
    new DungeonResumeCoordinator(fence, { resume: async () => run }),
    new DungeonAbandonCoordinator(fence, {
      abandon: async () => { throw new Error("unexpected-abandon"); },
    }),
    async source => ({
      ...(await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js"))
        .projectDungeonClientView(source),
      revision: source.revision + 1,
    }),
  );
  await controller.inspect(context(session));
  await assert.rejects(controller.resolve(context(session), "resume"),
    /dungeon-recovery-projection-drift/);
  assert.equal(fence.isLocked(12), false);
});

test("Lapis Cave recovery preserves the exact authoritative floor, revision and remaining supplies",async()=>{
  const {controller,fence,setStored}=harness();
  const lapis=beginSkyDungeon({runId:RUN_ID,seed:401,stageId:"lapis-cave",
    pokemon:{individualId:INDIVIDUAL_ID,speciesId:25}});
  const {stepSkyDungeon}=await import("../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js");
  const consumed=stepSkyDungeon({...lapis,belly:45,enemies:[]},
    {type:"use-item",kind:"ration",expectedRevision:lapis.revision});
  assert.ok(consumed.accepted);
  const advanced=stepSkyDungeon({...consumed.run,hero:{...consumed.run.hero,...consumed.run.floor.stairs}},
    {type:"stairs",expectedRevision:consumed.run.revision});
  assert.ok(advanced.accepted);
  setStored(advanced.run);
  const session={};
  assert.deepEqual(await controller.inspect(context(session)),{allowed:false,reason:"ACTIVE_DUNGEON",runId:RUN_ID,revision:advanced.run.revision});
  const result=await controller.resolve(context(session),"resume");
  assert.ok(result.kind==="resume");
  assert.equal(result.view.dungeonId,"lapis-cave");
  assert.equal(result.view.floorNumber,2);
  assert.equal(result.view.totalFloors,14);
  assert.equal(result.view.revision,advanced.run.revision);
  assert.deepEqual(result.view.bag,advanced.run.bag);
  assert.equal(result.view.bag.some(entry=>entry.kind==="ration"),false);
  assert.equal(fence.isOwner(12,session),true);
});
