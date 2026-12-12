import assert from "node:assert/strict";
import test from "node:test";
import { DungeonWorldActionFence } from
  "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";
import { DungeonCoopSessionCoordinator } from
  "../src/mondria-chronicles/modes/mystery-dungeon/coop-session-coordinator.js";

import { beginDungeonCoopExpedition, projectDungeonCoopClientView, stepDungeonCoopExpedition } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
const testDungeonCoop = { begin: beginDungeonCoopExpedition, project: projectDungeonCoopClientView, step: stepDungeonCoopExpedition };

const uuid = n => String(n).padStart(8, "0") + "-0000-4000-8000-000000000001";
const ticket = (instanceId, ids, seed = 1234) => ({
  instanceId, stageId: "tiny-woods", seed,
  members: ids.map(playerId => ({ playerId, individualId: uuid(playerId) })),
});
function setup(ids, fence = new DungeonWorldActionFence(),
  sessions = new DungeonCoopSessionCoordinator(fence, testDungeonCoop)) {
  const participants = ids.map(playerId => {
    const session = {};
    assert.equal(fence.reserve(playerId, session), true);
    assert.equal(fence.activate(playerId, session), true);
    return { playerId, session, isLive: () => true,
      pokemon: { playerId, individualId: uuid(playerId),
        speciesId: [25, 1, 4][playerId % 3] },
    };
  });
  return { fence, sessions, participants };
}

test("co-op room admits exactly three valid locked sessions and serializes one shared revision", () => {
  const h = setup([1, 2, 3]);
  const room = ticket(uuid(99), [1, 2, 3]);
  const first = h.sessions.adopt(room, h.participants);
  assert.equal(first.size, 3);
  assert.deepEqual([...first.keys()], [1, 2, 3]);
  assert.equal(first.get(1).revision, first.get(2).revision);
  assert.equal("seed" in first.get(1), false);
  const step = h.sessions.turn(h.participants[0], { type: "wait", expectedRevision: 0 });
  assert.equal(step.step.accepted, true);
  assert.equal(step.views.get(2).revision, 1);
  assert.equal(h.sessions.turn(h.participants[1], {
    type: "wait", expectedRevision: 0,
  }).step.reason, "stale");
  assert.throws(() => h.sessions.turn({ playerId: 1, session: {}, isLive: () => true },
    { type: "wait", expectedRevision: 1 }), /socket-stale/);
  assert.deepEqual(h.sessions.close(h.participants[1]), [1, 2, 3]);
  assert.equal(h.fence.isLocked(1), false);
  assert.equal(h.fence.isLocked(2), false);
  assert.equal(h.fence.isLocked(3), false);
});

test("two parties stay completely isolated and old socket cannot release a successor", () => {
  const fence = new DungeonWorldActionFence(), service = new DungeonCoopSessionCoordinator(fence, testDungeonCoop);
  const a = setup([1, 2, 3], fence, service);
  const b = setup([4, 5, 6], fence, service);
  service.adopt(ticket(uuid(99), [1, 2, 3]), a.participants);
  service.adopt(ticket(uuid(98), [4, 5, 6], 5555), b.participants);
  service.turn(a.participants[0], { type: "wait", expectedRevision: 0 });
  assert.equal(service.view(b.participants[0]).revision, 0);
  assert.deepEqual(service.close({ playerId: 1, session: {} }), []);
  assert.equal(service.hasPlayer(1), true);
  service.close(a.participants[0]);
  assert.equal(service.hasPlayer(4), true);
  assert.equal(fence.isLocked(4), true);
});

test("handoff rejects swapped Pokémon even if a socket controls the trainer", () => {
  const h = setup([1, 2, 3]);
  const wrong = h.participants.map((member, i) => i === 2 ?
    { ...member, pokemon: { ...member.pokemon, individualId: uuid(777) } } : member);
  assert.throws(() => h.sessions.adopt(ticket(uuid(99), [1, 2, 3]), wrong),
    /ownership-drift/);
  assert.equal(h.sessions.hasPlayer(1), false);
  assert.equal(h.fence.isLocked(1), true);
});
