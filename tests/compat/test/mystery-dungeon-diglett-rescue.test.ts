import assert from "node:assert/strict";
import test from "node:test";
import { beginSkyDungeon, stepSkyDungeon } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import { dungeonRescueTarget } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-objectives.js";
import { projectDungeonClientView } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import { canWalk } from
  "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";

import { restoreDungeonRun } from "../src/shared/dungeon-run-restore.js";
import { decodeDungeonActiveCommand } from "../src/mondria-chronicles/modes/mystery-dungeon/active-command-protocol.js";
import { decodeExplorersExpeditionCommand } from "../src/mondria-explorers-of-destiny/contexts/expeditions/expedition-wire.js";
import { stepDungeonCoopExpedition, projectDungeonCoopClientView } from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/coop-expedition-engine.js";
import type { DungeonRun } from "../src/shared/mystery-dungeon-contract.js";

const pokemon = { individualId: "550e8400-e29b-41d4-a716-446655440000", speciesId: 25 };

function finalFloor(seed: number) {
  let run = beginSkyDungeon({ runId: "diglett-" + seed, seed, stageId: "mt-steel", pokemon });
  assert.equal(run.totalFloors, 9);
  for (let floor = 1; floor < 9; floor++) {
    assert.equal(run.floorNumber, floor);
    assert.equal(dungeonRescueTarget(run), null);
    assert.ok(!run.enemies.some(enemy => enemy.boss));
    const next = stepSkyDungeon({ ...run, hero: { ...run.hero, ...run.floor.stairs } },
      { type: "stairs", expectedRevision: run.revision });
    assert.ok(next.accepted);
    run = next.run;
  }
  return run;
}

test("Diglett and Skarmory occupy distinct safe tiles on Mt. Steel 9F", () => {
  for (const seed of [0, 1, 42, 401, 1422, 2004, 998877]) {
    const run = finalFloor(seed);
    const npc = dungeonRescueTarget(run);
    assert.ok(npc);
    assert.equal(npc.id, "diglett");
    assert.equal(npc.speciesId, 50);
    assert.equal(run.floor.rows[npc.y]?.[npc.x], ".");
    assert.equal(Math.abs(npc.x - run.floor.stairs.x) + Math.abs(npc.y - run.floor.stairs.y), 1);
    assert.deepEqual(run.enemies.filter(enemy => enemy.boss).map(enemy => enemy.speciesId), [227]);
    assert.ok(!run.enemies.some(enemy => enemy.x === npc.x && enemy.y === npc.y));
    assert.ok(![...run.groundItems, ...run.traps].some(item => item.x === npc.x && item.y === npc.y));
  }
});

test("Skarmory must be defeated through combat before Diglett can be rescued", () => {
  const run = finalFloor(401);
  const exit = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  const denied = stepSkyDungeon(exit, { type: "stairs", expectedRevision: exit.revision });
  assert.equal(denied.accepted, false);
  assert.equal(denied.run, exit);
  const boss = run.enemies.find(enemy => enemy.boss)!;
  const npc = dungeonRescueTarget(run)!;
  const neighbor = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => ({
    x: boss.x + dx!, y: boss.y + dy!, dx: -dx!, dy: -dy!,
  })).find(point => (point.x !== npc.x || point.y !== npc.y) &&
    canWalk(run.floor, point, point.dx, point.dy));
  assert.ok(neighbor);
  // Isolate the encounter and give the test hero sufficient attack to exercise
  // the actual combat reducer deterministically; no fabricated client clear.
  const encounter = { ...run, enemies: [boss],
    hero: { ...run.hero, x: neighbor.x, y: neighbor.y, attack: boss.hp + boss.defense } };
  const blocked = stepSkyDungeon(encounter, { type: "attack", dx:neighbor.dx,dy:neighbor.dy,expectedRevision:encounter.revision });
  assert.equal(blocked.accepted,false);
  let ready: typeof run = encounter;
  for(let step=0;step<3;step++){
    const result=stepSkyDungeon(ready,{type:"scene-next",expectedStep:step,expectedRevision:ready.revision});
    assert.ok(result.accepted);
    assert.equal(result.run.turn,ready.turn);
    ready=result.run;
  }
  const defeated = stepSkyDungeon(ready, { type: "attack",
    dx: neighbor.dx, dy: neighbor.dy, expectedRevision: ready.revision });
  assert.ok(defeated.accepted);
  assert.ok(defeated.events.some(event => event.type === "enemy-fainted" && event.entityId === boss.id));
  assert.equal(defeated.run.status, "active");
  assert.ok(!defeated.run.enemies.some(enemy => enemy.boss));
  const atExit = { ...defeated.run, hero: { ...defeated.run.hero, ...run.floor.stairs } };
  const assist = stepSkyDungeon(atExit, { type: "stairs", expectedRevision: atExit.revision });
  assert.ok(assist.accepted);
  assert.equal(assist.run.status, "active");
  assert.equal(assist.run.turn,atExit.turn);
  assert.deepEqual(assist.events,[]);
  const assistant=projectDungeonClientView(assist.run).rescueAssistant;
  assert.ok(assistant);
  assert.equal(assistant.speciesId,81);
  assert.notDeepEqual({x:assistant.x,y:assistant.y},{x:npc.x,y:npc.y});
  assert.deepEqual(projectDungeonClientView(assist.run).encounter,{id:"magnemite-assist",step:0,totalSteps:3});
  assert.equal(stepSkyDungeon(assist.run,{type:"stairs",expectedRevision:assist.run.revision}).accepted,false);
  let evacuation=assist.run;
  for(let step=0;step<3;step++){
    const next=stepSkyDungeon(evacuation,{type:"scene-next",expectedStep:step,expectedRevision:evacuation.revision});
    assert.ok(next.accepted);
    assert.equal(next.run.turn,evacuation.turn);
    assert.equal(next.run.belly,evacuation.belly);
    assert.deepEqual(next.run.enemies,evacuation.enemies);
    evacuation=next.run;
  }
  assert.equal(projectDungeonClientView(evacuation).encounter,undefined);
  assert.deepEqual(projectDungeonClientView(evacuation).rescueAssistant,assistant);
  const rescue = stepSkyDungeon(evacuation, { type: "stairs", expectedRevision: evacuation.revision });
  assert.ok(rescue.accepted);
  assert.equal(rescue.run.status, "cleared");
  assert.equal(rescue.run.revision, evacuation.revision + 1);
  assert.deepEqual(rescue.events, [{ type: "rescued", value: 50 }, { type: "cleared", value: 9 }]);
  assert.equal(stepSkyDungeon(rescue.run, { type: "stairs", expectedRevision: rescue.run.revision }).accepted, false);
});

