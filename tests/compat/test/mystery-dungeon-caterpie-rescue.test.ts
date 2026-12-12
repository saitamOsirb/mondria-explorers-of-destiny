import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { projectDungeonClientView } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { canRescueCaterpie, tinyWoodsCaterpiePosition } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon = {
  individualId: "550e8400-e29b-41d4-a716-446655440000", speciesId: 25,
};

function finalFloor(seed: number): DungeonRun {
  let run = beginSkyDungeon({ runId: "caterpie-" + seed, seed, stageId: "tiny-woods", pokemon });
  for (const floorNumber of [1, 2]) {
    assert.equal(run.floorNumber, floorNumber);
    assert.equal(tinyWoodsCaterpiePosition(run), null);
    const next = stepSkyDungeon(
      { ...run, hero: { ...run.hero, ...run.floor.stairs } },
      { type: "stairs", expectedRevision: run.revision },
    );
    assert.equal(next.accepted, true);
    if (!next.accepted) throw new Error("Tiny Woods floor did not advance");
    run = next.run;
  }
  assert.equal(run.floorNumber, 3);
  return run;
}

test("Caterpie is beside the actual third-floor exit, never a combatant", () => {
  for (const seed of [0, 1, 42, 401, 2004, 998877]) {
    const run = finalFloor(seed);
    const caterpie = tinyWoodsCaterpiePosition(run);
    assert.ok(caterpie, "Caterpie location must be walkable at seed " + seed);
    assert.equal(run.floor.rows[caterpie.y]?.[caterpie.x], ".");
    assert.equal(Math.max(
      Math.abs(caterpie.x - run.floor.stairs.x),
      Math.abs(caterpie.y - run.floor.stairs.y),
    ), 1);
    assert.ok(!run.enemies.some(enemy =>
      enemy.x === caterpie.x && enemy.y === caterpie.y));
    assert.ok(![...run.groundItems, ...run.traps].some(item =>
      item.x === caterpie.x && item.y === caterpie.y));
  }
});

test("first rescue clears only after reaching Caterpie, with one durable revision", () => {
  const run = finalFloor(401);
  const target = tinyWoodsCaterpiePosition(run)!;
  const far = stepSkyDungeon(run, { type: "stairs", expectedRevision: run.revision });
  assert.equal(far.accepted, false);
  assert.equal(far.run, run);
  assert.equal(canRescueCaterpie(run), false);
  const entered = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  assert.equal(canRescueCaterpie(entered), true);
  const completed = stepSkyDungeon(entered, {
    type: "stairs", expectedRevision: run.revision,
  });
  assert.equal(completed.accepted, true);
  if (!completed.accepted) throw new Error("Caterpie rescue should complete");
  assert.equal(completed.run.status, "cleared");
  assert.equal(completed.run.revision, run.revision + 1);
  assert.ok(completed.events.some(event =>
    event.type === "rescued" && event.value === 10));
  assert.equal(tinyWoodsCaterpiePosition(completed.run), null);
  assert.equal(stepSkyDungeon(completed.run, {
    type: "stairs", expectedRevision: completed.run.revision,
  }).accepted, false);
  const occupied = stepSkyDungeon(run, {
    type: "walk", dx: Math.sign(target.x - run.hero.x),
    dy: Math.sign(target.y - run.hero.y),
    expectedRevision: run.revision,
  });
  assert.notEqual(occupied.run.status, "cleared");
});

test("a malformed last-floor layout cannot fabricate a successful rescue", () => {
  const run = finalFloor(401);
  const stairs = run.floor.stairs;
  const rows = run.floor.rows.map((row, y) =>
    [...row].map((cell, x) =>
      Math.max(Math.abs(x - stairs.x), Math.abs(y - stairs.y)) === 1
        ? "#" : cell).join(""));
  const broken = { ...run, floor: { ...run.floor, rows },
    hero: { ...run.hero, ...stairs } };
  assert.equal(tinyWoodsCaterpiePosition(broken), null);
  const result = stepSkyDungeon(broken, {
    type: "stairs", expectedRevision: broken.revision,
  });
  assert.equal(result.accepted, false);
  assert.equal(result.run, broken);
});

test("mission NPC is projected only after visibility reveals the last chamber", () => {
  const run = finalFloor(401);
  const unknown = projectDungeonClientView(run);
  assert.equal(unknown.rescueTarget, undefined, "Do not reveal Caterpie through fog");
  const atExit = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  const seen = projectDungeonClientView(atExit);
  assert.deepEqual(seen.rescueTarget, {
    ...tinyWoodsCaterpiePosition(atExit), id: "caterpie", speciesId: 10,
  });
  assert.equal(seen.floor.rows[seen.rescueTarget!.y]?.[seen.rescueTarget!.x], ".");
  const result = stepSkyDungeon(atExit, {
    type: "stairs", expectedRevision: atExit.revision,
  });
  assert.equal(result.accepted, true);
  if (result.accepted)
    assert.equal(projectDungeonClientView(result.run).rescueTarget, undefined);
});

test("independent campaign rescues Caterpie from an adjacent legal tile without standing on stairs",()=>{
 const options={rescueTeamRules:true};
 for(const seed of [0,1,42,401,2004]){
  const run=finalFloor(seed),t=tinyWoodsCaterpiePosition(run)!;
  const p=[{x:t.x-1,y:t.y},{x:t.x+1,y:t.y},{x:t.x,y:t.y-1},{x:t.x,y:t.y+1}].find(p=>run.floor.rows[p.y]?.[p.x]===".");
  assert.ok(p,"expected a chamber tile beside Caterpie");
  const near={...run,hero:{...run.hero,...p}};
  const result=stepSkyDungeon(near,{type:"stairs",expectedRevision:near.revision},options);
  assert.ok(result.accepted);
  if(!result.accepted)throw Error("rescue rejected");
  assert.equal(result.run.status,"cleared");
  assert.equal(result.run.revision,near.revision+1);
  assert.ok(result.events.some(e=>e.type==="rescued"&&e.value===10));
  assert.equal(stepSkyDungeon(result.run,{type:"stairs",expectedRevision:result.run.revision},options).accepted,false);
  assert.equal(stepSkyDungeon(near,{type:"stairs",expectedRevision:near.revision-1},options).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision},options).accepted,false);
  assert.equal(stepSkyDungeon(near,{type:"stairs",expectedRevision:near.revision}).accepted,false);
 }
});
