import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { canSeeDungeonPosition } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/vision.js";
import { stepDungeonCoopExpedition, projectDungeonCoopClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import { dungeonStage, canEnterDungeonStage } from "../src/shared/dungeon-stages-catalog.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon={individualId:"550e8400-e29b-41d4-a716-446655440000",speciesId:25};
const runId="550e8400-e29b-41d4-a716-446655440099";
const key=(p:{x:number;y:number})=>p.x+":"+p.y;
function finalFloor(seed:number):DungeonRun{
  let run=beginSkyDungeon({runId,seed,stageId:"great-canyon",pokemon});
  assert.equal(run.totalFloors,12);
  for(let floor=1;floor<12;floor++){
    assert.equal(dungeonRescueTarget(run),null);
    assert.equal(projectDungeonClientView(run).encounter,undefined);
    const next=stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},
      {type:"stairs",expectedRevision:run.revision});
    assert.ok(next.accepted);run=next.run;
  }
  return run;
}
function restore(run:DungeonRun):DungeonRun{
  return restoreDungeonRun<DungeonRun>({run_id:run.runId,pokemon_individual_id:pokemon.individualId,
    status:run.status,revision:run.revision,run_json:JSON.parse(JSON.stringify(run))},
    {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>dungeonStage(id)?.floors,validIndividualId:v=>typeof v==="string"&&v.length===36});
}
test("Xatu is a noncombatant objective on Great Canyon 12F, with independent real sight",()=>{
  for(const seed of [0,1,42,401,1422,2004,998877]){
    const run=finalFloor(seed),target=dungeonRescueTarget(run);
    assert.ok(target);assert.equal(target.id,"xatu");assert.equal(target.speciesId,178);
    assert.equal(run.floor.rows[target.y]?.[target.x],".");
    assert.equal(run.enemies.some(e=>e.boss||e.speciesId===178),false);
    assert.ok(![run.floor.spawn,run.floor.stairs,...run.enemies,...run.groundItems,...run.traps].some(p=>key(p)===key(target)));
    assert.equal(projectDungeonClientView(run).rescueTarget?.id,
      canSeeDungeonPosition(run.floor,run.hero,target)?"xatu":undefined);
    const exit={...run,hero:{...run.hero,...run.floor.stairs}};
    assert.deepEqual(projectDungeonClientView(exit).rescueTarget,target);
    assert.equal(stepSkyDungeon(exit,{type:"walk",dx:target.x-exit.hero.x,dy:target.y-exit.hero.y,expectedRevision:exit.revision}).accepted,false);
  }
});
test("Xatu requires the real exit interaction and three durable ordered steps, without rescue rewards",()=>{
  const run=finalFloor(401);
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:0,expectedRevision:run.revision}).accepted,false);
  const exit={...run,hero:{...run.hero,...run.floor.stairs}};
  const started=stepSkyDungeon(exit,{type:"stairs",expectedRevision:exit.revision});
  assert.ok(started.accepted);
  assert.equal(started.run.status,"active");
  assert.equal(started.run.turn,exit.turn);
  assert.deepEqual(started.events,[]);
  let current=restore(started.run);
  assert.deepEqual(projectDungeonClientView(current).encounter,{id:"xatu-revelation",step:0,totalSteps:3});
  assert.equal(stepSkyDungeon(current,{type:"stairs",expectedRevision:current.revision}).accepted,false);
  assert.equal(stepSkyDungeon(current,{type:"wait",expectedRevision:current.revision}).accepted,false);
  assert.equal(stepSkyDungeon(current,{type:"scene-next",expectedStep:2,expectedRevision:current.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(current,{type:"scene-next",expectedStep:step,expectedRevision:current.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.revision,current.revision+1);
    assert.equal(next.run.turn,current.turn);
    assert.equal(next.run.belly,current.belly);
    assert.deepEqual(next.run.hero,current.hero);
    assert.deepEqual(next.run.enemies,current.enemies);
    assert.deepEqual(next.run.bag,current.bag);
    assert.deepEqual(next.events,[]);
    assert.equal(stepSkyDungeon(next.run,{type:"scene-next",expectedStep:step,expectedRevision:current.revision}).accepted,false);
    current=restore(next.run);
  }
  assert.equal(projectDungeonClientView(current).encounter,undefined);
  assert.equal(projectDungeonClientView(current).rescueTarget?.id,"xatu");
  const clear=stepSkyDungeon(current,{type:"stairs",expectedRevision:current.revision});
  assert.ok(clear.accepted);assert.equal(clear.run.status,"cleared");
  assert.deepEqual(clear.events,[{type:"cleared",value:12}]);
  assert.equal(stepSkyDungeon(clear.run,{type:"stairs",expectedRevision:clear.run.revision}).accepted,false);
  const prior=["tiny-woods","thunderwave-cave","mt-steel","sinister-woods","silent-chasm","mt-thunder","mt-thunder-peak"];
  assert.equal(canEnterDungeonStage("lapis-cave",prior),false);
  assert.equal(canEnterDungeonStage("lapis-cave",[...prior,clear.run.dungeonId]),true);
});
test("Xatu snapshot rejects wrong scene, steps, floor and absent objective tile",()=>{
  const run=finalFloor(401),exit={...run,hero:{...run.hero,...run.floor.stairs}};
  const started=stepSkyDungeon(exit,{type:"stairs",expectedRevision:exit.revision});
  assert.ok(started.accepted);
  assert.deepEqual(restore(started.run).encounter,{id:"xatu-revelation",step:0});
  for(const encounter of [{id:"xatu-revelation",step:4},{id:"zapdos-intro",step:0},
      {id:"xatu-revelation",step:0,actor:exit.floor.stairs}] as const)
    assert.throws(()=>restore({...started.run,encounter}),/invalid-dungeon-run-snapshot/);
  const first=beginSkyDungeon({runId,seed:401,stageId:"great-canyon",pokemon});
  assert.throws(()=>restore({...first,encounter:{id:"xatu-revelation",step:0}}),/invalid-dungeon-run-snapshot/);
  const target=dungeonRescueTarget(exit)!;
  const rows=exit.floor.rows.map((row,y)=>[...row].map((cell,x)=>
    Math.abs(x-exit.floor.stairs.x)+Math.abs(y-exit.floor.stairs.y)===1?"#":cell).join(""));
  assert.equal(dungeonRescueTarget({...exit,floor:{...exit.floor,rows}}),null);
  assert.throws(()=>restore({...started.run,floor:{...exit.floor,rows}}),/invalid-dungeon-run-snapshot/);
  assert.ok(target);
});
test("cooperative audience shares revisions and each observer has its own fog projection",()=>{
  const run=finalFloor(401),exit=run.floor.stairs,target=dungeonRescueTarget(run)!;
  const tiles=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]]
    .map(([dx,dy])=>({x:exit.x+dx!,y:exit.y+dy!}))
    .filter(p=>run.floor.rows[p.y]?.[p.x]==="."&&key(p)!==key(target));
  assert.ok(tiles.length>=2);
  const heroes=[{...run.hero,...exit,playerId:1},
    {...run.hero,...tiles[0]!,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...tiles[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"great-canyon" as const,dungeon:{...run,hero:heroes[0]!},heroes};
  const started=stepDungeonCoopExpedition(expedition,1,{type:"stairs",expectedRevision:run.revision});
  assert.ok(started.accepted);
  let current=started.expedition;
  assert.equal(projectDungeonCoopClientView(current,2).encounter?.id,"xatu-revelation");
  assert.equal(stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision}).accepted,false);
  for(let step=0;step<3;step++){
    for(const hero of current.heroes){
      const projected=projectDungeonCoopClientView(current,hero.playerId);
      assert.equal(projected.rescueTarget?.id,canSeeDungeonPosition(run.floor,hero,target)?"xatu":undefined);
      assert.equal(projected.encounter?.step,step);
    }
    const next=stepDungeonCoopExpedition(current,step+1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision});
    assert.ok(next.accepted);
    assert.deepEqual(next.expedition.heroes,current.heroes);
    assert.equal(stepDungeonCoopExpedition(next.expedition,1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision}).accepted,false);
    current=next.expedition;
  }
  const cleared=stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision});
  assert.ok(cleared.accepted);
  assert.deepEqual(cleared.events,[{type:"cleared",value:12}]);
});
