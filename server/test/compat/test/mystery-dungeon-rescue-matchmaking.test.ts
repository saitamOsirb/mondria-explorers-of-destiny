import assert from "node:assert/strict";
import test from "node:test";
import { DungeonRescueMatchmaker, MAX_DUNGEON_PARTY_MEMBERS } from
  "../src/mondria-explorers-of-destiny/contexts/lobby/rescue-matchmaking.js";

const member = (playerId: number) => ({
  playerId,
  individualId: String(playerId).padStart(8, "0") + "-0000-4000-8000-000000000001",
});
function queue() {
  let serial = 0;
  return new DungeonRescueMatchmaker(
    () => "id-" + ++serial, () => serial * 31,
  );
}

test("Rescue queue makes distinct isolated instances for each trio, even at the same stage", () => {
  const matchmaking = queue();
  assert.equal(MAX_DUNGEON_PARTY_MEMBERS, 3);
  assert.ok(matchmaking.joinQueue(member(1), "tiny-woods"));
  assert.ok(matchmaking.joinQueue(member(2), "tiny-woods"));
  assert.equal(matchmaking.takeReadyInstance(), null);
  assert.equal(matchmaking.joinQueue(member(3), "tiny-woods"), null);
  const first = matchmaking.takeReadyInstance();
  assert.ok(first);
  assert.equal(first.stageId, "tiny-woods");
  assert.deepEqual(first.members.map(x => x.playerId), [1, 2, 3]);
  assert.equal(matchmaking.takeReadyInstance(), null);
  for (const id of [4, 5, 6]) matchmaking.joinQueue(member(id), "tiny-woods");
  const second = matchmaking.takeReadyInstance();
  assert.ok(second);
  assert.notEqual(second.instanceId, first.instanceId);
  assert.notEqual(second.seed, first.seed);
  assert.deepEqual(second.members.map(x => x.playerId), [4, 5, 6]);
});

test("Invitations bind the recipient, stage and each trainer's chosen Pokémon", () => {
  const matchmaking = queue();
  const party = matchmaking.createPrivateParty(member(1), "mt-steel");
  const invitation = matchmaking.invite(1, 2, 10);
  assert.equal(invitation.stageId, "mt-steel");
  assert.throws(() => matchmaking.acceptInvitation(invitation.invitationId, member(3), 11),
    /wrong-recipient/);
  assert.deepEqual(matchmaking.acceptInvitation(invitation.invitationId, member(2), 11)
    .memberIds, [1, 2]);
  assert.throws(() => matchmaking.acceptInvitation(invitation.invitationId, member(2), 12),
    /already-queued/);
  const invite3 = matchmaking.invite(1, 3, 12);
  assert.deepEqual(matchmaking.acceptInvitation(invite3.invitationId, member(3), 13)
    .memberIds, [1, 2, 3]);
  assert.throws(() => matchmaking.invite(1, 4), /not-allowed/);
  assert.equal(matchmaking.getPlayerParty(1)?.partyId, party.partyId);
  assert.equal(matchmaking.queueParty(1), null);
  const ready = matchmaking.takeReadyInstance();
  assert.ok(ready);
  assert.deepEqual(ready.members.map(x => x.individualId),
    [member(1).individualId, member(2).individualId, member(3).individualId]);
});

test("Different stages never share a group, and two friends can fill with one stranger", () => {
  const matchmaking = queue();
  matchmaking.joinQueue(member(10), "tiny-woods");
  matchmaking.joinQueue(member(20), "mt-steel");
  assert.equal(matchmaking.takeReadyInstance(), null);
  matchmaking.joinQueue(member(11), "tiny-woods");
  matchmaking.joinQueue(member(12), "tiny-woods");
  const woods = matchmaking.takeReadyInstance();
  assert.equal(woods?.stageId, "tiny-woods");
  assert.deepEqual(woods?.members.map(x => x.playerId), [10, 11, 12]);
  assert.equal(matchmaking.getPlayerParty(20)?.stageId, "mt-steel");
  matchmaking.joinQueue(member(21), "mt-steel");
  matchmaking.joinQueue(member(22), "mt-steel");
  assert.equal(matchmaking.takeReadyInstance()?.stageId, "mt-steel");

  const friends = matchmaking.createPrivateParty(member(30), "tiny-woods");
  const invite = matchmaking.invite(30, 31, 1);
  matchmaking.acceptInvitation(invite.invitationId, member(31), 2);
  assert.equal(matchmaking.queueParty(30)?.partyId, friends.partyId);
  matchmaking.joinQueue(member(32), "tiny-woods");
  assert.deepEqual(matchmaking.takeReadyInstance()?.members.map(x => x.playerId),
    [30, 31, 32]);
});

test("Queue rejects duplicates, expired invites and invalid stages, and supports cancelling", () => {
  const matchmaking = queue();
  assert.throws(() => matchmaking.joinQueue(member(1), "missing-stage"), /invalid-rescue-party-stage/);
  matchmaking.joinQueue(member(1), "tiny-woods");
  assert.throws(() => matchmaking.joinQueue(member(1), "tiny-woods"), /already-queued/);
  assert.ok(matchmaking.leave(1));
  assert.equal(matchmaking.leave(1), false);
  matchmaking.createPrivateParty(member(2), "tiny-woods");
  const invite = matchmaking.invite(2, 3, 1000);
  assert.throws(() => matchmaking.acceptInvitation(invite.invitationId, member(3), 61000),
    /expired-or-wrong-recipient/);
});

test("Pending invitations reserve at most three party slots and expire safely", () => {
  const matchmaking = queue();
  matchmaking.createPrivateParty(member(50), "tiny-woods");
  const first = matchmaking.invite(50, 51, 0);
  matchmaking.invite(50, 52, 0);
  assert.throws(() => matchmaking.invite(50, 53, 1), /capacity-reserved/);
  assert.throws(() => matchmaking.acceptInvitation(first.invitationId, member(51), 60_000),
    /expired-or-wrong-recipient/);
  assert.ok(matchmaking.invite(50, 53, 60_001));
});
