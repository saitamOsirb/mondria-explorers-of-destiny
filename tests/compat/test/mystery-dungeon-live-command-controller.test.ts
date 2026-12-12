import assert from "node:assert/strict";
import test from "node:test";
import { LegacyPacketReader, ServerOpcode } from "../src/mondria-chronicles/protocol/index.js";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DungeonLiveCommandController } from "../src/mondria-chronicles/modes/mystery-dungeon/live-command-controller.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";

import { projectDungeonClientView as projectDungeonForTest } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
const testProjectDungeonView = async (run: Parameters<typeof projectDungeonForTest>[0]) => projectDungeonForTest(run);

const PLAYER_ID = 64;
const INDIVIDUAL_ID = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";
const RUN_ID = "84d84b74-7223-4053-844d-8c320cd16d3e";
const original = beginSkyDungeon({
  runId: RUN_ID, seed: 201, floors: 3,
  pokemon: { individualId: INDIVIDUAL_ID, speciesId: 25 },
});
const tick = () => new Promise(resolve => setImmediate(resolve));
const cmd = (kind, requestId, additional = {}) =>
  JSON.stringify({ version: 1, kind, requestId, ...additional });
function unpack(packet) {
  assert.equal(packet[4], ServerOpcode.MysteryDungeonEventV1);
  const reader = new LegacyPacketReader(packet.subarray(5));
  const result = JSON.parse(reader.readString());
  assert.equal(reader.remaining, 0);
  return result;
}

function harness(beginError = null) {
  const fence = new DungeonWorldActionFence();
  const calls = [];
  const sent = [];
  let run = original, alive = true, idle = true;
  let worldAttached = true, dungeonAttached = false, aborted = false;
  let finishNextTurn = false;
  const session = {};
  const repository = {
    async begin(playerId, individualId, current) {
      calls.push(["begin", playerId, individualId]);
      assert.equal(current(), true);
      if (beginError) throw beginError;
      return run;
    },
    async advance(playerId, runId, action, current) {
      calls.push(["advance", playerId, runId, action.expectedRevision]);
      assert.equal(current(), true);
      run = { ...run, revision: run.revision + 1, turn: run.turn + 1,
        status: finishNextTurn ? "cleared" : "active" };
      return { accepted: true, run, events: [] };
    },
    async abandon(playerId, runId, expectedRevision, current) {
      calls.push(["abandon", playerId, runId, expectedRevision]);
      assert.equal(current(), true);
      return { runId, revision: expectedRevision + 1,
        status: "abandoned", alreadyAbandoned: false };
    },
  };
  const controller = new DungeonLiveCommandController(fence, repository, testProjectDungeonView);
  const context = {
    playerId: PLAYER_ID, session,
    isLive: () => alive,
    isWorldIdle: () => idle,
    onReserved: () => calls.push(["reserved"]),
    syncWorldPlayer: async playerId => { calls.push(["saved", playerId]); },
    onCommittedStart: () => {
      assert.equal(fence.phase(PLAYER_ID), "active");
      assert.equal(worldAttached, true);
      assert.equal(dungeonAttached, false);
      worldAttached = false;
      dungeonAttached = true;
      calls.push(["world-detached"]);
    },
    abortCommittedStart: () => {
      aborted = true;
      alive = false;
      worldAttached = false;
      dungeonAttached = false;
      calls.push(["socket-closed"]);
    },
  };
  return { fence, calls, sent, controller, context, session,
    send: packet => {
      const event = unpack(packet);
      if (event.kind === "session") {
        assert.equal(worldAttached, false, "Dungeon frame cannot precede world removal");
        assert.equal(dungeonAttached, true);
      }
      sent.push(event);
    },
    worldAttached: () => worldAttached,
    dungeonAttached: () => dungeonAttached,
    aborted: () => aborted,
    setAlive: value => { alive = value; },
    setIdle: value => { idle = value; },
    setFinishOnTurn: () => { finishNextTurn = true; } };
}

