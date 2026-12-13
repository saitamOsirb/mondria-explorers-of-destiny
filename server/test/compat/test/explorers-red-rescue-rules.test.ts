import test from "node:test";
import assert from "node:assert/strict";
import {redEnemyExperience,redUnlockedTactics,redRecruitThreshold,redRecruitRoll,advanceRedProgress,type RedGrowthRow} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-rules.js";
import {redOriginalSpawns} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-encounter-reference.js";
test("EXP uses original integer truncation and attack history multipliers",()=>{
 assert.equal(redEnemyExperience(23,3,"basic"),13);
 assert.equal(redEnemyExperience(23,3,"move"),27);
 assert.equal(redEnemyExperience(23,3,"linked"),40);
 assert.equal(redEnemyExperience(0,1,"basic"),1);
 assert.throws(()=>redEnemyExperience(23,0,"move"));
});
test("tactics and recruitment bonuses match original thresholds",()=>{
 assert.deepEqual(redUnlockedTactics(1),["together","go-after-foes","avoid-first-hit"]);
 assert.ok(!redUnlockedTactics(14).includes("wait-there"));
 assert.ok(redUnlockedTactics(15).includes("wait-there"));
 assert.equal(redRecruitThreshold(100,29,false),100);
 assert.equal(redRecruitThreshold(100,30,false),150);
 assert.equal(redRecruitThreshold(100,90,true),440);
 assert.equal(redRecruitThreshold(-999,100,true),0);
 assert.equal(redRecruitRoll(100,1,false,99),true);
 assert.equal(redRecruitRoll(100,1,false,100),false);
 assert.throws(()=>redRecruitRoll(100,1,false,1000));
});
test("species growth applies all crossed thresholds, and retains original input",()=>{
 const growth:RedGrowthRow[]=Array.from({length:100},(_,i)=>({level:i+1,experience:i*100,hp:3,attack:1,specialAttack:2,defense:1,specialDefense:2}));
 const initial={level:1,experience:0,hp:10,maxHp:20,attack:3,specialAttack:4,defense:2,specialDefense:2};
 const next=advanceRedProgress(initial,growth,250);
 assert.deepEqual(next,{level:3,experience:250,hp:16,maxHp:26,attack:5,specialAttack:8,defense:4,specialDefense:6});
 assert.equal(initial.level,1);assert.equal(advanceRedProgress(next,growth,0),next);
 const max=advanceRedProgress(next,growth,20_000_000);
 assert.equal(max.level,100);assert.equal(max.experience,9_999_999);
 assert.equal(advanceRedProgress(max,growth,100),max);
});
test("first dungeon reference tables preserve weights and national dex mapping",()=>{
 for(const [stage,count] of [["tiny-woods",3],["thunderwave-cave",5]] as const){
  for(let floor=1;floor<=count;floor++){
   assert.equal(redOriginalSpawns(stage,floor).reduce((n,s)=>n+s.weight,0),10000);
  }
  assert.deepEqual(redOriginalSpawns(stage,count+1),[]);
 }
 assert.ok(redOriginalSpawns("tiny-woods",1).some(s=>s.dexId===265&&s.pmdId===290));
 assert.ok(!redOriginalSpawns("tiny-woods",1).some(s=>s.dexId===10));
 assert.deepEqual(redOriginalSpawns("thunderwave-cave",5).map(s=>s.dexId),[100,239,311,312]);
});
