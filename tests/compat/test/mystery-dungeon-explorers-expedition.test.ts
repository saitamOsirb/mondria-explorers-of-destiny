import assert from "node:assert/strict";
import { test } from "node:test";
import { beginSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import type { DungeonRun } from "../src/mondria-chronicles/modes/mystery-dungeon/types.js";
import { decodeExplorersExpeditionCommand } from "../src/mondria-explorers-of-destiny/contexts/expeditions/expedition-wire.js";
import { ExplorersExpeditionCommandRuntime } from "../src/mondria-explorers-of-destiny/contexts/expeditions/expedition-command-runtime.js";
import type { ExplorersRunOwner, ExplorersRunSnapshot } from "../src/mondria-explorers-of-destiny/contexts/expeditions/postgres-run-store.js";

const owner = { playerId: 42, sessionId: "chronicles-live-session" };
const runId = "deeedb9b-a526-40f7-9166-e13a8a706ac2";
const pokemonId = "a67d32b3-52d5-4637-893c-6f63def01f43";

function initialRun(): DungeonRun {
  return beginSkyDungeon({
    runId, seed: 7241, stageId: "tiny-woods",
    pokemon: { individualId: pokemonId, speciesId: 1 },
  });
}

function repository(initial: DungeonRun) {
  let run = initial;
  let writes = 0;
  let commitAllowed = true;
  const identities: ExplorersRunOwner[] = [];
  return {
    get writes() { return writes; },
    get run() { return run; },
    set commitAllowed(value: boolean) { commitAllowed = value; },
    async readActive(actual: ExplorersRunOwner): Promise<ExplorersRunSnapshot | null> {
      identities.push(actual);
      if (actual.playerId !== owner.playerId || actual.sessionId !== owner.sessionId ||
          run.status !== "active") return null;
      return { run, revision: run.revision, status: run.status };
    },
    async checkpoint(actual: ExplorersRunOwner, next: DungeonRun, revision: number): Promise<boolean> {
      if (!commitAllowed || actual.playerId !== owner.playerId ||
          actual.sessionId !== owner.sessionId || run.revision !== revision) return false;
      run = next;
      writes++;
      return true;
    },
    identities,
  };
}

function command(turn: object, requestId = "turn-1") {
  return JSON.stringify({ version: 1, kind: "expedition", action: "turn", requestId, turn });
}

test("expedition decoder rejects browser identity, run replacement and malformed actions", () => {
  const accepted = decodeExplorersExpeditionCommand(command({ type: "wait", expectedRevision: 0 }));
  assert.equal(accepted?.action, "turn");
  assert.equal(decodeExplorersExpeditionCommand(command({ type: "walk", dx: 1, dy: 0,
    expectedRevision: 0 }))?.action, "turn");
  assert.equal(decodeExplorersExpeditionCommand(command({ type: "move", slot: 3,
    dx: 1, dy: 1, expectedRevision: 0 }))?.action, "turn");
  assert.equal(decodeExplorersExpeditionCommand(JSON.stringify({ version: 1,
    kind: "expedition", action: "state", requestId: "s" }))?.action, "state");
  for (const fake of [
    command({ type: "wait", expectedRevision: 0, runId }),
    command({ type: "walk", dx: 2, dy: 1, expectedRevision: 0 }),
    command({ type: "move", slot: -1, dx: 1, dy: 0, expectedRevision: 0 }),
    command({ type: "use-item", kind: "world-inventory", expectedRevision: 0 }),
    command({ type: "wait", expectedRevision: -1 }),
    JSON.stringify({ version: 1, kind: "expedition", action: "state",
      requestId: "s", playerId: 42 }),
    JSON.stringify({ version: 1, kind: "expedition", action: "turn",
      requestId: "s", runId, turn: { type: "wait", expectedRevision: 0 } }),
  ]) assert.equal(decodeExplorersExpeditionCommand(fake), null, fake);
});

test("direct snapshot contains fog-filtered view, never seed, traps or hidden enemies", async () => {
  const repo = repository(initialRun());
  const runtime = new ExplorersExpeditionCommandRuntime(repo);
  const cmd = decodeExplorersExpeditionCommand(JSON.stringify({ version: 1,
    kind: "expedition", requestId: "state-1", action: "state" }))!;
  const response = await runtime.execute(owner, cmd, () => true);
  assert.equal(response.action, "state");
  assert.equal(response.view?.runId, runId);
  assert.equal(Object.hasOwn(response.view ?? {}, "seed"), false);
  assert.equal(Object.hasOwn(response.view ?? {}, "traps"), false);
  assert.equal(Object.hasOwn(response.view ?? {}, "enemies"), false);
  assert.equal(repo.writes, 0);
});

test("turns are opt-in, revision-CAS, and fail closed after session replacement", async () => {
  const repo = repository(initialRun());
  const decoded = decodeExplorersExpeditionCommand(command({
    type: "wait", expectedRevision: 0,
  }))!;
  assert.equal((await new ExplorersExpeditionCommandRuntime(repo).execute(
    owner, decoded, () => true)).action, "rejected");
  assert.equal(repo.writes, 0);
  const runtime = new ExplorersExpeditionCommandRuntime(repo, true);
  assert.equal((await runtime.execute(owner, decoded, () => false)).action, "rejected");
  assert.equal(repo.writes, 0);
  const first = await runtime.execute(owner, decoded, () => true);
  assert.equal(first.action, "turn");
  assert.equal(first.view?.revision, 1);
  assert.equal(repo.writes, 1);
  const duplicate = await runtime.execute(owner, decoded, () => true);
  assert.equal(duplicate.action, "rejected");
  assert.equal(duplicate.view?.revision, 1);
  assert.equal(repo.writes, 1);
});

test("a CAS collision does not overwrite another accepted checkpoint", async () => {
  const repo = repository(initialRun());
  repo.commitAllowed = false;
  const runtime = new ExplorersExpeditionCommandRuntime(repo, true);
  const decoded = decodeExplorersExpeditionCommand(command({
    type: "wait", expectedRevision: 0,
  }))!;
  const result = await runtime.execute(owner, decoded, () => true);
  assert.equal(result.action, "rejected");
  assert.equal(repo.writes, 0);
  assert.equal(repo.run.revision, 0);
});

test("corrupted persisted checkpoint cannot be projected or advanced", async () => {
  const valid = initialRun();
  const repo = repository(valid);
  const runtime = new ExplorersExpeditionCommandRuntime({
    ...repo,
    async readActive() {
      return { run: { ...valid, hero: { ...valid.hero, individualId: "forged" } },
        revision: valid.revision, status: valid.status };
    },
  }, true);
  const cmd = decodeExplorersExpeditionCommand(command({ type: "wait", expectedRevision: 0 }))!;
  await assert.rejects(runtime.execute(owner, cmd, () => true), /invalid-dungeon-run-snapshot/);
  assert.equal(repo.writes, 0);
});

test("abandon uses the same revision-CAS and produces a terminal checkpoint", async () => {
  const repo = repository(initialRun());
  const runtime = new ExplorersExpeditionCommandRuntime(repo, true);
  const abandon = decodeExplorersExpeditionCommand(JSON.stringify({
    version: 1, kind: "expedition", requestId: "abandon-1",
    action: "abandon", expectedRevision: 0,
  }));
  assert.ok(abandon);
  const result = await runtime.execute(owner, abandon, () => true);
  assert.equal(result.action, "turn");
  assert.equal(result.view?.status, "abandoned");
  assert.equal(result.view?.revision, 1);
  assert.equal(repo.writes, 1);
  assert.equal(repo.run.status, "abandoned");
  const duplicate = await runtime.execute(owner, abandon, () => true);
  assert.equal(duplicate.action, "rejected");
  assert.equal(repo.writes, 1);
});
test("abandon cannot carry browser-owned run or player identity", () => {
  for (const payload of [
    { version: 1, kind: "expedition", requestId: "abandon-1",
      action: "abandon", expectedRevision: 0, playerId: 42 },
    { version: 1, kind: "expedition", requestId: "abandon-1",
      action: "abandon", expectedRevision: -1 },
    { version: 1, kind: "expedition", requestId: "abandon-1",
      action: "abandon", expectedRevision: 0, runId },
  ]) assert.equal(decodeExplorersExpeditionCommand(JSON.stringify(payload)), null);
});