test("Authenticated socket starts, advances, and abandons by authoritative run identity", async () => {
  const h = harness();
  assert.equal(h.controller.accept(cmd("start", "s1", {
    individualId: INDIVIDUAL_ID,
  }), h.context, h.send), true);
  assert.equal(h.fence.phase(PLAYER_ID), "pending");
  await tick();
  assert.equal(h.fence.phase(PLAYER_ID), "active");
  assert.equal(h.worldAttached(), false);
  assert.equal(h.dungeonAttached(), true);
  assert.equal(h.calls[3][0], "world-detached");
  assert.deepEqual(h.calls.slice(0, 3), [
    ["reserved"], ["saved", PLAYER_ID], ["begin", PLAYER_ID, INDIVIDUAL_ID],
  ]);
  assert.equal(h.sent[0].kind, "session");
  assert.equal(h.sent[0].requestId, "s1");
  assert.equal(h.sent[0].view.runId, RUN_ID);
  assert.equal("seed" in h.sent[0].view, false);
  assert.ok(h.sent[0].view.floor.rows.some(row => row.includes("?")));

  assert.equal(h.controller.accept(cmd("turn", "t1", {
    action: { type: "wait", expectedRevision: 0 },
  }), h.context, h.send), true);
  await tick();
  assert.deepEqual(h.sent[1], {
    version: 1, kind: "turn", requestId: "t1", accepted: true,
    closed: false, view: h.sent[1].view, events: [],
  });
  assert.equal(h.sent[1].view.revision, 1);

  assert.equal(h.controller.accept(cmd("turn", "old", {
    action: { type: "wait", expectedRevision: 0 },
  }), h.context, h.send), true);
  await tick();
  assert.equal(h.sent[2].accepted, false);
  assert.equal(h.sent[2].reason, "STALE");
  assert.equal(h.calls.filter(call => call[0] === "advance").length, 1);

  assert.equal(h.controller.accept(cmd("abandon", "a1", {
    expectedRevision: 1,
  }), h.context, h.send), true);
  await tick();
  assert.equal(h.sent[3].kind, "abandon");
  assert.equal(h.sent[3].revision, 2);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  assert.equal(h.controller.hasFinishedSession(PLAYER_ID, h.session), true);
  assert.deepEqual(h.calls.find(call => call[0] === "abandon"),
    ["abandon", PLAYER_ID, RUN_ID, 1]);
  h.controller.accept(cmd("start", "repeat", { individualId: INDIVIDUAL_ID }),
    h.context, h.send);
  await tick();
  assert.equal(h.sent[4].code, "UNAVAILABLE",
    "Terminal socket must return through a new login");
  assert.equal(h.calls.filter(call => call[0] === "begin").length, 1);
  h.controller.disconnect(PLAYER_ID, h.session);
  assert.equal(h.controller.hasFinishedSession(PLAYER_ID, h.session), false);
});

test("Malformed or spoofed commands cannot enter the mutation route", async () => {
  const h = harness();
  const inputs = [
    '{"version":1,"kind":"turn","requestId":"bad","playerId":64}',
    cmd("start", "wrong", { individualId: INDIVIDUAL_ID, playerId: 123 }),
    cmd("abandon", "wrong", { expectedRevision: 0, runId: RUN_ID }),
    cmd("turn", "wrong", { action: { type: "wait", expectedRevision: 0, seed: 8 } }),
  ];
  for (const raw of inputs) assert.equal(h.controller.accept(raw, h.context, h.send), false);
  await tick();
  assert.deepEqual(h.calls, []);
  assert.deepEqual(h.sent, []);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
});

test("Busy world and interrupted save cannot commit a Dungeon start", async () => {
  const h = harness();
  h.setIdle(false);
  assert.equal(h.controller.accept(cmd("start", "busy", {
    individualId: INDIVIDUAL_ID,
  }), h.context, h.send), true);
  await tick();
  assert.equal(h.sent[0].kind, "error");
  assert.equal(h.sent[0].code, "WORLD_BUSY");
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  assert.deepEqual(h.calls, []);

  const h2 = harness();
  h2.context.syncWorldPlayer = async () => { throw new Error("secret-postgres-error"); };
  h2.controller.accept(cmd("start", "save_err", { individualId: INDIVIDUAL_ID }),
    h2.context, h2.send);
  await tick();
  assert.equal(h2.sent[0].code, "UNAVAILABLE");
  assert.equal(JSON.stringify(h2.sent).includes("postgres"), false);
  assert.equal(h2.fence.isLocked(PLAYER_ID), false);
});

