import assert from "node:assert/strict";
import { test } from "node:test";
import { ServerSession, ServerSessionPhase } from "../src/mondria-chronicles/session/server-session.js";
import { DungeonWorldActionFence } from "../src/mondria-chronicles/modes/mystery-dungeon/world-action-fence.js";
import { DistributedDungeonHandoffCoordinator } from
  "../src/mondria-chronicles/modes/mystery-dungeon/distributed-handoff-coordinator.js";
import { verifyExplorersHandoff } from
  "../src/mondria-explorers-of-destiny/shared/handoff-ticket.js";

const SECRET = "chronicles-to-explorers-admission-test-secret";
const HANDOFF_SECRET = "chronicles-to-explorers-handoff-test-secret";
const PLAYER = 64;
const RUN = "84d84b74-7223-4053-844d-8c320cd16d3e";
const POKEMON = "93f1d17b-1217-4ca2-9ced-74a1d22afc1a";


function harness(outcome: "accepted" | "cancelled" | "uncertain", prepare = true) {
  const session = new ServerSession(10, "127.0.0.1");
  session.beginAuthentication();
  session.authenticate(PLAYER);
  const fence = new DungeonWorldActionFence();
  const steps: string[] = [];
  const journal = {
    async prepareGenerated() {
      steps.push("prepare");
      return prepare ? { playerId: PLAYER, sessionId: session.attestationId,
        runId: RUN, permit: "signed", cancellationToken: "signed-cancel",
        snapshot: {}, permitExpiresAt: Date.now() + 30_000 } : null;
    },
    async confirm(_record: unknown, phase: string) {
      steps.push("confirm:" + phase); return true;
    },
  };
  const admission = { async submit() {
    steps.push("remote");
    return { status: outcome };
  } };
  const coordinator = new DistributedDungeonHandoffCoordinator(
    fence, journal as never, admission as never, HANDOFF_SECRET,
  );
  const context = {
    playerId: PLAYER, session, individualId: POKEMON,
    isLive: () => session.phase === ServerSessionPhase.Authenticated,
    isWorldIdle: () => true,
    onReserved: () => { steps.push("reserve"); },
    syncWorldPlayer: async () => { steps.push("world-sync"); },
    onCommittedHandoff: () => session.transferWorldToDungeon(PLAYER),
  };
  return { coordinator, context, steps, session, fence };
}

test("accepted handoff transitions session only after remote and journal confirmation", async () => {
  const h = harness("accepted");
  const result = await h.coordinator.admit(h.context);
  assert.equal(result.status, "accepted");
  if (result.status !== "accepted") throw new Error("not-accepted");
  const claims = verifyExplorersHandoff(HANDOFF_SECRET, result.ticket);
  assert.equal(claims?.playerId, PLAYER);
  assert.equal(claims?.sessionId, h.session.attestationId);
  assert.equal(h.session.phase, ServerSessionPhase.DungeonActive);
  assert.equal(h.fence.phase(PLAYER), "active");
  assert.deepEqual(h.steps, ["reserve", "world-sync", "prepare", "remote", "confirm:accepted"]);
});

test("uncertain remote outcome retains world fence and never issues a ticket", async () => {
  const h = harness("uncertain");
  assert.deepEqual(await h.coordinator.admit(h.context),
    { status: "uncertain", runId: RUN });
  assert.equal(h.fence.isLocked(PLAYER), true);
  assert.equal(h.session.phase, ServerSessionPhase.Authenticated);
  assert.deepEqual(h.steps, ["reserve", "world-sync", "prepare", "remote"]);
});

test("confirmed cancellation releases the world fence without entering Dungeon", async () => {
  const h = harness("cancelled");
  assert.deepEqual(await h.coordinator.admit(h.context),
    { status: "cancelled", runId: RUN });
  assert.equal(h.fence.isLocked(PLAYER), false);
  assert.equal(h.session.phase, ServerSessionPhase.Authenticated);
});

test("failed preparation releases only its own fence and never calls Explorers", async () => {
  const h = harness("accepted", false);
  await assert.rejects(h.coordinator.admit(h.context), /prepare-conflict/);
  assert.equal(h.fence.isLocked(PLAYER), false);
  assert.equal(h.steps.includes("remote"), false);
});

test("a no-op world detach never receives a transferable ticket", async () => {
  const h = harness("accepted");
  await assert.rejects(h.coordinator.admit({
    ...h.context, onCommittedHandoff: () => {},
  }), /world-detach-incomplete/);
  assert.equal(h.fence.isLocked(PLAYER), true);
  assert.equal(h.session.phase, ServerSessionPhase.Authenticated);
});
