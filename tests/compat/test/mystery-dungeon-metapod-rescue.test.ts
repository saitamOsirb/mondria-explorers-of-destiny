import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { canWalk } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import { stepDungeonCoopExpedition, projectDungeonCoopClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon={individualId:"550e8400-e29b-41d4-a716-446655440000",speciesId:25};
const runId="550e8400-e29b-41d4-a716-446655440099";
const key=(p:{x:number;y:number})=>p.x+":"+p.y;
function finalFloor(seed:number):DungeonRun{
  let run=beginSkyDungeon({runId,seed,stageId:"sinister-woods",pokemon});
  for(let floor=1;floor<13;floor++){
    assert.equal(dungeonRescueTarget(run),null);
    assert.equal(projectDungeonClientView(run).encounter,undefined);
    const next=stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},
      {type:"stairs",expectedRevision:run.revision});
    assert.ok(next.accepted);
    run=next.run;
  }
  return run;
}
function restore(run:DungeonRun):DungeonRun{
  return restoreDungeonRun<DungeonRun>({run_id:run.runId,pokemon_individual_id:pokemon.individualId,
    status:run.status,revision:run.revision,run_json:JSON.parse(JSON.stringify(run))},
    {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>id==="sinister-woods"?13:undefined,validIndividualId:v=>typeof v==="string"&&v.length===36});
}
function finishIntro(run:DungeonRun):DungeonRun{
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(run,{type:"scene-next",expectedStep:step,expectedRevision:run.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.turn,run.turn);
    assert.equal(next.run.belly,run.belly);
    assert.deepEqual(next.run.hero,run.hero);
    assert.deepEqual(next.run.enemies,run.enemies);
    assert.deepEqual(next.events,[]);
    run=restore(next.run);
  }
  return run;
}
test("Metapod and three distinct guardians spawn safely on Sinister Woods 13F",()=>{
  for(const seed of [0,1,42,401,1422,2004,998877]){
    const run=finalFloor(seed), target=dungeonRescueTarget(run);
    assert.ok(target);
    assert.equal(target.id,"metapod");
    assert.equal(target.speciesId,11);
    assert.equal(run.floor.rows[target.y]?.[target.x],".");
    assert.deepEqual(run.enemies.filter(e=>e.boss).map(e=>e.speciesId),[94,23,308]);
    assert.equal(new Set(run.enemies.map(key)).size,run.enemies.length);
    assert.ok(![...run.enemies,...run.groundItems,...run.traps].some(p=>key(p)===key(target)));
    assert.equal(projectDungeonClientView(run).rescueTarget,undefined);
  }
});
test("one persistent group dialogue protects all three rivals; actual combat clears only after every defeat",()=>{
  const initial=finalFloor(401);
  // Remove only incidental enemies from the test fixture, not the three bosses.
  let run:DungeonRun={...initial,enemies:initial.enemies.filter(e=>e.boss),
    hero:{...initial.hero,...initial.floor.stairs,attack:100,defense:100}};
  const target=dungeonRescueTarget(run)!;
  assert.deepEqual(projectDungeonClientView(run).encounter,{id:"meanies-intro",step:0,totalSteps:3});
  assert.deepEqual(projectDungeonClientView(run).rescueTarget,target);
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:2,expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"wait",expectedRevision:run.revision}).accepted,false);
  const neighbor=(state:DungeonRun,boss:typeof state.enemies[number])=>{
    return [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]].map(([dx,dy])=>
      ({x:boss.x+dx!,y:boss.y+dy!,dx:-dx!,dy:-dy!}))
      .find(p=>key(p)!==key(target)&&!state.enemies.some(e=>key(e)===key(p))&&canWalk(state.floor,p,p.dx,p.dy));
  };
  for(const boss of run.enemies){
    const p=neighbor(run,boss);assert.ok(p);
    const positioned={...run,hero:{...run.hero,x:p.x,y:p.y}};
    assert.equal(stepSkyDungeon(positioned,{type:"attack",dx:p.dx,dy:p.dy,expectedRevision:run.revision}).accepted,false);
  }
  run=finishIntro(run);
  assert.equal(projectDungeonClientView(run).encounter,undefined);
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:0,expectedRevision:run.revision}).accepted,false);
  for(let remaining=3;remaining>0;remaining--){
    const boss=run.enemies.find(e=>e.boss)!;
    const p=neighbor(run,boss);assert.ok(p);
    const positioned={...run,hero:{...run.hero,x:p.x,y:p.y}};
    const next=stepSkyDungeon(positioned,{type:"attack",dx:p.dx,dy:p.dy,expectedRevision:run.revision});
    assert.ok(next.accepted);
    assert.ok(next.events.some(e=>e.type==="enemy-fainted"&&e.entityId===boss.id));
    run=next.run;
    assert.equal(run.enemies.filter(e=>e.boss).length,remaining-1);
    const exit={...run,hero:{...run.hero,...run.floor.stairs}};
    const attempt=stepSkyDungeon(exit,{type:"stairs",expectedRevision:run.revision});
    if(remaining>1)assert.equal(attempt.accepted,false);
    else{
      assert.ok(attempt.accepted);
      assert.equal(attempt.run.status,"cleared");
      assert.deepEqual(attempt.events,[{type:"rescued",value:11},{type:"cleared",value:13}]);
    }
  }
});
test("saved group encounter cannot use another stage's scene or persist without a living rival",()=>{
  const run=finalFloor(401);
  const pending:DungeonRun={...run,encounter:{id:"meanies-intro",step:1}};
  assert.deepEqual(restore(pending).encounter,pending.encounter);
  assert.throws(()=>restore({...pending,encounter:{id:"skarmory-intro",step:1}}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...pending,enemies:pending.enemies.filter(e=>!e.boss)}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...pending,encounter:{id:"meanies-intro",step:4}}),/invalid-dungeon-run-snapshot/);
});
test("cooperative Meanies introduction shares a revision and blocks distant teammates",()=>{
  const run=finalFloor(401);
  const third=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy])=>canWalk(run.floor,run.hero,dx!,dy!))!;
  const heroes=[{...run.hero,playerId:1},
    {...run.hero,...run.floor.stairs,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,x:run.hero.x+third[0]!,y:run.hero.y+third[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"sinister-woods" as const,dungeon:run,heroes};
  assert.equal(projectDungeonCoopClientView(expedition,1).encounter?.id,"meanies-intro");
  assert.equal(stepDungeonCoopExpedition(expedition,1,{type:"wait",expectedRevision:run.revision}).accepted,false);
  const next=stepDungeonCoopExpedition(expedition,2,{type:"scene-next",expectedStep:0,expectedRevision:run.revision});
  assert.ok(next.accepted);
  assert.equal(next.expedition.dungeon.turn,run.turn);
  assert.equal(projectDungeonCoopClientView(next.expedition,1).encounter?.step,1);
  assert.equal(stepDungeonCoopExpedition(next.expedition,3,{type:"scene-next",expectedStep:0,expectedRevision:run.revision}).accepted,false);
});
