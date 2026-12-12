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
function finalFloor(seed:number,stageId:"mt-thunder"|"mt-thunder-peak"="mt-thunder-peak"):DungeonRun{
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
test("Mt Thunder 10F unlocks its separate three-floor peak, not Great Canyon",()=>{
  const prior=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm"];
  assert.equal(canEnterDungeonStage("mt-thunder-peak",prior),false);
  const run=finalFloor(401,"mt-thunder");
  assert.equal(run.floorNumber,10);
  assert.equal(dungeonRescueTarget(run),null);
  assert.equal(run.enemies.some(e=>e.boss),false);
  const cleared=stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},
    {type:"stairs",expectedRevision:run.revision});
  assert.ok(cleared.accepted);
  assert.equal(cleared.run.status,"cleared");
  assert.deepEqual(cleared.events,[{type:"cleared",value:10}]);
  const after=[...prior,cleared.run.dungeonId];
  assert.equal(dungeonStoryCheckpoint(after),6);
  assert.equal(canEnterDungeonStage("mt-thunder-peak",after),true);
  assert.equal(canEnterDungeonStage("great-canyon",after),false);
  const peak=beginSkyDungeon({runId,seed:401,pokemon,stageId:"mt-thunder-peak"});
  assert.equal(peak.floorNumber,1);
  assert.equal(peak.totalFloors,3);
});
test("Shiftry and Zapdos occupy separate safe tiles at Mt Thunder Peak 3F",()=>{
  for(const seed of [0,1,42,401,1422,2004,998877]){
    const run=finalFloor(seed),target=dungeonRescueTarget(run);
    assert.ok(target);
    assert.equal(target.id,"shiftry");
    assert.equal(target.speciesId,275);
    assert.equal(run.floor.rows[target.y]?.[target.x],".");
    assert.deepEqual(run.enemies.filter(e=>e.boss).map(e=>e.speciesId),[145]);
    assert.ok(![...run.enemies,...run.groundItems,...run.traps,run.floor.spawn,run.floor.stairs].some(p=>key(p)===key(target)));
    const visible=canSeeDungeonPosition(run.floor,run.hero,target);
    assert.equal(projectDungeonClientView(run).rescueTarget?.id,visible?"shiftry":undefined);
  }
});
test("Zapdos introduction is durable, blocks attacks, and Shiftry rescue needs actual boss defeat",()=>{
  const initial=finalFloor(401);
  const target=dungeonRescueTarget(initial)!;
  const boss=initial.enemies.find(e=>e.boss)!;
  const atExit={...initial,hero:{...initial.hero,...initial.floor.stairs}};
  assert.equal(stepSkyDungeon(atExit,{type:"stairs",expectedRevision:initial.revision}).accepted,false);
  const neighbor=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]
    .map(([dx,dy])=>({x:boss.x+dx!,y:boss.y+dy!,dx:-dx!,dy:-dy!}))
    .find(p=>key(p)!==key(target)&&canWalk(initial.floor,p,p.dx,p.dy));
  assert.ok(neighbor);
  // Remove only incidental enemies and increase damage in this fixture;
  // boss defeat still goes through the authoritative combat reducer.
  let run:DungeonRun={...initial,enemies:[boss],hero:{...initial.hero,x:neighbor.x,y:neighbor.y,attack:100,defense:100}};
  assert.deepEqual(projectDungeonClientView(run).encounter,{id:"zapdos-intro",step:0,totalSteps:3});
  assert.equal(stepSkyDungeon(run,{type:"attack",dx:neighbor.dx,dy:neighbor.dy,expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"move",slot:0,dx:neighbor.dx,dy:neighbor.dy,expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:2,expectedRevision:run.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(run,{type:"scene-next",expectedStep:step,expectedRevision:run.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.revision,run.revision+1);
    assert.equal(next.run.turn,run.turn);
    assert.equal(next.run.belly,run.belly);
    assert.deepEqual(next.run.hero,run.hero);
    assert.deepEqual(next.run.enemies,run.enemies);
    assert.deepEqual(next.events,[]);
    run=restore(next.run);
  }
  assert.equal(projectDungeonClientView(run).encounter,undefined);
  assert.equal(stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},
    {type:"stairs",expectedRevision:run.revision}).accepted,false);
  const defeated=stepSkyDungeon(run,{type:"attack",dx:neighbor.dx,dy:neighbor.dy,expectedRevision:run.revision});
  assert.ok(defeated.accepted);
  assert.ok(defeated.events.some(e=>e.type==="enemy-fainted"&&e.entityId===boss.id));
  assert.equal(defeated.run.enemies.some(e=>e.boss),false);
  const exit={...defeated.run,hero:{...defeated.run.hero,...run.floor.stairs}};
  assert.equal(projectDungeonClientView(exit).rescueTarget?.speciesId,275);
  const intervention=stepSkyDungeon(exit,{type:"stairs",expectedRevision:exit.revision});
  assert.ok(intervention.accepted);
  assert.ok(intervention.run.encounter?.id==="alakazam-intervention");
  assert.equal(intervention.run.status,"active");
  assert.equal(intervention.run.turn,exit.turn);
  assert.deepEqual(intervention.events,[]);
  let scene=restore(intervention.run);
  const visitors=projectDungeonClientView(scene).rescueVisitors!;
  assert.deepEqual(visitors.map(actor=>actor.speciesId),[65,6,248]);
  assert.equal(new Set(visitors.map(key)).size,3);
  assert.ok(!visitors.some(actor=>[scene.hero,scene.floor.spawn,scene.floor.stairs,target,
    ...scene.enemies,...scene.groundItems,...scene.traps].some(p=>key(p)===key(actor))));
  assert.equal(stepSkyDungeon(scene,{type:"stairs",expectedRevision:scene.revision}).accepted,false);
  assert.equal(stepSkyDungeon(scene,{type:"wait",expectedRevision:scene.revision}).accepted,false);
  assert.equal(stepSkyDungeon(scene,{type:"scene-next",expectedStep:2,expectedRevision:scene.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(scene,{type:"scene-next",expectedStep:step,expectedRevision:scene.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.turn,scene.turn);
    assert.equal(next.run.belly,scene.belly);
    assert.equal(next.run.revision,scene.revision+1);
    assert.deepEqual(next.run.enemies,scene.enemies);
    assert.deepEqual(next.events,[]);
    scene=restore(next.run);
  }
  assert.equal(projectDungeonClientView(scene).rescueVisitors,undefined);
  assert.equal(projectDungeonClientView(scene).encounter,undefined);
  assert.equal(restore({...scene,hero:{...scene.hero,x:visitors[0]!.x,y:visitors[0]!.y}}).hero.x,visitors[0]!.x);
  const clear=stepSkyDungeon(scene,{type:"stairs",expectedRevision:scene.revision});
  assert.ok(clear.accepted);
  assert.equal(clear.run.status,"cleared");
  assert.deepEqual(clear.events,[{type:"rescued",value:275},{type:"cleared",value:3}]);
  assert.equal(stepSkyDungeon(clear.run,{type:"stairs",expectedRevision:clear.run.revision}).accepted,false);
});
test("Zapdos snapshot cannot substitute another encounter or omit the living guardian while pending",()=>{
  const run=finalFloor(401);
  const pending:DungeonRun={...run,encounter:{id:"zapdos-intro",step:1}};
  assert.deepEqual(restore(pending).encounter,pending.encounter);
  assert.throws(()=>restore({...pending,encounter:{id:"skarmory-intro",step:1}}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...pending,enemies:pending.enemies.filter(e=>!e.boss)}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...pending,encounter:{id:"zapdos-intro",step:4}}),/invalid-dungeon-run-snapshot/);
  const mountain=finalFloor(401,"mt-thunder");
  assert.throws(()=>restore({...mountain,encounter:{id:"zapdos-intro",step:1}}),/invalid-dungeon-run-snapshot/);
});
test("cooperative Zapdos dialogue is global, ordered and revision-bound",()=>{
  const run=finalFloor(401),boss=run.enemies.find(e=>e.boss)!;
  const target=dungeonRescueTarget(run)!;
  const neighbor=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]
    .map(([dx,dy])=>({x:boss.x+dx!,y:boss.y+dy!}))
    .find(p=>key(p)!==key(target)&&run.floor.rows[p.y]?.[p.x]==="."&&!run.enemies.some(e=>key(e)===key(p)));
  assert.ok(neighbor);
  const third=[[1,0],[-1,0],[0,1],[0,-1]]
    .map(([dx,dy])=>({x:run.hero.x+dx!,y:run.hero.y+dy!}))
    .find(p=>run.floor.rows[p.y]?.[p.x]==="."&&key(p)!==key(neighbor)&&!run.enemies.some(e=>key(e)===key(p)));
  assert.ok(third);
  const heroes=[{...run.hero,playerId:1},
    {...run.hero,...neighbor,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...third,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"mt-thunder-peak" as const,dungeon:run,heroes};
  assert.equal(projectDungeonCoopClientView(expedition,1).encounter?.id,"zapdos-intro");
  assert.equal(stepDungeonCoopExpedition(expedition,1,{type:"wait",expectedRevision:run.revision}).accepted,false);
  const next=stepDungeonCoopExpedition(expedition,2,{type:"scene-next",expectedStep:0,expectedRevision:run.revision});
  assert.ok(next.accepted);
  assert.equal(next.expedition.dungeon.turn,run.turn);
  assert.equal(projectDungeonCoopClientView(next.expedition,1).encounter?.step,1);
  assert.equal(stepDungeonCoopExpedition(next.expedition,3,{type:"scene-next",expectedStep:0,expectedRevision:run.revision}).accepted,false);
});

test("Alakazam team resumes safely and is filtered independently for each observer",()=>{
  const run=finalFloor(401);
  const exit:DungeonRun={...run,enemies:[],hero:{...run.hero,...run.floor.stairs}};
  // Historical snapshots that already defeated Zapdos remain resumable.
  const started=stepSkyDungeon(restore(exit),{type:"stairs",expectedRevision:exit.revision});
  assert.ok(started.accepted);
  assert.ok(started.run.encounter?.id==="alakazam-intervention");
  const scene=started.run.encounter;
  const restored=restore(started.run);
  assert.deepEqual(restored.encounter,scene);
  const distant={...restored,hero:{...restored.hero,...restored.floor.spawn}};
  const expected=scene.actors.filter(actor=>canSeeDungeonPosition(distant.floor,distant.hero,actor));
  assert.equal(projectDungeonClientView(distant).rescueVisitors?.length??0,expected.length);
  for(const encounter of [
    {...scene,actors:[scene.actors[0]!,scene.actors[0]!,scene.actors[2]!]},
    {...scene,actors:[...scene.actors,scene.actors[0]!]},
    {...scene,actors:[scene.actors[0]!,scene.actors[1]!,exit.floor.stairs]},
    {...scene,actors:[scene.actors[0]!,scene.actors[1]!,dungeonRescueTarget(exit)!]},
    {...scene,actors:[scene.actors[0]!,scene.actors[1]!,{x:-1,y:1}]},
    {...scene,step:4},
  ])assert.throws(()=>restore({...restored,encounter}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...restored,enemies:run.enemies}),/invalid-dungeon-run-snapshot/);
});
test("cooperative intervention reserves all visitor tiles away from teammates and requires shared completion",()=>{
  const run=finalFloor(401),exit=run.floor.stairs,target=dungeonRescueTarget(run)!;
  const tiles=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]]
    .map(([dx,dy])=>({x:exit.x+dx!,y:exit.y+dy!}))
    .filter(p=>run.floor.rows[p.y]?.[p.x]==="."&&key(p)!==key(target));
  assert.ok(tiles.length>=2);
  const heroes=[{...run.hero,...exit,playerId:1},
    {...run.hero,...tiles[0]!,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...tiles[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"mt-thunder-peak" as const,dungeon:{...run,enemies:[],hero:heroes[0]!},heroes};
  const started=stepDungeonCoopExpedition(expedition,1,{type:"stairs",expectedRevision:run.revision});
  assert.ok(started.accepted);
  assert.ok(started.expedition.dungeon.encounter?.id==="alakazam-intervention");
  assert.ok(started.expedition.dungeon.encounter.actors.every(actor=>!heroes.some(h=>key(h)===key(actor))));
  let current=started.expedition;
  assert.equal(projectDungeonCoopClientView(current,2).encounter?.step,0);
  assert.equal(stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepDungeonCoopExpedition(current,step+1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision});
    assert.ok(next.accepted);
    assert.deepEqual(next.expedition.heroes,current.heroes);
    current=next.expedition;
  }
  assert.equal(projectDungeonCoopClientView(current,1).rescueVisitors,undefined);
  const cleared=stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision});
  assert.ok(cleared.accepted);
  assert.deepEqual(cleared.events,[{type:"rescued",value:275},{type:"cleared",value:3}]);
});
