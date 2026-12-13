import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { stepDungeonCoopExpedition, projectDungeonCoopClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon={individualId:"550e8400-e29b-41d4-a716-446655440000",speciesId:25};
const runId="550e8400-e29b-41d4-a716-446655440099";
const key=(p:{x:number;y:number})=>p.x+":"+p.y;
function finalFloor(seed:number):DungeonRun{
  let run=beginSkyDungeon({runId,seed,stageId:"silent-chasm",pokemon});
  for(let floor=1;floor<9;floor++){
    assert.equal(dungeonRescueTarget(run),null);
    assert.equal(projectDungeonClientView(run).encounter,undefined);
    const next=stepSkyDungeon({...run,hero:{...run.hero,...run.floor.stairs}},{type:"stairs",expectedRevision:run.revision});
    assert.ok(next.accepted);run=next.run;
  }
  return run;
}
function restore(run:DungeonRun):DungeonRun{
  return restoreDungeonRun<DungeonRun>({run_id:run.runId,pokemon_individual_id:pokemon.individualId,
    status:run.status,revision:run.revision,run_json:JSON.parse(JSON.stringify(run))},
    {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>id==="silent-chasm"?9:undefined,validIndividualId:v=>typeof v==="string"&&v.length===36});
}
test("Jumpluff reserves a real noncombatant tile on Silent Chasm 9F",()=>{
  for(const seed of [0,1,42,401,1422,2004,998877]){
    const run=finalFloor(seed),target=dungeonRescueTarget(run);
    assert.ok(target);assert.equal(target.speciesId,189);
    assert.equal(run.floor.rows[target.y]?.[target.x],".");
    assert.ok(![...run.enemies,...run.groundItems,...run.traps].some(p=>key(p)===key(target)));
    assert.equal(run.enemies.some(e=>e.boss),false);
    assert.equal(projectDungeonClientView(run).rescueTarget,undefined);
    assert.equal(projectDungeonClientView(run).rescueAssistant,undefined);
    assert.equal(projectDungeonClientView(run).rescueCaptive,undefined);
  }
});
test("Zapdos appears only on rescue interaction, freezes combat, departs, and permits genuine Jumpluff clear",()=>{
  const original=finalFloor(401);
  assert.equal(stepSkyDungeon(original,{type:"scene-next",expectedStep:0,expectedRevision:original.revision}).accepted,false);
  const run={...original,hero:{...original.hero,...original.floor.stairs}};
  const start=stepSkyDungeon(run,{type:"stairs",expectedRevision:run.revision});
  assert.ok(start.accepted);assert.equal(start.run.status,"active");
  assert.equal(start.run.turn,run.turn);assert.deepEqual(start.events,[]);
  let state=restore(start.run);
  const projected=projectDungeonClientView(state);
  assert.equal(projected.rescueTarget?.speciesId,189);
  assert.equal(projected.rescueAssistant?.speciesId,145);
  assert.equal(projected.rescueCaptive?.speciesId,275);
  assert.ok(projected.rescueCaptive && projected.rescueAssistant && projected.rescueTarget);
  assert.equal(new Set([projected.rescueTarget,projected.rescueAssistant,projected.rescueCaptive].map(key)).size,3);
  assert.ok(![...state.enemies,...state.groundItems,...state.traps].some(p=>key(p)===key(projected.rescueCaptive!)));
  assert.deepEqual(projected.encounter,{id:"zapdos-abduction",step:0,totalSteps:3});
  assert.equal(state.enemies.some(e=>e.speciesId===145),false);
  const distant={...state,hero:{...state.hero,...state.floor.spawn}};
  assert.equal(projectDungeonClientView(distant).rescueAssistant,undefined);
  assert.equal(projectDungeonClientView(distant).rescueCaptive,undefined);
  assert.equal(projectDungeonClientView(distant).encounter?.id,"zapdos-abduction");
  assert.equal(stepSkyDungeon(state,{type:"stairs",expectedRevision:state.revision}).accepted,false);
  assert.equal(stepSkyDungeon(state,{type:"scene-next",expectedStep:2,expectedRevision:state.revision}).accepted,false);
  assert.equal(stepSkyDungeon(state,{type:"wait",expectedRevision:state.revision}).accepted,false);
  assert.equal(stepSkyDungeon(state,{type:"attack",dx:1,dy:0,expectedRevision:state.revision}).accepted,false);
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(state,{type:"scene-next",expectedStep:step,expectedRevision:state.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.revision,state.revision+1);
    assert.equal(next.run.turn,state.turn);assert.equal(next.run.belly,state.belly);
    assert.deepEqual(next.run.enemies,state.enemies);assert.deepEqual(next.run.hero,state.hero);
    assert.deepEqual(next.events,[]);
    assert.equal(stepSkyDungeon(next.run,{type:"scene-next",expectedStep:step,expectedRevision:state.revision}).accepted,false);
    state=restore(next.run);
    assert.equal(projectDungeonClientView(state).rescueCaptive?.speciesId,step===2?undefined:275);
  }
  assert.equal(projectDungeonClientView(state).encounter,undefined);
  assert.equal(projectDungeonClientView(state).rescueAssistant,undefined);
  assert.ok(state.encounter?.id==="zapdos-abduction");
  // The departed actor's old position is not a permanent obstacle or a corrupt save.
  const formerTile={...state,hero:{...state.hero,...state.encounter.actor}};
  assert.deepEqual(restore(formerTile).hero,formerTile.hero);
  assert.ok(state.encounter.captive);
  const captiveTile={...state,hero:{...state.hero,...state.encounter.captive}};
  assert.deepEqual(restore(captiveTile).hero,captiveTile.hero);
  const clear=stepSkyDungeon(state,{type:"stairs",expectedRevision:state.revision});
  assert.ok(clear.accepted);assert.equal(clear.run.status,"cleared");
  assert.deepEqual(clear.events,[{type:"rescued",value:189},{type:"cleared",value:9}]);
});
test("snapshot restoration rejects forged stage, occupied actor and invalid acknowledgement",()=>{
  const run=finalFloor(401),atExit={...run,hero:{...run.hero,...run.floor.stairs}};
  const start=stepSkyDungeon(atExit,{type:"stairs",expectedRevision:atExit.revision});
  assert.ok(start.accepted);assert.ok(start.run.encounter?.id==="zapdos-abduction");
  const scene=start.run.encounter;
  assert.ok(scene.captive);
  const {captive: _legacyCaptive,...legacyScene}=scene;
  const legacy=restore({...start.run,encounter:legacyScene});
  assert.equal(projectDungeonClientView(legacy).rescueCaptive,undefined);
  assert.equal(projectDungeonClientView(legacy).encounter?.step,0);
  const resumed=stepSkyDungeon(legacy,{type:"scene-next",expectedStep:0,expectedRevision:legacy.revision});
  assert.ok(resumed.accepted);
  assert.equal(restore(resumed.run).encounter?.step,1);
  for(const encounter of [
    {...scene,step:4},{...scene,id:"magnemite-assist" as const},
    {...scene,actor:atExit.floor.stairs},{...scene,actor:dungeonRescueTarget(atExit)!},
    {...scene,captive:scene.actor},{...scene,captive:atExit.floor.stairs},
    {...scene,captive:dungeonRescueTarget(atExit)!},{...scene,captive:{x:-1,y:1}},
  ])assert.throws(()=>restore({...start.run,encounter}),/invalid-dungeon-run-snapshot/);
});
test("cooperative rescue shares Zapdos dialogue without exposing hidden coordinates",()=>{
  const run=finalFloor(401),exit=run.floor.stairs,target=dungeonRescueTarget(run)!;
  const tiles=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]]
    .map(([dx,dy])=>({x:exit.x+dx!,y:exit.y+dy!}))
    .filter(p=>run.floor.rows[p.y]?.[p.x]==="."&&key(p)!==key(target));
  assert.ok(tiles.length>=2);
  const heroes=[{...run.hero,...exit,playerId:1},
    {...run.hero,...tiles[0]!,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...tiles[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:runId,stageId:"silent-chasm" as const,dungeon:{...run,hero:heroes[0]!},heroes};
  const start=stepDungeonCoopExpedition(expedition,1,{type:"stairs",expectedRevision:run.revision});
  assert.ok(start.accepted);
  assert.ok(start.expedition.dungeon.encounter?.id==="zapdos-abduction");
  const actor=start.expedition.dungeon.encounter.actor;
  assert.ok(!heroes.some(h=>key(h)===key(actor)));
  const captive=start.expedition.dungeon.encounter.captive;
  assert.ok(captive);
  assert.ok(!heroes.some(h=>key(h)===key(captive)));
  assert.notEqual(key(captive),key(actor));
  assert.equal(projectDungeonCoopClientView(start.expedition,1).rescueCaptive?.speciesId,275);
  assert.equal(projectDungeonCoopClientView(start.expedition,2).encounter?.step,0);
  assert.equal(stepDungeonCoopExpedition(start.expedition,3,{type:"wait",expectedRevision:start.expedition.dungeon.revision}).accepted,false);
  let current=start.expedition;
  for(let step=0;step<3;step++){
    const next=stepDungeonCoopExpedition(current,step+1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision});
    assert.ok(next.accepted);assert.deepEqual(next.expedition.heroes,current.heroes);
    current=next.expedition;
  }
  assert.equal(projectDungeonCoopClientView(current,1).rescueAssistant,undefined);
  assert.equal(projectDungeonCoopClientView(current,1).rescueCaptive,undefined);
  const clear=stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision});
  assert.ok(clear.accepted);assert.equal(clear.expedition.dungeon.status,"cleared");
});
