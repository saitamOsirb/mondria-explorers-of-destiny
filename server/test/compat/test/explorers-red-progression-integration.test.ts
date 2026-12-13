import test from "node:test";
import assert from "node:assert/strict";
import {beginSkyDungeon,stepSkyDungeon} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/engine.js";
import {projectDungeonClientView} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/client-projection.js";
import {redActorFields,redProgressAt,redExpBounds,type RedCatalog,type RedSpecies} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
import {shareStoryExperience} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/rescue-team-progress.js";
import type {DungeonRun} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/types.js";
// Synthetic profiles exercise the real reducer without needing to distribute ROM data.
function profile(id:number,step:number):RedSpecies{
 return {pmdId:id,dexId:id,baseHp:20,attack:5,defense:2,specialAttack:4,specialDefense:2,expYield:23,bodySize:1,friendArea:1,friendAreaException:false,recruitRate:125,
  growth:Array.from({length:100},(_,i)=>({level:i+1,experience:i*step,hp:i===0?0:2,attack:i===0?0:1,defense:i===0?0:1,specialAttack:i===0?0:1,specialDefense:i===0?0:1}))};
}
const heroProfile=profile(1,100),partnerProfile=profile(4,10);
const red:RedCatalog={digest:"synthetic",byDex:id=>id===1?heroProfile:id===4?partnerProfile:profile(id,100),byPmd:id=>profile(id,100)};
function fixture(level=5):DungeonRun{
 const run=beginSkyDungeon({runId:"red-pilot-test",seed:123,stageId:"tiny-woods",pokemon:{individualId:"hero",speciesId:1}},red);
 const floor={dungeonId:"tiny-woods",number:1,width:5,height:5,rows:["#####","#...#","#...#","#..>#","#####"],rooms:[{id:0,x:1,y:1,width:3,height:3}],spawn:{x:1,y:2},stairs:{x:3,y:3}};
 return {...run,floor,totalFloors:4,hero:{...run.hero,...floor.spawn,...redActorFields(heroProfile,redProgressAt(heroProfile,level))},
  companionProgress:{speciesId:4,dungeonLevel:5,dungeonExperience:40,...redExpBounds(partnerProfile,5)},
  enemies:[{id:"enemy",x:2,y:2,speciesId:16,redPmdId:16,redLevel:3,hp:20,maxHp:20,attack:1,defense:0}],groundItems:[],traps:[]};
}
const options={redCatalog:red,rescueTeamRules:true};
test("movement and stale turns do not award EXP; move hit survives until a basic finishing blow",()=>{
 const before=fixture();
 const stale=stepSkyDungeon(before,{type:"attack",dx:1,dy:0,expectedRevision:999},options);
 assert.equal(stale.accepted,false);assert.equal(stale.run,before);
 const first=stepSkyDungeon(before,{type:"move",slot:0,dx:1,dy:0,expectedRevision:0},options);
 assert.equal(first.accepted,true);assert.equal(first.run.hero.dungeonExperience,400);
 assert.equal(first.run.enemies[0]?.redMoveHit,true);
 const second=stepSkyDungeon(first.run,{type:"attack",dx:1,dy:0,expectedRevision:1},options);
 assert.equal(second.accepted,true);assert.equal(second.run.enemies.length,0);
 assert.equal(second.run.hero.dungeonExperience,427);
 assert.equal(second.run.hero.dungeonLevel,5);
 assert.equal(second.run.companionProgress?.dungeonExperience,67);
 assert.equal(second.run.companionProgress?.dungeonLevel,7);
 assert.equal(shareStoryExperience(first.run,second),second);
 const view=projectDungeonClientView(second.run);
 assert.equal(view.hero.expNextLevel,500);
 assert.equal(view.teamProgress?.[0]?.expNextLevel,70);
 assert.equal(before.hero.dungeonExperience,400);
});
test("max-level leader still shares awarded EXP with partner; legacy games remain unchanged",()=>{
 const before=fixture(100);
 const result=stepSkyDungeon(before,{type:"attack",dx:1,dy:0,expectedRevision:0},options);
 assert.equal(result.accepted,true);
 assert.equal(result.run.hero.dungeonExperience,before.hero.dungeonExperience);
 assert.equal(result.run.companionProgress?.dungeonExperience,53);
 assert.equal(result.run.companionProgress?.dungeonLevel,6);
 const legacy=beginSkyDungeon({runId:"legacy",seed:123,stageId:"tiny-woods",pokemon:{individualId:"hero",speciesId:1}});
 assert.equal(legacy.hero.dungeonLevel,0);assert.equal(legacy.redProgression,undefined);
});

test("partner attacks once, shares EXP and grows independent HP",()=>{
 const original=fixture();
 const run={...original,storyCompanionPosition:{x:2,y:1},storyCompanionVitals:{hp:20,maxHp:28},enemies:[{...original.enemies[0]!,hp:10,maxHp:20}]};
 const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},options);
 assert.equal(result.accepted,true);if(!result.accepted)return;
 assert.equal(result.events.filter(e=>e.type==="companion-hit").length,1);
 assert.equal(result.run.enemies.length,0);
 assert.equal(result.run.hero.dungeonExperience,413);
 assert.equal(result.run.companionProgress?.dungeonExperience,53);
 assert.equal(result.run.companionProgress?.dungeonLevel,6);
 assert.equal(result.run.storyCompanionVitals?.maxHp,30);
 assert.equal(result.run.storyCompanionVitals?.hp,22);
 assert.equal(projectDungeonClientView(result.run).teamProgress?.[0]?.hp,22);
 assert.equal(run.storyCompanionVitals.hp,20);
});
test("enemy attacks partner and mandatory partner faint ends mission without faking hero HP",()=>{
 const original=fixture();
 const run={...original,hero:{...original.hero,x:1,y:1},storyCompanionPosition:{x:2,y:2},storyCompanionVitals:{hp:1,maxHp:28},
  enemies:[{...original.enemies[0]!,x:3,y:2,hp:100,maxHp:100,attack:40}]};
 const result=stepSkyDungeon(run,{type:"wait",expectedRevision:0},options);
 assert.equal(result.accepted,true);if(!result.accepted)return;
 assert.equal(result.run.storyCompanionVitals?.hp,0);
 assert.equal(result.run.hero.hp,run.hero.hp);
 assert.equal(result.run.status,"fainted");
 assert.ok(result.events.some(e=>e.type==="enemy-hit-companion"));
 assert.ok(result.events.some(e=>e.type==="companion-fainted"));
 assert.equal(stepSkyDungeon(result.run,{type:"wait",expectedRevision:1},options).accepted,false);
});
test("swapping consumes partner action and prevents a free attack",()=>{
 const original=fixture(),run={...original,storyCompanionPosition:{x:1,y:1},storyCompanionVitals:{hp:28,maxHp:28}};
 const result=stepSkyDungeon(run,{type:"walk",dx:0,dy:-1,expectedRevision:0},options);
 assert.equal(result.accepted,true);if(!result.accepted)return;
 assert.equal(result.events.some(e=>e.type==="companion-hit"),false);
 assert.deepEqual(result.run.storyCompanionPosition,{x:1,y:2});
});
