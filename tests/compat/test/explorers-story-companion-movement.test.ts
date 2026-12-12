import test from "node:test";
import assert from "node:assert/strict";
import {followStoryLeader,ensureStoryCompanionPosition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/story-companion-movement.js";
import {beginSkyDungeon,stepSkyDungeon} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import {projectDungeonClientView} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import type {DungeonFloor,DungeonRun} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/types.js";
import type {RedCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
const floor:DungeonFloor={dungeonId:"tiny-woods",number:1,width:7,height:5,rows:["#######","#.....#","#.....#","#....>#","#######"],rooms:[{id:0,x:1,y:1,width:5,height:3}],spawn:{x:2,y:2},stairs:{x:5,y:3}};
const red:RedCatalog={digest:"synthetic",byDex(){throw Error("unexpected EXP")},byPmd(){throw Error("unexpected EXP")}};
function fixture():DungeonRun{
 const legacy=beginSkyDungeon({runId:"test",seed:1,stageId:"tiny-woods",pokemon:{individualId:"hero",speciesId:1}});
 return {...legacy,redProgression:red.digest,floor,totalFloors:4,hero:{...legacy.hero,...floor.spawn,dungeonLevel:5},companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:60},enemies:[],groundItems:[],traps:[]};
}
test("pilot companion initializes and persists without changing progression",()=>{
 const before=fixture(),run=ensureStoryCompanionPosition(before);
 assert.deepEqual(run.storyCompanionPosition,{x:2,y:3});
 assert.equal(run.hero,before.hero);assert.equal(run.companionProgress,before.companionProgress);
 assert.equal(ensureStoryCompanionPosition(run),run);
 assert.deepEqual(projectDungeonClientView(run).companionPosition,{x:2,y:3});
 const legacy={...before,redProgression:undefined};assert.equal(ensureStoryCompanionPosition(legacy),legacy);
});
test("follows one step without overlapping the leader or crossing occupied tiles",()=>{
 const from={x:1,y:2},leader={x:5,y:2},blocked={x:2,y:2};
 const next=followStoryLeader(floor,from,leader,[blocked]);
 assert.notDeepEqual(next,blocked);assert.notDeepEqual(next,leader);
 assert.equal(Math.max(Math.abs(next.x-from.x),Math.abs(next.y-from.y)),1);
 const corridor:DungeonFloor={...floor,height:3,rows:["#######","#....>#","#######"],rooms:[],spawn:{x:1,y:1},stairs:{x:5,y:1}};
 assert.deepEqual(followStoryLeader(corridor,{x:1,y:1},{x:5,y:1},[{x:2,y:1}]),{x:1,y:1});
 assert.deepEqual(followStoryLeader(floor,{x:4,y:2},leader,[]),{x:4,y:2});
});
test("walking into the partner swaps positions, and rejected turns never move it",()=>{
 const run=ensureStoryCompanionPosition(fixture()),opts={redCatalog:red,rescueTeamRules:true};
 const stale=stepSkyDungeon(run,{type:"walk",dx:0,dy:1,expectedRevision:99},opts);
 assert.equal(stale.run,run);
 const result=stepSkyDungeon(run,{type:"walk",dx:0,dy:1,expectedRevision:0},opts);
 assert.equal(result.accepted,true);
 assert.deepEqual(result.run.storyCompanionPosition,{x:2,y:2});
 assert.equal(result.run.hero.y,3);assert.equal(run.hero.y,2);
 assert.equal(result.run.revision,1);
 assert.deepEqual(projectDungeonClientView(result.run).companionPosition,{x:2,y:2});
});
test("companion outside leader vision is concealed, not fabricated by client",()=>{
 const run=fixture(),corridor={...floor,height:3,rows:["#######","#....>#","#######"],rooms:[],spawn:{x:1,y:1},stairs:{x:5,y:1}};
 const hidden={...run,floor:corridor,hero:{...run.hero,x:1,y:1},storyCompanionPosition:{x:5,y:1}};
 assert.equal(projectDungeonClientView(hidden).companionPosition,null);
});
