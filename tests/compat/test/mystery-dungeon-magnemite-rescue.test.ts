import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget, canRescueDungeonTarget } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";

const pokemon = {
  individualId: "550e8400-e29b-41d4-a716-446655440000", speciesId: 25,
};

function finalFloor(seed: number) {
  let run = beginSkyDungeon({
    runId: "magnemite-" + seed, seed, stageId: "thunderwave-cave", pokemon,
  });
  for (let floor = 1; floor <= 4; floor++) {
    assert.equal(run.floorNumber, floor);
    assert.equal(dungeonRescueTarget(run), null);
    const next = stepSkyDungeon(
      { ...run, hero: { ...run.hero, ...run.floor.stairs } },
      { type: "stairs", expectedRevision: run.revision },
    );
    assert.equal(next.accepted, true);
    if (!next.accepted) throw new Error("Unable to advance Thunderwave Cave");
    run = next.run;
  }
  assert.equal(run.floorNumber, 5);
  return run;
}

test("Magnemite spawns beside the real exit, away from monsters and traps", () => {
  for (const seed of [0, 1, 42, 401, 2004, 998877]) {
    const run = finalFloor(seed);
    const npc = dungeonRescueTarget(run);
    assert.ok(npc);
    assert.equal(npc.id, "magnemite");
    assert.equal(npc.speciesId, 81);
    assert.equal(run.floor.rows[npc.y]?.[npc.x], ".");
    assert.equal(Math.max(Math.abs(npc.x - run.floor.stairs.x),
      Math.abs(npc.y - run.floor.stairs.y)), 1);
    assert.ok(!run.enemies.some(enemy => enemy.x === npc.x && enemy.y === npc.y));
    assert.ok(![...run.groundItems, ...run.traps].some(item =>
      item.x === npc.x && item.y === npc.y));
  }
});

test("Magnemite rescue needs the final exit, consumes one revision and emits species 81", () => {
  const run = finalFloor(401);
  assert.equal(canRescueDungeonTarget(run), false);
  assert.equal(stepSkyDungeon(run, {
    type: "stairs", expectedRevision: run.revision,
  }).accepted, false);

  const atExit = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  assert.equal(canRescueDungeonTarget(atExit), true);
  const npc = dungeonRescueTarget(atExit)!;
  const occupied = stepSkyDungeon(atExit, {
    type: "walk", dx: npc.x - atExit.hero.x, dy: npc.y - atExit.hero.y,
    expectedRevision: atExit.revision,
  });
  assert.equal(occupied.accepted, false);
  assert.equal(occupied.run, atExit);

  const cleared = stepSkyDungeon(atExit, {
    type: "stairs", expectedRevision: run.revision,
  });
  assert.equal(cleared.accepted, true);
  if (!cleared.accepted) throw new Error("Magnemite rescue did not clear");
  assert.equal(cleared.run.status, "cleared");
  assert.equal(cleared.run.revision, run.revision + 1);
  assert.ok(cleared.events.some(event =>
    event.type === "rescued" && event.value === 81));
  assert.equal(dungeonRescueTarget(cleared.run), null);
  assert.equal(stepSkyDungeon(cleared.run, {
    type: "stairs", expectedRevision: cleared.run.revision,
  }).accepted, false);
});

test("Magnemite remains hidden until revealed by real vision", () => {
  const run = finalFloor(401);
  assert.equal(projectDungeonClientView(run).rescueTarget, undefined);
  const nearExit = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  const client = projectDungeonClientView(nearExit);
  assert.deepEqual(client.rescueTarget, dungeonRescueTarget(nearExit));
  assert.equal(client.floor.rows[client.rescueTarget!.y]?.[client.rescueTarget!.x], ".");
});

test("broken final chamber cannot generate a fake rescue", () => {
  const run = finalFloor(401);
  const stairs = run.floor.stairs;
  const rows = run.floor.rows.map((row,y) => [...row].map((cell,x) =>
    Math.max(Math.abs(x-stairs.x),Math.abs(y-stairs.y)) === 1 ? "#" : cell).join(""));
  const broken = { ...run, floor: { ...run.floor, rows },
    hero: { ...run.hero, ...stairs } };
  assert.equal(dungeonRescueTarget(broken), null);
  assert.equal(stepSkyDungeon(broken, {
    type: "stairs", expectedRevision: broken.revision,
  }).accepted, false);
});
