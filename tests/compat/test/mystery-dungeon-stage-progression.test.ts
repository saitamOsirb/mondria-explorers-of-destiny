import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { DUNGEON_STAGES, canEnterDungeonStage, dungeonStage,
  unlockedDungeonStages } from "../src/mondria-chronicles/modes/mystery-dungeon/stages.js";
import { generateRedRescueInspiredFloor } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import { decodeDungeonActiveCommand } from "../src/mondria-chronicles/modes/mystery-dungeon/active-command-protocol.js";

test("GBA story campaign has 19 ordered, separate stage segments and source floor totals", () => {
  assert.equal(DUNGEON_STAGES.length, 19);
  assert.deepEqual(DUNGEON_STAGES.slice(0, 3).map(stage => [stage.id, stage.floors]), [
    ["tiny-woods", 3], ["thunderwave-cave", 5], ["mt-steel", 9],
  ]);
  assert.deepEqual(DUNGEON_STAGES.slice(-2).map(stage => [stage.id, stage.floors]), [
    ["sky-tower", 25], ["sky-tower-summit", 9],
  ]);
  assert.equal(DUNGEON_STAGES.reduce((total, stage) => total + stage.floors, 0), 187);
  assert.equal(dungeonStage("not-a-dungeon"), undefined);
  assert.equal(new Set(DUNGEON_STAGES.map(stage => stage.id)).size, DUNGEON_STAGES.length);
});

test("unlocking requires each previous clear; later forged or unordered clears cannot skip", () => {
  assert.deepEqual(unlockedDungeonStages([]), ["tiny-woods"]);
  assert.equal(canEnterDungeonStage("thunderwave-cave", ["mt-steel"]), false);
  assert.deepEqual(unlockedDungeonStages(["tiny-woods", "mt-steel"]), [
    "tiny-woods", "thunderwave-cave",
  ]);
  assert.deepEqual(unlockedDungeonStages(["tiny-woods", "thunderwave-cave"]), [
    "tiny-woods", "thunderwave-cave", "mt-steel",
  ]);
  assert.deepEqual(unlockedDungeonStages(["mondria-deepwood"]), [
    "tiny-woods", "thunderwave-cave",
  ]);
  assert.equal(unlockedDungeonStages(DUNGEON_STAGES.map(stage => stage.id)).length, 19);
});

test("a stage run uses its exact floor count and retains stage identity after stairs", () => {
  const pokemon = { individualId: "84d84b74-7223-4053-844d-8c320cd16d3e", speciesId: 25 };
  let run = beginSkyDungeon({ runId: "stage-trial", seed: 401, pokemon, stageId: "tiny-woods" });
  assert.equal(run.totalFloors, 3);
  assert.equal(run.dungeonId, "tiny-woods");
  for (let floorNumber = 1; floorNumber <= 3; floorNumber++) {
    assert.equal(run.floorNumber, floorNumber);
    assert.equal(run.floor.dungeonId, "tiny-woods");
    const result = stepSkyDungeon(
      { ...run, hero: { ...run.hero, ...run.floor.stairs } },
      { type: "stairs", expectedRevision: run.revision },
    );
    assert.equal(result.accepted, true);
    if (!result.accepted) throw new Error("Expected a valid stair transition");
    run = result.run;
  }
  assert.equal(run.status, "cleared");
  assert.equal(run.dungeonId, "tiny-woods");
  const other = generateRedRescueInspiredFloor(401, 1, "thunderwave-cave");
  assert.equal(other.dungeonId, "thunderwave-cave");
  assert.notDeepEqual(other.rows, generateRedRescueInspiredFloor(401, 1, "tiny-woods").rows);
  assert.throws(() => beginSkyDungeon({
    runId: "bad", seed: 4, pokemon, stageId: "tiny-woods", floors: 99,
  }), /dungeon-stage-floor-count-mismatch/);
});

