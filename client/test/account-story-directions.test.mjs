import test from "node:test";
import assert from "node:assert/strict";
import {storyAtlasRow,groundDirection} from "../game/src/lobby/account-story-directions.mjs";
test("eight canonical ground directions map independently of atlas format",()=>{
 const vectors=[[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]];
 for(let i=0;i<8;i++){
  assert.equal(groundDirection(...vectors[i]),i);
  assert.equal(storyAtlasRow(i,"gba"),i);
  assert.equal(storyAtlasRow(i,"pmd"),(8-i)%8);
  assert.equal(storyAtlasRow(i,"pmd",1),0);
 }
 assert.equal(groundDirection(0,0,6),6);
 assert.throws(()=>storyAtlasRow(8,"pmd"));
 assert.throws(()=>storyAtlasRow(2,"unknown"));
});
