import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { remoteDungeonCompute } from "../src/mondria-chronicles/modes/mystery-dungeon/dungeon-compute-port.js";
import { localDungeonCompute } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/local-compute.js";

const ADMISSION = {
  runId: randomUUID(), seed: 123456, floors: 3,
  pokemon: { individualId: randomUUID(), speciesId: 25 },
};

test("private compute port preserves solo reducer and authoritative revision", async () => {
  const operations: string[] = [];
  const client = {
    async request(operation: string, payload: unknown): Promise<unknown> {
      assert.equal(operation, "compute");
      const p = payload as Record<string, unknown>;
      operations.push(String(p.operation));
      if (p.operation === "solo.begin")
        return localDungeonCompute.beginSolo(p.input as typeof ADMISSION);
      if (p.operation === "solo.step")
        return localDungeonCompute.stepSolo(
          p.run as Awaited<ReturnType<typeof localDungeonCompute.beginSolo>>,
          p.action as Parameters<typeof localDungeonCompute.stepSolo>[1]);
      throw Error("unexpected");
    },
  };
  const remote = remoteDungeonCompute(client);
  const run = await remote.beginSolo(ADMISSION);
  assert.equal(run.runId, ADMISSION.runId);
  assert.equal(run.revision, 0);
  const result = await remote.stepSolo(run, {
    type: "wait", expectedRevision: run.revision,
  });
  assert.equal(result.accepted, true);
  assert.equal(result.run.revision, 1);
  assert.deepEqual(operations, ["solo.begin", "solo.step"]);
});

test("invalid remote compute responses fail closed, without local fallback", async () => {
  let calls = 0;
  const remote = remoteDungeonCompute({
    async request() { calls++; return { accepted: true, run: {}, events: [] }; },
  });
  const run = await localDungeonCompute.beginSolo(ADMISSION);
  await assert.rejects(remote.stepSolo(run, { type: "wait", expectedRevision: 0 }),
    /explorers-compute-invalid-step/);
  assert.equal(calls, 1);
});

test("revision mismatch is rejected before the database can commit", async () => {
  const run = await localDungeonCompute.beginSolo(ADMISSION);
  const remote = remoteDungeonCompute({
    async request() { return { accepted: true, run, events: [] }; },
  });
  await assert.rejects(remote.stepSolo(run, { type: "wait", expectedRevision: 0 }),
    /explorers-compute-revision-mismatch/);
});

test("disconnected private compute never replays locally", async () => {
  const remote = remoteDungeonCompute({
    async request() { throw new Error("explorers-internal-disconnected"); },
  });
  await assert.rejects(remote.beginSolo(ADMISSION), /explorers-internal-disconnected/);
});

test("remote cooperative start and step retain the owner and shared revision", async () => {
  const members = [1, 2, 3].map(playerId => ({
    playerId,
    individualId: "0000000" + playerId + "-0000-4000-8000-000000000001",
    speciesId: [25, 1, 4][playerId - 1]!,
  }));
  const instanceId = randomUUID();
  const calls: string[] = [];
  const remote = remoteDungeonCompute({
    async request(operation, payload) {
      assert.equal(operation, "compute");
      const request = payload as Record<string, unknown>;
      calls.push(String(request.operation));
      if (request.operation === "coop.begin")
        return localDungeonCompute.beginCoop(instanceId, 555123, "tiny-woods", members);
      if (request.operation === "coop.step")
        return localDungeonCompute.stepCoop(
          request.expedition as Awaited<ReturnType<typeof localDungeonCompute.beginCoop>>,
          request.playerId as number,
          request.action as Parameters<typeof localDungeonCompute.stepCoop>[2]);
      throw new Error("unexpected");
    },
  });
  const expedition = await remote.beginCoop(instanceId, 555123, "tiny-woods", members);
  assert.equal(expedition.heroes.length, 3);
  const step = await remote.stepCoop(expedition, 2, {
    type: "wait", expectedRevision: expedition.dungeon.revision,
  });
  assert.equal(step.accepted, true);
  assert.equal(step.expedition.dungeon.revision, expedition.dungeon.revision + 1);
  assert.deepEqual(calls, ["coop.begin", "coop.step"]);
});

test("wrong remote Pokémon ownership is rejected before admission", async () => {
  const run = await localDungeonCompute.beginSolo(ADMISSION);
  const remote = remoteDungeonCompute({
    async request() {
      return { ...run, hero: { ...run.hero, individualId: randomUUID() } };
    },
  });
  await assert.rejects(remote.beginSolo(ADMISSION),
    /explorers-compute-admission-mismatch/);
});

test("wrong remote cooperative membership cannot be persisted", async () => {
  const members = [1, 2, 3].map(playerId => ({
    playerId,
    individualId: "0000000" + playerId + "-0000-4000-8000-000000000001",
    speciesId: [25, 1, 4][playerId - 1]!,
  }));
  const id = randomUUID();
  const expedition = await localDungeonCompute.beginCoop(id, 555123, "tiny-woods", members);
  const remote = remoteDungeonCompute({
    async request() {
      return { ...expedition, heroes: expedition.heroes.map((hero, index) =>
        index === 0 ? { ...hero, individualId: randomUUID() } : hero) };
    },
  });
  await assert.rejects(remote.beginCoop(id, 555123, "tiny-woods", members),
    /explorers-compute-expedition-mismatch/);
});

test("remote projection rejects secret fields or mismatched revisions", async () => {
  const run = await localDungeonCompute.beginSolo(ADMISSION);
  const view = await localDungeonCompute.projectSolo(run);
  const secret = remoteDungeonCompute({
    async request() { return { ...view, seed: run.seed }; },
  });
  await assert.rejects(secret.projectSolo(run), /explorers-compute-invalid-projection/);
  const stale = remoteDungeonCompute({
    async request() { return { ...view, revision: view.revision + 1 }; },
  });
  await assert.rejects(stale.projectSolo(run), /explorers-compute-invalid-projection/);
});

test("local projection is fog-filtered and preserves client-view schema", async () => {
  const run = await localDungeonCompute.beginSolo(ADMISSION);
  const view = await localDungeonCompute.projectSolo(run);
  assert.equal(view.version, 1);
  assert.equal(view.runId, run.runId);
  assert.equal(view.floor.rows.length, run.floor.height);
  assert.equal(JSON.stringify(view).includes('"seed"'), false);
  assert.equal(JSON.stringify(view).includes('"traps"'), false);
});
