import assert from "node:assert/strict";
import test from "node:test";
import { LegacyPacketReader, ServerOpcode } from "../src/mondria-chronicles/protocol/index.js";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import {
  dungeonGameSessionFrame, dungeonGameReplyFrame, dungeonGameErrorFrame,
} from "../src/mondria-chronicles/modes/mystery-dungeon/active-event-protocol.js";

const run = beginSkyDungeon({
  runId: "84d84b74-7223-4053-844d-8c320cd16d3e",
  seed: 201, floors: 3,
  pokemon: { individualId: "93f1d17b-1217-4ca2-9ced-74a1d22afc1a",
    speciesId: 25 },
});
const view = projectDungeonClientView(run);
function read(frame: Uint8Array | null) {
  assert.ok(frame);
  assert.equal(frame[4], ServerOpcode.MysteryDungeonEventV1);
  const reader = new LegacyPacketReader(frame.subarray(5));
  const data = JSON.parse(reader.readString());
  assert.equal(reader.remaining, 0);
  return data;
}

test("Server session and turn frames send only fog-filtered projections", () => {
  const session = read(dungeonGameSessionFrame(view, "resume_1"));
  assert.deepEqual(session, {
    version: 1, kind: "session", requestId: "resume_1", view,
  });
  assert.equal("seed" in session.view, false);
  assert.equal("rooms" in session.view.floor, false);
  assert.equal("traps" in session.view, false);
  const turn = read(dungeonGameReplyFrame("dungeon_1", "turn", {
    kind: "turn", accepted: true, view, events: [], closed: false,
  }));
  assert.deepEqual(turn, {
    version: 1, kind: "turn", requestId: "dungeon_1",
    accepted: true, closed: false, view, events: [],
  });
});

test("Rejected turns and abandon exit responses preserve exact request IDs", () => {
  assert.deepEqual(read(dungeonGameReplyFrame("dungeon_2", "turn", {
    kind: "rejected", reason: "STALE", view,
  })), {
    version: 1, kind: "turn", requestId: "dungeon_2",
    accepted: false, closed: false, reason: "STALE", view,
  });
  assert.deepEqual(read(dungeonGameReplyFrame("dungeon_3", "abandon", {
    kind: "rejected", reason: "BUSY", view,
  })), {
    version: 1, kind: "error", requestId: "dungeon_3", code: "BUSY",
  });
  assert.deepEqual(read(dungeonGameReplyFrame("dungeon_4", "abandon", {
    kind: "abandon",
    result: { runId: run.runId, revision: 1, status: "abandoned",
      alreadyAbandoned: false }, closed: true,
  })), {
    version: 1, kind: "abandon", requestId: "dungeon_4",
    status: "abandoned", revision: 1,
  });
  assert.deepEqual(read(dungeonGameErrorFrame("dungeon_5", "UNAVAILABLE")), {
    version: 1, kind: "error", requestId: "dungeon_5", code: "UNAVAILABLE",
  });
  assert.equal(dungeonGameErrorFrame("invalid id", "BUSY"), null);
  assert.throws(() => dungeonGameReplyFrame("dungeon_6", "abandon", {
    kind: "turn", accepted: true, view, events: [], closed: false,
  }), /reply-kind-mismatch/);
});
