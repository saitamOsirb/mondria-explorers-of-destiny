import assert from "node:assert/strict";
import test from "node:test";
import { beginDungeonCoopExpedition } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import { restoreCoopSnapshot } from
  "../src/mondria-chronicles/modes/mystery-dungeon/postgres-dungeon-store.js";

const uuids = [
  "113daf46-93cb-44b1-885f-ff87d16cd2a0",
  "223daf46-93cb-44b1-885f-ff87d16cd2a0",
  "323daf46-93cb-44b1-885f-ff87d16cd2a0",
];
const instanceId = "743daf46-93cb-44b1-885f-ff87d16cd2a0";
function fixture() {
  const pokemon = uuids.map((individualId, i) => ({
    playerId: i + 1, individualId, speciesId: [25, 1, 4][i],
  }));
  const expedition = beginDungeonCoopExpedition(instanceId, 123456, "tiny-woods", pokemon);
  const row = {
    instance_id: instanceId,
    stage_id: "tiny-woods", revision: 0, status: "active",
    snapshot_json: JSON.parse(JSON.stringify(expedition)),
  };
  const members = pokemon.map(p => ({
    instance_id: instanceId, player_id: p.playerId,
    pokemon_individual_id: p.individualId, active: true,
  }));
  return { expedition, row, members };
}
test("strict co-op restore accepts a valid three-hero shared snapshot", () => {
  const { expedition, row, members } = fixture();
  const restored = restoreCoopSnapshot(row, members);
  assert.deepEqual(restored, expedition);
  assert.equal(restored.heroes.length, 3);
  assert.equal(restored.dungeon.revision, row.revision);
});
test("strict restore rejects missing, duplicate or swapped trainer membership", () => {
  const { row, members } = fixture();
  assert.throws(() => restoreCoopSnapshot(row, members.slice(0, 2)), /snapshot-invalid/);
  assert.throws(() => restoreCoopSnapshot(row, [
    members[0], members[0], members[2],
  ]), /members-invalid/);
  assert.throws(() => restoreCoopSnapshot(row, [
    { ...members[0], pokemon_individual_id: uuids[2] },
    members[1], members[2],
  ]), /hero-invalid/);
});
test("strict restore rejects shared revision, stage and run identity drift", () => {
  const { row, members } = fixture();
  assert.throws(() => restoreCoopSnapshot({
    ...row, revision: 12,
  }, members), /snapshot-invalid/);
  assert.throws(() => restoreCoopSnapshot({
    ...row, stage_id: "mt-steel",
  }, members), /snapshot-invalid/);
  assert.throws(() => restoreCoopSnapshot({
    ...row, snapshot_json: {
      ...row.snapshot_json,
      dungeon: { ...row.snapshot_json.dungeon, seed: "hacked" },
    },
  }, members), /run-snapshot/);
});
test("strict restore rejects teammates occupying the same cell or hidden walls", () => {
  const { row, members } = fixture();
  const heroes = row.snapshot_json.heroes.map(h => ({ ...h }));
  heroes[1].x = heroes[0].x;
  heroes[1].y = heroes[0].y;
  assert.throws(() => restoreCoopSnapshot({
    ...row, snapshot_json: { ...row.snapshot_json, heroes },
  }, members), /hero-invalid/);
  const badHero = row.snapshot_json.heroes.map(h => ({ ...h }));
  badHero[0].x = 0;
  badHero[0].y = 0;
  assert.throws(() => restoreCoopSnapshot({
    ...row, snapshot_json: { ...row.snapshot_json, heroes: badHero },
  }, members));
});
