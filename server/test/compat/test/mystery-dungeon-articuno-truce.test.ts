import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { canWalk } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import { canSeeDungeonPosition } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/vision.js";
import { stepDungeonCoopExpedition, projectDungeonCoopClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import { canEnterDungeonStage, dungeonStoryCheckpoint, dungeonStage } from "../src/shared/dungeon-stages-catalog.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon={individualId:"550e8400-e29b-41d4-a716-446655440000",speciesId:25};
const runId="550e8400-e29b-41d4-a716-446655440099";
const key=(p:{x:number;y:number})=>p.x+":"+p.y;
function finalFloor(seed:number,stageId:"frosty-forest"|"frosty-grotto"="frosty-grotto"):DungeonRun{
  let run=beginSkyDungeon({runId,seed,stageId,pokemon});
  for(let floor=1;floor<run.totalFloors;floor++){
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
      stageFloors:id=>dungeonStage(id)?.floors,validIndividualId:v=>typeof v==="string"&&v.length===36});
}
test("Frosty Forest has nine floors and Frosty Grotto has five with Articuno",()=>{
  const mountain=finalFloor(401,"frosty-forest");
  assert.equal(mountain.floorNumber,9);
  assert.equal(mountain.enemies.some(e=>e.boss),false);
  const clear=stepSkyDungeon({...mountain,hero:{...mountain.hero,...mountain.floor.stairs}},
    {type:"stairs",expectedRevision:mountain.revision});
  assert.ok(clear.accepted);assert.equal(clear.run.status,"cleared");
  const prior=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon","lapis-cave","mt-blaze","mt-blaze-peak"];
  assert.equal(canEnterDungeonStage("frosty-grotto",prior),false);
  assert.equal(dungeonStoryCheckpoint([...prior,clear.run.dungeonId]),12);
  assert.equal(canEnterDungeonStage("frosty-grotto",[...prior,clear.run.dungeonId]),true);
  assert.equal(canEnterDungeonStage("mt-freeze",[...prior,clear.run.dungeonId]),false);
  for(const seed of [0,1,42,401,1422,2004,998877]){
    const peak=finalFloor(seed);
    assert.equal(peak.floorNumber,5);
    assert.deepEqual(peak.enemies.filter(e=>e.boss).map(e=>e.speciesId),[144]);
    assert.equal(dungeonRescueTarget(peak),null);
  }
});
test("Articuno intro blocks combat, truce requires actual victory and ordered acknowledgments",()=>{
  const initial=finalFloor(401),boss=initial.enemies.find(e=>e.boss)!;
  const neighbor=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]
    .map(([dx,dy])=>({x:boss.x+dx!,y:boss.y+dy!,dx:-dx!,dy:-dy!}))
    .find(p=>canWalk(initial.floor,p,p.dx,p.dy));
  assert.ok(neighbor);
  let run:DungeonRun={...initial,enemies:[boss],hero:{...initial.hero,x:neighbor.x,y:neighbor.y,attack:100,defense:100}};
  assert.deepEqual(projectDungeonClientView(run).encounter,{id:"articuno-intro",step:0,totalSteps:3});
  const action={type:"attack" as const,dx:neighbor.dx,dy:neighbor.dy};
  assert.equal(stepSkyDungeon(run,{...action,expectedRevision:run.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(run,{type:"scene-next",expectedStep:step,expectedRevision:run.revision});
    assert.ok(next.accepted);assert.equal(next.run.turn,run.turn);
    assert.deepEqual(next.run.enemies,run.enemies);assert.deepEqual(next.events,[]);
    run=restore(next.run);
  }
  assert.equal(stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},{type:"stairs",expectedRevision:run.revision}).accepted,false);
  const defeat=stepSkyDungeon(run,{...action,expectedRevision:run.revision});
  assert.ok(defeat.accepted);
  assert.ok(defeat.events.some(e=>e.type==="enemy-fainted"&&e.entityId===boss.id));
  assert.equal(defeat.run.enemies.some(e=>e.boss),false);
  const exit={...defeat.run,hero:{...defeat.run.hero,...run.floor.stairs}};
  const start=stepSkyDungeon(exit,{type:"stairs",expectedRevision:exit.revision});
  assert.ok(start.accepted);assert.equal(start.run.status,"active");
  assert.deepEqual(start.events,[]);
  run=restore(start.run);
  assert.equal(run.encounter?.id,"articuno-truce");
  const actor=projectDungeonClientView(run).rescueAssistant!;
  assert.equal(actor.speciesId,144);
  assert.ok(![run.hero,run.floor.spawn,run.floor.stairs,...run.enemies,...run.traps,...run.groundItems].some(p=>key(p)===key(actor)));
  assert.equal(stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"wait",expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:2,expectedRevision:run.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(run,{type:"scene-next",expectedStep:step,expectedRevision:run.revision});
    assert.ok(next.accepted);assert.equal(next.run.revision,run.revision+1);
    assert.equal(next.run.turn,run.turn);assert.equal(next.run.belly,run.belly);
    assert.deepEqual(next.events,[]);run=restore(next.run);
  }
  assert.equal(projectDungeonClientView(run).encounter,undefined);
  assert.equal(projectDungeonClientView(run).rescueAssistant,undefined);
  const clear=stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision});
  assert.ok(clear.accepted);assert.deepEqual(clear.events,[{type:"cleared",value:5}]);
  assert.equal(clear.run.status,"cleared");
  const clearedIds=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak","great-canyon","lapis-cave","mt-blaze","mt-blaze-peak","frosty-forest",clear.run.dungeonId];
  assert.equal(dungeonStoryCheckpoint(clearedIds),13);
  assert.equal(canEnterDungeonStage("mt-freeze",clearedIds),true);
});
test("Articuno truce restores historical defeated runs and rejects forged geometry or live boss",()=>{
  const run=finalFloor(401);
  const pending:DungeonRun={...run,encounter:{id:"articuno-intro",step:1}};
  assert.deepEqual(restore(pending).encounter,pending.encounter);
  assert.throws(()=>restore({...pending,enemies:run.enemies.filter(e=>!e.boss)}),/invalid-dungeon-run-snapshot/);
  const exit:DungeonRun={...run,enemies:[],hero:{...run.hero,...run.floor.stairs}};
  const started=stepSkyDungeon(restore(exit),{type:"stairs",expectedRevision:exit.revision});
  assert.ok(started.accepted);
  const scene=started.run.encounter;
  assert.ok(scene?.id==="articuno-truce");
  const distant={...started.run,hero:{...started.run.hero,...run.floor.spawn}};
  assert.equal(projectDungeonClientView(distant).rescueAssistant?.id,
    canSeeDungeonPosition(run.floor,distant.hero,scene.actor)?"articuno":undefined);
  for(const encounter of [{...scene,step:4},{...scene,actor:run.floor.stairs},{...scene,actor:run.floor.spawn},{...scene,actor:{x:-1,y:0}}])
    assert.throws(()=>restore({...started.run,encounter}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...started.run,enemies:run.enemies}),/invalid-dungeon-run-snapshot/);
  const mountain=finalFloor(401,"frosty-forest");
  assert.throws(()=>restore({...mountain,encounter:scene}),/invalid-dungeon-run-snapshot/);
});
test("cooperative truce uses shared revisions and reserves actor away from allies",()=>{
  const run=finalFloor(401),exit=run.floor.stairs;
  const tiles=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]]
    .map(([dx,dy])=>({x:exit.x+dx!,y:exit.y+dy!})).filter(p=>run.floor.rows[p.y]?.[p.x]===".");
  assert.ok(tiles.length>=2);
  const heroes=[{...run.hero,...exit,playerId:1},
    {...run.hero,...tiles[0]!,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...tiles[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"frosty-grotto" as const,dungeon:{...run,enemies:[],hero:heroes[0]!},heroes};
  const started=stepDungeonCoopExpedition(expedition,1,{type:"stairs",expectedRevision:run.revision});
  assert.ok(started.accepted);
  const scene=started.expedition.dungeon.encounter;
  assert.ok(scene?.id==="articuno-truce");
  assert.ok(!heroes.some(h=>key(h)===key(scene.actor)));
  let current=started.expedition;
  for(let step=0;step<3;step++){
    for(const hero of current.heroes){
      const projected=projectDungeonCoopClientView(current,hero.playerId);
      assert.equal(projected.encounter?.step,step);
      assert.equal(projected.rescueAssistant?.id,canSeeDungeonPosition(run.floor,hero,scene.actor)?"articuno":undefined);
    }
    assert.equal(stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision}).accepted,false);
    const next=stepDungeonCoopExpedition(current,step+1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision});
    assert.ok(next.accepted);assert.deepEqual(next.expedition.heroes,current.heroes);
    assert.equal(stepDungeonCoopExpedition(next.expedition,1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision}).accepted,false);
    current=next.expedition;
  }
  const clear=stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision});
  assert.ok(clear.accepted);assert.deepEqual(clear.events,[{type:"cleared",value:5}]);
});
