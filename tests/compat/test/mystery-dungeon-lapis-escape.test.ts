import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import { dungeonStage } from "../src/shared/dungeon-stages-catalog.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const runId="550e8400-e29b-41d4-a716-446655440099";
const pokemon={individualId:"550e8400-e29b-41d4-a716-446655440000",speciesId:25};
const kit=[{kind:"ration",quantity:1},{kind:"healing-herb",quantity:1},{kind:"pp-tonic",quantity:1}];
const begin=(stageId:"lapis-cave"|"mt-blaze"|"tiny-woods"|"mt-blaze-peak")=>beginSkyDungeon({runId,seed:401,pokemon,stageId});
function restore(run:DungeonRun):DungeonRun{
  return restoreDungeonRun<DungeonRun>({run_id:run.runId,pokemon_individual_id:pokemon.individualId,
    status:run.status,revision:run.revision,run_json:JSON.parse(JSON.stringify(run))},
    {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>dungeonStage(id)?.floors,validIndividualId:v=>typeof v==="string"&&v.length===36});
}
test("Lapis and Mt Blaze receive exactly one isolated starter kit; other stages are unchanged",()=>{
  for(const stage of ["lapis-cave","mt-blaze"] as const){
    const run=begin(stage);
    assert.deepEqual(run.bag,kit);
    assert.deepEqual(projectDungeonClientView(run).bag,kit);
    assert.deepEqual(restore(run).bag,kit);
  }
  assert.deepEqual(begin("tiny-woods").bag,[]);
  assert.deepEqual(begin("mt-blaze-peak").bag,[]);
});
test("consumed refuge ration is never restored by reconnect, stale command or any of 14 Lapis floors",()=>{
  let run={...begin("lapis-cave"),belly:45,enemies:[]};
  const consumed=stepSkyDungeon(run,{type:"use-item",kind:"ration",expectedRevision:run.revision});
  assert.ok(consumed.accepted);
  assert.ok(consumed.run.belly>45);
  assert.deepEqual(consumed.run.bag,kit.slice(1));
  assert.equal(stepSkyDungeon(consumed.run,{type:"use-item",kind:"ration",expectedRevision:run.revision}).accepted,false);
  let current=restore(consumed.run);
  assert.equal(stepSkyDungeon(current,{type:"use-item",kind:"ration",expectedRevision:current.revision}).accepted,false);
  for(let floor=1;floor<=14;floor++){
    assert.equal(current.floorNumber,floor);
    assert.deepEqual(current.bag,kit.slice(1));
    assert.equal(stepSkyDungeon({...current,hero:{...current.hero,...current.floor.spawn}},
      {type:"stairs",expectedRevision:current.revision}).accepted,false);
    const next=stepSkyDungeon({...current,hero:{...current.hero,...current.floor.stairs}},
      {type:"stairs",expectedRevision:current.revision});
    assert.ok(next.accepted);
    current=restore(next.run);
  }
  assert.equal(current.status,"cleared");
  assert.equal(current.floorNumber,14);
  assert.deepEqual(current.bag,kit.slice(1));
});