test("Diglett remains fog-filtered and cannot be walked through or rescued from a malformed chamber", () => {
  const run = finalFloor(401);
  assert.equal(projectDungeonClientView(run).rescueTarget, undefined);
  const exit = { ...run, hero: { ...run.hero, ...run.floor.stairs } };
  const npc = dungeonRescueTarget(exit)!;
  assert.deepEqual(projectDungeonClientView(exit).rescueTarget, npc);
  assert.equal(stepSkyDungeon(exit, { type: "walk", dx: npc.x-exit.hero.x, dy: npc.y-exit.hero.y,
    expectedRevision: exit.revision }).accepted, false);
  const stairs = run.floor.stairs;
  const rows = run.floor.rows.map((row,y) => [...row].map((cell,x) =>
    Math.abs(x-stairs.x)+Math.abs(y-stairs.y)===1 ? "#" : cell).join(""));
  const malformed = { ...exit, enemies: [], floor: { ...run.floor, rows } };
  assert.equal(dungeonRescueTarget(malformed), null);
  assert.equal(stepSkyDungeon(malformed,{type:"stairs",expectedRevision:malformed.revision}).accepted,false);
});

test("Skarmory dialogue is visible only after encounter and persists ordered revision without consuming combat turns",()=>{
  const initial=finalFloor(401);
  assert.equal(projectDungeonClientView(initial).encounter,undefined);
  assert.equal(stepSkyDungeon(initial,{type:"scene-next",expectedStep:0,expectedRevision:initial.revision}).accepted,false);
  const run={...initial,runId:"550e8400-e29b-41d4-a716-446655440099",
    hero:{...initial.hero,...initial.floor.stairs}};
  assert.deepEqual(projectDungeonClientView(run).encounter,{id:"skarmory-intro",step:0,totalSteps:3});
  assert.equal(stepSkyDungeon(run,{type:"scene-next",expectedStep:2,expectedRevision:run.revision}).accepted,false);
  assert.equal(stepSkyDungeon(run,{type:"wait",expectedRevision:run.revision}).accepted,false);
  let state:DungeonRun=run;
  for(let step=0;step<3;step++){
    const result=stepSkyDungeon(state,{type:"scene-next",expectedStep:step,expectedRevision:state.revision});
    assert.ok(result.accepted);
    assert.equal(result.run.revision,state.revision+1);
    assert.equal(result.run.turn,state.turn);
    assert.equal(result.run.belly,state.belly);
    assert.deepEqual(result.run.hero,state.hero);
    assert.deepEqual(result.run.enemies,state.enemies);
    assert.deepEqual(result.events,[]);
    assert.equal(stepSkyDungeon(result.run,{type:"scene-next",expectedStep:step,expectedRevision:state.revision}).accepted,false);
    state=restoreDungeonRun<DungeonRun>({run_id:run.runId,pokemon_individual_id:pokemon.individualId,revision:result.run.revision,
      status:result.run.status,run_json:JSON.parse(JSON.stringify(result.run))},
      {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
        stageFloors:id=>id==="mt-steel"?9:undefined,validIndividualId:v=>typeof v==="string"&&v.length===36});
    assert.equal(projectDungeonClientView(state).encounter?.step,step===2?undefined:step+1);
  }
  assert.equal(stepSkyDungeon(state,{type:"scene-next",expectedStep:0,expectedRevision:state.revision}).accepted,false);
  assert.equal(stepSkyDungeon(state,{type:"wait",expectedRevision:state.revision}).accepted,true);
});

