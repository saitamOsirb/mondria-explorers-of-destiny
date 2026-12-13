import assert from "node:assert/strict";
import test from "node:test";
import { DungeonRescueLobbyGateway, decodeDungeonRescueLobbyCommand } from
  "../src/mondria-explorers-of-destiny/contexts/lobby/rescue-lobby-gateway.js";
import { DungeonRescueMatchmaker } from
  "../src/mondria-explorers-of-destiny/contexts/lobby/rescue-matchmaking.js";

const A = "113daf46-93cb-44b1-885f-ff87d16cd2a0";
const B = "223daf46-93cb-44b1-885f-ff87d16cd2a0";
const C = "323daf46-93cb-44b1-885f-ff87d16cd2a0";
const D = "423daf46-93cb-44b1-885f-ff87d16cd2a0";

function harness() {
  const online = new Set([1, 2, 3, 4, 5, 6]);
  const sent = new Map(), pushed = new Map();
  let now = 1_000, sequence = 0;
  const mm = new DungeonRescueMatchmaker(
    () => "rescue_" + ++sequence, () => sequence * 100,
  );
  const gateway = new DungeonRescueLobbyGateway(
    id => online.has(id),
    (id, packet) => { pushed.set(id, packet); },
    () => now, mm,
  );
  const contexts = new Map();
  function context(id, verify = async () => null) {
    const ctx = {
      playerId: id, isLive: () => online.has(id),
      verifySelection: verify,
      send: packet => sent.set(id, packet),
    };
    contexts.set(id, ctx); return ctx;
  }
  let requestIndex = 0;
  async function act(id, action, props = {}, ctx = contexts.get(id)) {
    assert.ok(ctx);
    const command = { version: 1, kind: "lobby", requestId: "r" + ++requestIndex,
      action, ...props };
    assert.equal(gateway.accept(JSON.stringify(command), ctx), true);
    await new Promise(resolve => setImmediate(resolve));
    now += 400;
    return sent.get(id);
  }
  return { gateway, online, sent, pushed, context, act, mm,
    tick: n => { now += n; } };
}

test("rescue wire rejects forged trainer identity, injected party fields and oversized packets", () => {
  const basic = { version: 1, kind: "lobby", requestId: "x", action: "join",
    individualId: A, stageId: "tiny-woods" };
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify(basic))?.action, "join");
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify({ ...basic, playerId: 99 })), null);
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify({ ...basic, memberIds: [7] })), null);
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify({ ...basic, stageId: "unknown" })), null);
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify({ ...basic, individualId: "Pikachu" })), null);
  assert.equal(decodeDungeonRescueLobbyCommand(JSON.stringify({ ...basic, message: "x".repeat(500) })), null);
});

test("private invitation requires recipient and each participant independently verifies ownership", async () => {
  const h = harness();
  const a = h.context(1), b = h.context(2, async (individual, stage) =>
    individual === B && stage === "tiny-woods" ? null : "NOT_OWNED");
  assert.equal((await h.act(1, "create", { individualId: A, stageId: "tiny-woods" }, a)).ok, true);
  assert.equal((await h.act(1, "invite", { targetPlayerId: 2 }, a)).ok, true);
  const invitation = h.pushed.get(2).invitations[0];
  assert.equal(invitation.fromPlayerId, 1);
  assert.equal(invitation.toPlayerId, 2);
  assert.equal((await h.act(1, "queue", {}, a)).error, "INVITATIONS_PENDING");
  assert.equal((await h.act(2, "accept",
    { invitationId: invitation.invitationId, individualId: A }, b)).error, "NOT_OWNED");
  assert.equal((await h.act(2, "accept",
    { invitationId: invitation.invitationId, individualId: B }, b)).ok, true);
  assert.deepEqual(h.mm.getPlayerParty(1).memberIds, [1, 2]);
  assert.equal((await h.act(1, "queue", {}, a)).ok, true);
  const c = h.context(3);
  assert.equal((await h.act(3, "join",
    { individualId: C, stageId: "tiny-woods" }, c)).ok, true);
  const ready = h.pushed.get(1).ready;
  assert.deepEqual(ready.memberIds, [1, 2, 3]);
  assert.equal(h.pushed.get(3).ready.instanceId, ready.instanceId);
  assert.equal("seed" in ready, false);
  assert.equal(h.gateway.readyTicket(ready.instanceId).members.length, 3);
  assert.equal((await h.act(1, "join",
    { individualId: A, stageId: "tiny-woods" }, a)).error, "ALREADY_WAITING");
});

test("different same-stage teams receive different instances and disconnect clears abandoned reservations", async () => {
  const h = harness();
  const ids = [1, 2, 3, 4, 5, 6];
  ids.forEach(id => h.context(id));
  for (const id of ids) await h.act(id, "join", {
    individualId: [A, B, C, D, A, B][id - 1], stageId: "tiny-woods",
  });
  const first = h.pushed.get(1).ready.instanceId;
  const second = h.pushed.get(4).ready.instanceId;
  assert.notEqual(first, second);
  h.online.delete(1);
  h.gateway.disconnect(1);
  assert.equal(h.gateway.readyTicket(first), null);
  assert.equal(h.pushed.get(2).ready, null);
  assert.equal(h.pushed.get(5).ready.instanceId, second);
  const reply = await h.act(2, "join", { individualId: B, stageId: "tiny-woods" });
  assert.equal(reply.ok, true);
});

test("rejected stage unlock and stale socket never create waiting seats", async () => {
  const h = harness();
  const bad = h.context(1, async () => "STAGE_LOCKED");
  const result = await h.act(1, "create",
    { individualId: A, stageId: "sky-tower" }, bad);
  assert.equal(result.error, "STAGE_LOCKED");
  assert.equal(h.mm.getPlayerParty(1), null);
  let unblock;
  const stale = h.context(2, () => new Promise(resolve => { unblock = resolve; }));
  h.gateway.accept(JSON.stringify({
    version: 1, kind: "lobby", requestId: "held", action: "join",
    individualId: B, stageId: "tiny-woods",
  }), stale);
  h.online.delete(2);
  h.gateway.disconnect(2);
  unblock(null);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.mm.getPlayerParty(2), null);
});

test("ready check requires consent from all three before exposing a server-only confirmed ticket", async () => {
  const h = harness();
  for (const playerId of [1, 2, 3]) h.context(playerId);
  for (const playerId of [1, 2, 3]) await h.act(playerId, "join", {
    individualId: [A, B, C][playerId - 1], stageId: "tiny-woods",
  });
  const instanceId = h.pushed.get(1).ready.instanceId;
  assert.deepEqual(h.pushed.get(2).ready.confirmedIds, []);
  assert.equal(h.gateway.confirmedTicket(instanceId), null);
  await h.act(1, "confirm");
  assert.deepEqual(h.pushed.get(3).ready.confirmedIds, [1]);
  await h.act(3, "confirm");
  assert.equal(h.gateway.confirmedTicket(instanceId), null);
  await h.act(2, "confirm");
  assert.deepEqual(h.pushed.get(1).ready.confirmedIds, [1, 2, 3]);
  assert.equal(h.gateway.confirmedTicket(instanceId).instanceId, instanceId);
  await h.act(1, "leave");
  assert.equal(h.gateway.confirmedTicket(instanceId), null);
  assert.equal(h.pushed.get(2).ready, null);
});
