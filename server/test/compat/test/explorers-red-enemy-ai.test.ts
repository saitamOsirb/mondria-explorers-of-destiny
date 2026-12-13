import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {redEnemyInitialSlots} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-enemy-ai.js";
import {parseRedMoveCatalog,type RedMoveCatalog,type RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
const row=(id:number,symbol:string,basePP:number,effectKey="MoveDescriptionDamage"):RedMoveDefinition=>({id,symbol,basePP,effectKey,rangeID:"MOVE_RANGE_FRONT_FOE",nameKey:symbol,type:"TYPE_NORMAL",basePower:7,accuracy1:125,accuracy2:125,aiWeight:20,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0});
const records=[row(154,"MOVE_TACKLE",22),row(260,"MOVE_SCRATCH",22),row(250,"MOVE_POUND",22),row(182,"MOVE_VINE_WHIP",15),row(122,"MOVE_TAIL_WHIP",22,"MoveDescriptionLowerDefense"),row(11,"MOVE_MEMENTO",22,"MoveDescriptionMemento")];
const catalog:RedMoveCatalog={digest:"fixture",move(id){const m=records.find(x=>x.id===id);if(!m)throw Error("unknown");return m;},learnset(pmdId){return {pmdId,speciesKey:"fixture",tmHm:[],levelUp:records.map((m,i)=>({level:i+1,moveId:m.id}))};}};
test("spawn fills four slots, then replaces random source slots before filtering unsupported moves",()=>{
 const seen:number[]=[];
 const slots=redEnemyInitialSlots(catalog,1,6,false,index=>{seen.push(index);return index===4?0:2;});
 assert.deepEqual(seen,[4,5]);assert.deepEqual(slots.map(s=>[s.moveId,s.pp]),[[122,22],[260,22],[182,15]]);
});
test("lower level spawn never includes future moves or requests replacement RNG early",()=>{
 const slots=redEnemyInitialSlots(catalog,1,2,false,()=>{throw Error("unexpected roll");});
 assert.deepEqual(slots.map(s=>s.moveId),[154,260]);
 assert.throws(()=>redEnemyInitialSlots(catalog,1,6,false,()=>4));
 assert.throws(()=>redEnemyInitialSlots(catalog,1,0,false,()=>0));
});
const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("real catalog creates original level-dependent Pikachu slots and full PP",{skip:!source},()=>{
 const original=parseRedMoveCatalog(readFileSync(source!));
 const first=redEnemyInitialSlots(original,25,1,true,()=>0);
 assert.deepEqual(first.map(s=>original.move(s.moveId).symbol),["MOVE_THUNDERSHOCK","MOVE_GROWL"]);
 const later=redEnemyInitialSlots(original,25,8,true,()=>0);
 assert.deepEqual(later.map(s=>original.move(s.moveId).symbol),["MOVE_THUNDERSHOCK","MOVE_GROWL","MOVE_TAIL_WHIP","MOVE_THUNDER_WAVE"]);
 for(const s of later)assert.equal(s.pp,original.move(s.moveId).basePP);
});