test("both socket decoders accept only bounded encounter acknowledgments",()=>{
  const local=(action:object)=>decodeDungeonActiveCommand(JSON.stringify({version:1,kind:"turn",requestId:"scene",action}));
  const remote=(turn:object)=>decodeExplorersExpeditionCommand(JSON.stringify({version:1,kind:"expedition",requestId:"scene",action:"turn",turn}));
  const valid={type:"scene-next",expectedStep:1,expectedRevision:8};
  assert.ok(local(valid));assert.ok(remote(valid));
  for(const invalid of [{...valid,expectedStep:3},{...valid,expectedStep:-1},{...valid,expectedStep:1.5},{...valid,playerId:1},{...valid,id:"skarmory-intro"}]){
    assert.equal(local(invalid),null);assert.equal(remote(invalid),null);
  }
});

test("cooperative encounter is shared and cannot be bypassed by a distant teammate",()=>{
  const run=finalFloor(401);
  const thirdPosition=[[1,0],[-1,0],[0,1],[0,-1]].find(([dx,dy])=>canWalk(run.floor,run.hero,dx!,dy!))!;
  const heroes=[{...run.hero,playerId:1},
    {...run.hero,...run.floor.stairs,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,x:run.hero.x+thirdPosition[0]!,y:run.hero.y+thirdPosition[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"}];
  const expedition={instanceId:run.runId,stageId:"mt-steel" as const,dungeon:run,heroes};
  assert.equal(projectDungeonCoopClientView(expedition,1).encounter?.step,0);
  assert.equal(stepDungeonCoopExpedition(expedition,1,{type:"wait",expectedRevision:run.revision}).accepted,false);
  const result=stepDungeonCoopExpedition(expedition,2,{type:"scene-next",expectedStep:0,expectedRevision:run.revision});
  assert.ok(result.accepted);
  assert.equal(result.expedition.dungeon.turn,run.turn);
  assert.equal(projectDungeonCoopClientView(result.expedition,1).encounter?.step,1);
  assert.equal(stepDungeonCoopExpedition(result.expedition,1,{type:"scene-next",expectedStep:0,expectedRevision:run.revision}).accepted,false);
});

test("snapshot restoration rejects malformed encounter or missing guardian while dialogue is pending",()=>{
  const original=finalFloor(401);
  const run={...original,runId:"550e8400-e29b-41d4-a716-446655440099"};
  const restore=(snapshot:unknown)=>restoreDungeonRun<DungeonRun>(
    {run_id:run.runId,pokemon_individual_id:pokemon.individualId,revision:run.revision,status:run.status,run_json:snapshot},
    {floorWidth:run.floor.width,floorHeight:run.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>id==="mt-steel"?9:undefined,validIndividualId:v=>typeof v==="string"&&v.length===36});
  assert.ok(restore(run));
  for(const invalid of [
    {...run,encounter:{id:"skarmory-intro",step:4}},
    {...run,encounter:{id:"forged",step:1}},
    {...run,encounter:{id:"skarmory-intro",step:1,playerId:1}},
    {...run,encounter:{id:"skarmory-intro",step:1},enemies:[]},
  ]) assert.throws(()=>restore(invalid),/invalid-dungeon-run-snapshot/);
});

test("Magnemite assistance persists safely and cannot start before boss defeat",()=>{
  const original=finalFloor(401);
  const atExit={...original,runId:"550e8400-e29b-41d4-a716-446655440099",hero:{...original.hero,...original.floor.stairs}};
  assert.equal(projectDungeonClientView(atExit).rescueAssistant,undefined);
  assert.equal(stepSkyDungeon(atExit,{type:"stairs",expectedRevision:atExit.revision}).accepted,false);
  const ready:DungeonRun={...atExit,enemies:atExit.enemies.filter(enemy=>!enemy.boss),encounter:{id:"skarmory-intro",step:3}};
  const assist=stepSkyDungeon(ready,{type:"stairs",expectedRevision:ready.revision});
  assert.ok(assist.accepted);
  assert.ok(assist.run.encounter?.id==="magnemite-assist");
  const actor=assist.run.encounter.actor;
  const restore=(snapshot:DungeonRun)=>restoreDungeonRun<DungeonRun>(
    {run_id:snapshot.runId,pokemon_individual_id:pokemon.individualId,revision:snapshot.revision,status:snapshot.status,run_json:JSON.parse(JSON.stringify(snapshot))},
    {floorWidth:snapshot.floor.width,floorHeight:snapshot.floor.height,skyDungeonId:"mondria-deepwood",
      stageFloors:id=>id==="mt-steel"?9:undefined,validIndividualId:v=>typeof v==="string"&&v.length===36});
  const persisted=restore(assist.run);
  assert.deepEqual(projectDungeonClientView(persisted),projectDungeonClientView(assist.run));
  assert.equal(stepSkyDungeon(persisted,{type:"scene-next",expectedStep:2,expectedRevision:persisted.revision}).accepted,false);
  assert.throws(()=>restore({...persisted,encounter:{id:"magnemite-assist",step:0,actor:persisted.floor.stairs}}),/invalid-dungeon-run-snapshot/);
  assert.throws(()=>restore({...persisted,enemies:atExit.enemies}),/invalid-dungeon-run-snapshot/);
  const acknowledged=stepSkyDungeon(persisted,{type:"scene-next",expectedStep:0,expectedRevision:persisted.revision});
  assert.ok(acknowledged.accepted);
  assert.deepEqual(restore(acknowledged.run).encounter,{id:"magnemite-assist",step:1,actor});
  const distant={...persisted,hero:{...persisted.hero,...persisted.floor.spawn}};
  assert.equal(projectDungeonClientView(distant).rescueAssistant,undefined);
  assert.equal(projectDungeonClientView(distant).encounter?.id,"magnemite-assist");
});

test("cooperative evacuation shares one physical assistant and one revision for the whole team",()=>{
  const run=finalFloor(401);
  const npc=dungeonRescueTarget(run)!;
  const exit=run.floor.stairs;
  const tiles=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[1,0],[0,1]]
    .map(([dx,dy])=>({x:exit.x+dx!,y:exit.y+dy!}))
    .filter(p=>run.floor.rows[p.y]?.[p.x]==="."&&(p.x!==npc.x||p.y!==npc.y));
  assert.ok(tiles.length>=2);
  const heroes=[
    {...run.hero,...exit,playerId:1},
    {...run.hero,...tiles[0]!,playerId:2,individualId:"550e8400-e29b-41d4-a716-446655440002"},
    {...run.hero,...tiles[1]!,playerId:3,individualId:"550e8400-e29b-41d4-a716-446655440003"},
  ];
  const dungeon:DungeonRun={...run,hero:heroes[0]!,enemies:[],encounter:{id:"skarmory-intro",step:3}};
  let expedition={instanceId:run.runId,stageId:"mt-steel" as const,dungeon,heroes:heroes as readonly typeof heroes[number][]};
  const assist=stepDungeonCoopExpedition(expedition,1,{type:"stairs",expectedRevision:run.revision});
  assert.ok(assist.accepted);
  assert.ok(assist.expedition.dungeon.encounter?.id==="magnemite-assist");
  const actor=assist.expedition.dungeon.encounter.actor;
  assert.ok(!heroes.some(h=>h.x===actor.x&&h.y===actor.y));
  const state=projectDungeonCoopClientView(assist.expedition,1);
  assert.equal(state.rescueAssistant?.speciesId,81);
  assert.equal(projectDungeonCoopClientView(assist.expedition,2).encounter?.step,0);
  assert.equal(stepDungeonCoopExpedition(assist.expedition,3,{type:"wait",expectedRevision:state.revision}).accepted,false);
  let current=assist.expedition;
  for(let step=0;step<3;step++){
    const next=stepDungeonCoopExpedition(current,step+1,{type:"scene-next",expectedStep:step,expectedRevision:current.dungeon.revision});
    assert.ok(next.accepted);
    assert.equal(next.expedition.dungeon.turn,current.dungeon.turn);
    assert.deepEqual(next.expedition.heroes,current.heroes);
    current=next.expedition;
  }
  const cleared=stepDungeonCoopExpedition(current,1,{type:"stairs",expectedRevision:current.dungeon.revision});
  assert.ok(cleared.accepted);
  assert.equal(cleared.expedition.dungeon.status,"cleared");
  assert.deepEqual(cleared.events,[{type:"rescued",value:50},{type:"cleared",value:9}]);
});