test("versioned start command accepts known GBA stages and rejects arbitrary stage IDs", () => {
  const base = {
    version: 1, kind: "start", requestId: "md_stage_request_1",
    individualId: "84d84b74-7223-4053-844d-8c320cd16d3e",
  };
  const accepted = decodeDungeonActiveCommand(JSON.stringify({ ...base, stageId: "mt-steel" }));
  assert.equal(accepted?.kind, "start");
  if (accepted?.kind === "start") assert.equal(accepted.stageId, "mt-steel");
  assert.equal(decodeDungeonActiveCommand(JSON.stringify({
    ...base, stageId: "sky-tower-unknown",
  })), null);
});

test("every GBA story segment has generated enemies and optional boss on its final floor", () => {
  const pokemon = { individualId: "84d84b74-7223-4053-844d-8c320cd16d3e", speciesId: 25 };
  for (const stage of DUNGEON_STAGES) {
    let run = beginSkyDungeon({
      runId: "story-" + stage.id, seed: 1422, pokemon, stageId: stage.id,
    });
    for (let floor = 1; floor < stage.floors; floor++) {
      const passed = stepSkyDungeon({
        ...run, hero: { ...run.hero, ...run.floor.stairs },
      }, { type: "stairs", expectedRevision: run.revision });
      assert.equal(passed.accepted, true, stage.id + " stair transition");
      if (!passed.accepted) throw new Error("Missing stage transition");
      run = passed.run;
    }
    assert.equal(run.floorNumber, stage.floors);
    assert.equal(run.dungeonId, stage.id);
    assert.match(stage.tint, /^#[0-9a-f]{6}$/i);
    assert.ok(run.enemies.some(enemy => enemy.speciesId &&
      stage.enemies.some(species => species === enemy.speciesId)));
    const guardians = run.enemies.filter(enemy => enemy.boss);
    assert.deepEqual(guardians.map(enemy => enemy.speciesId), [...stage.bosses]);
    assert.equal(new Set(run.enemies.map(enemy => enemy.x + ":" + enemy.y)).size,
      run.enemies.length);
    if (guardians.length) {
      const denied = stepSkyDungeon({
        ...run, hero: { ...run.hero, ...run.floor.stairs },
      }, { type: "stairs", expectedRevision: run.revision });
      assert.equal(denied.accepted, false);
      if (!denied.accepted) assert.equal(denied.reason, "blocked");
    }
    let atExit = { ...run, enemies: run.enemies.filter(enemy => !enemy.boss),
      hero: { ...run.hero, ...run.floor.stairs } };
    if (stage.id === "mt-steel" || stage.id === "silent-chasm" || stage.id === "mt-thunder-peak" || stage.id === "great-canyon" || stage.id === "mt-blaze-peak" || stage.id === "frosty-grotto") {
      const assist = stepSkyDungeon(atExit,{type:"stairs",expectedRevision:atExit.revision});
      assert.ok(assist.accepted);
      assert.equal(assist.run.encounter?.id,stage.id === "mt-steel" ? "magnemite-assist" : stage.id === "silent-chasm" ? "zapdos-abduction" : stage.id === "mt-thunder-peak" ? "alakazam-intervention" : stage.id === "great-canyon" ? "xatu-revelation" : stage.id === "mt-blaze-peak" ? "moltres-truce" : "articuno-truce");
      atExit = {...assist.run,enemies:[...assist.run.enemies]};
      for(let step=0;step<3;step++){
        const next=stepSkyDungeon(atExit,{type:"scene-next",expectedStep:step,expectedRevision:atExit.revision});
        assert.ok(next.accepted);
        atExit={...next.run,enemies:[...next.run.enemies]};
      }
    }
    const cleared = stepSkyDungeon(atExit, { type: "stairs", expectedRevision: atExit.revision });
    assert.equal(cleared.accepted, true);
    if (cleared.accepted) assert.equal(cleared.run.status, "cleared");
  }
});
