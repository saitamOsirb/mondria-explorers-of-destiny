import assert from "node:assert/strict";
import test from "node:test";
import { beginDungeonCoopExpedition, stepDungeonCoopExpedition,
  projectDungeonCoopClientView } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";

const members = [1, 2, 3].map(playerId => ({
  playerId, individualId: "0000000" + playerId + "-0000-4000-8000-000000000001",
  speciesId: [25, 1, 4][playerId - 1],
}));
const id = "143daf46-93cb-44b1-885f-ff87d16cd2a0";

test("co-op admission builds three unique Pokémon on the SAME floor with separate stats", () => {
  const run = beginDungeonCoopExpedition(id, 555123, "tiny-woods", members);
  assert.equal(run.heroes.length, 3);
  assert.equal(new Set(run.heroes.map(h => h.x + "," + h.y)).size, 3);
  assert.deepEqual(run.heroes.map(h => h.playerId), [1, 2, 3]);
  assert.deepEqual(run.heroes.map(h => h.speciesId), [25, 1, 4]);
  assert.equal(run.dungeon.floorNumber, 1);
  assert.equal(run.dungeon.floor.dungeonId, "tiny-woods");
  assert.throws(() => beginDungeonCoopExpedition(id, 1, "tiny-woods", [members[0], members[0], members[2]]),
    /admission-invalid/);
});

test("one trainer cannot move onto teammate; turns use shared CAS and isolated hero state", () => {
  const run = beginDungeonCoopExpedition(id, 555123, "tiny-woods", members);
  const a = run.heroes[0], b = run.heroes[1];
  assert.ok(a && b);
  const collide = stepDungeonCoopExpedition(run, 1, {
    type: "walk", dx: b.x - a.x, dy: b.y - a.y, expectedRevision: 0,
  });
  assert.equal(collide.accepted, false);
  assert.equal(collide.reason, "blocked");
  const step1 = stepDungeonCoopExpedition(run, 1, {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(step1.accepted, true);
  assert.equal(step1.expedition.dungeon.revision, 1);
  assert.equal(step1.expedition.heroes[1].hp, b.hp);
  assert.equal(step1.expedition.heroes[2].hp, run.heroes[2].hp);
  const stale = stepDungeonCoopExpedition(step1.expedition, 2, {
    type: "wait", expectedRevision: 0,
  });
  assert.equal(stale.accepted, false);
  assert.equal(stale.reason, "stale");
  assert.equal(stepDungeonCoopExpedition(step1.expedition, 999, {
    type: "wait", expectedRevision: 1,
  }).reason, "not-member");
  const step2 = stepDungeonCoopExpedition(step1.expedition, 2, {
    type: "wait", expectedRevision: 1,
  });
  assert.equal(step2.accepted, true);
  assert.equal(step2.expedition.dungeon.turn, 2);
});

test("client projection shows personal perspective; no seed, traps or hidden tiles leak", () => {
  const run = beginDungeonCoopExpedition(id, 555123, "tiny-woods", members);
  const view1 = projectDungeonCoopClientView(run, 1);
  const view2 = projectDungeonCoopClientView(run, 2);
  assert.equal(view1.instanceId, id);
  assert.equal(view1.playerId, 1);
  assert.equal(view2.hero.individualId, members[1].individualId);
  assert.equal(view1.hero.individualId, members[0].individualId);
  assert.equal("seed" in view1, false);
  assert.equal("traps" in view1, false);
  assert.equal("rooms" in view1.floor, false);
  for (const ally of view1.allies)
    assert.notEqual(view1.floor.rows[ally.y]?.[ally.x], "?");
  assert.throws(() => projectDungeonCoopClientView(run, 999), /not-member/);
});

test("two identical stages stay on different deterministic seeds and instances", () => {
  const first = beginDungeonCoopExpedition(id, 1001, "tiny-woods", members);
  const second = beginDungeonCoopExpedition(
    "243daf46-93cb-44b1-885f-ff87d16cd2a0", 2002, "tiny-woods",
    members.map(m => ({ ...m, playerId: m.playerId + 10 })),
  );
  const updated = stepDungeonCoopExpedition(first, 1, { type: "wait", expectedRevision: 0 });
  assert.equal(updated.accepted, true);
  assert.equal(second.dungeon.revision, 0);
  assert.equal(first.dungeon.seed, 1001);
  assert.equal(second.dungeon.seed, 2002);
  assert.notEqual(first.instanceId, second.instanceId);
});

test("online HUD receives teammate progression without revealing coordinates",()=>{
 const run=beginDungeonCoopExpedition(id,555123,"tiny-woods",members);
 const changed={...run,heroes:run.heroes.map(h=>h.playerId===2?{...h,dungeonLevel:2,dungeonExperience:25,hp:11}:h)};
 const view=projectDungeonCoopClientView(changed,1);
 assert.equal(view.teamProgress?.length,2);
 assert.deepEqual(view.teamProgress?.find(m=>m.playerId===2),{role:"player",playerId:2,speciesId:1,dungeonLevel:2,dungeonExperience:25,hp:11,maxHp:20});
 assert.ok(view.teamProgress?.every(m=>!("x" in m)&&!("y" in m)));
});