test("Disconnected owner cannot publish a delayed admission or unlock successor", async () => {
  const h = harness();
  let finish;
  h.context.syncWorldPlayer = async () => new Promise(resolve => { finish = resolve; });
  h.controller.accept(cmd("start", "late", { individualId: INDIVIDUAL_ID }),
    h.context, h.send);
  assert.equal(h.fence.phase(PLAYER_ID), "pending");
  h.setAlive(false);
  h.fence.release(PLAYER_ID, h.session);
  const replacement = {};
  assert.equal(h.fence.reserve(PLAYER_ID, replacement), true);
  assert.equal(h.fence.activate(PLAYER_ID, replacement), true);
  finish();
  await tick();
  assert.deepEqual(h.sent, []);
  assert.equal(h.fence.isOwner(PLAYER_ID, replacement), true);
  assert.equal(h.controller.disconnect(PLAYER_ID, h.session), false);
  assert.equal(h.fence.isOwner(PLAYER_ID, replacement), true);
});

test("A committed start that cannot detach the world closes its original socket", async () => {
  const h = harness();
  h.context.onCommittedStart = () => { throw new Error("world-detach-failed"); };
  h.controller.accept(cmd("start", "failed", { individualId: INDIVIDUAL_ID }),
    h.context, h.send);
  await tick();
  assert.equal(h.aborted(), true);
  assert.equal(h.worldAttached(), false);
  assert.equal(h.dungeonAttached(), false);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  assert.equal(h.sent.length, 0, "No Dungeon success is emitted from a failed handoff");
  assert.deepEqual(h.calls.at(-1), ["socket-closed"]);
});

test("A committed session frame delivery failure still closes the Dungeon socket", async () => {
  const h = harness();
  h.controller.accept(cmd("start", "no-frame", { individualId: INDIVIDUAL_ID }),
    h.context, () => { throw new Error("transport-failure"); });
  await tick();
  assert.equal(h.worldAttached(), false);
  assert.equal(h.aborted(), true);
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
});


test("A final turn delivers the terminal reply after the lease is released", async () => {
  const h = harness();
  h.controller.accept(cmd("start", "begin", { individualId: INDIVIDUAL_ID }),
    h.context, h.send);
  await tick();
  h.setFinishOnTurn();
  h.controller.accept(cmd("turn", "final", {
    action: { type: "wait", expectedRevision: 0 },
  }), h.context, h.send);
  await tick();
  assert.equal(h.fence.isLocked(PLAYER_ID), false);
  assert.equal(h.sent[1].kind, "turn");
  assert.equal(h.sent[1].closed, true);
  assert.equal(h.sent[1].view.status, "cleared");
  assert.equal(h.controller.hasFinishedSession(PLAYER_ID, h.session), true);
  assert.equal(h.worldAttached(), false);
});

test("locked narrative admission returns correlated STORY_LOCKED and keeps world attached",async()=>{
  const h=harness(new Error("dungeon-stage-locked"));
  assert.equal(h.controller.accept(cmd("start","locked_story",{
    individualId:INDIVIDUAL_ID,stageId:"thunderwave-cave",
  }),h.context,h.send),true);
  await tick();
  assert.deepEqual(h.sent,[{version:1,kind:"error",requestId:"locked_story",code:"STORY_LOCKED"}]);
  assert.equal(h.fence.isLocked(PLAYER_ID),false);
  assert.equal(h.worldAttached(),true);
  assert.equal(h.dungeonAttached(),false);
});

test("Replayed terminal turn never reaches the authoritative mutation route twice", async () => {
  const h = harness();
  h.controller.accept(cmd("start", "begin", { individualId: INDIVIDUAL_ID }), h.context, h.send);
  await tick();
  h.setFinishOnTurn();
  const final = cmd("turn", "final", { action: { type: "wait", expectedRevision: 0 } });
  h.controller.accept(final, h.context, h.send);
  await tick();
  h.controller.accept(final, h.context, h.send);
  h.controller.accept(cmd("turn", "retry", { action: { type: "wait", expectedRevision: 0 } }), h.context, h.send);
  await tick();
  assert.equal(h.calls.filter(call => call[0] === "advance").length, 1);
  assert.equal(h.sent.filter(event => event.kind === "turn" && event.closed && event.accepted).length, 1);
  assert.equal(h.controller.hasFinishedSession(PLAYER_ID, h.session), true);
});
