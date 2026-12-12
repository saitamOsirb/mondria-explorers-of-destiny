import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";

const TOKEN = "mondria-remote-compute-integration-secret-32-plus";
process.env.MONDRIA_EXPLORERS_SERVICE_TOKEN = TOKEN;

const [{ createExplorersComputeServer }, { createExplorersInternalClient },
  { remoteDungeonCompute }] = await Promise.all([
  import("../src/mondria-explorers-of-destiny/bootstrap/compute-service.js"),
  import("../src/mondria-chronicles/modes/mystery-dungeon/explorers-internal-client.js"),
  import("../src/mondria-chronicles/modes/mystery-dungeon/dungeon-compute-port.js"),
]);

test("authenticated Chronicles -> Explorers WebSocket computes solo and coop rounds", async () => {
  const server = createExplorersComputeServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const client = createExplorersInternalClient(
    `ws://127.0.0.1:${address.port}`, TOKEN, 5_000);
  const compute = remoteDungeonCompute(client);
  try {
    const soloPokemon = randomUUID();
    const run = await compute.beginSolo({
      runId: randomUUID(), seed: 991, floors: 3,
      pokemon: { individualId: soloPokemon, speciesId: 25 },
    });
    assert.equal(run.hero.individualId, soloPokemon);
    const view = await compute.projectSolo(run);
    assert.equal(view.version, 1);
    assert.equal(view.runId, run.runId);
    assert.equal(view.revision, run.revision);
    assert.equal(view.floor.rows.length, run.floor.height);
    assert.equal(JSON.stringify(view).includes('"seed"'), false);
    assert.equal(JSON.stringify(view).includes('"traps"'), false);
    const step = await compute.stepSolo(run, {
      type: "wait", expectedRevision: run.revision,
    });
    assert.equal(step.accepted, true);
    assert.equal(step.run.revision, run.revision + 1);
    const stale = await compute.stepSolo(step.run, {
      type: "wait", expectedRevision: run.revision,
    });
    assert.equal(stale.accepted, false);
    assert.equal(stale.reason, "stale");
    const members = [1, 2, 3].map((playerId, i) => ({
      playerId, individualId: randomUUID(), speciesId: [25, 1, 4][i]!,
    }));
    const expedition = await compute.beginCoop(
      randomUUID(), 17731, "tiny-woods", members);
    assert.deepEqual(expedition.heroes.map(hero => hero.playerId), [1, 2, 3]);
    const coopStep = await compute.stepCoop(expedition, 2, {
      type: "wait", expectedRevision: expedition.dungeon.revision,
    });
    assert.equal(coopStep.accepted, true);
    assert.equal(coopStep.expedition.dungeon.revision, expedition.dungeon.revision + 1);
    assert.deepEqual(coopStep.expedition.heroes.map(hero => hero.individualId),
      members.map(member => member.individualId));
  } finally {
    client.close();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
});

test("invalid service credentials never allow remote Dungeon compute", async () => {
  const server = createExplorersComputeServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const client = createExplorersInternalClient(
    `ws://127.0.0.1:${address.port}`, "wrong-service-token-but-long-enough-32-bytes", 1_000);
  try {
    await assert.rejects(
      remoteDungeonCompute(client).beginSolo({
        runId: randomUUID(), seed: 123, floors: 3,
        pokemon: { individualId: randomUUID(), speciesId: 1 },
      }),
      /explorers-internal-(unavailable|disconnected|timeout)/,
    );
  } finally {
    client.close();
    await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()));
  }
});
