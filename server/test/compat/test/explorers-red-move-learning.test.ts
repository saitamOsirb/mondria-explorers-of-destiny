import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedMoveCatalog,redInitialMoveSlots} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
import {advanceRedMoveLearning,decideRedMoveLearning,type RedLearningState} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-learning.js";
import type {RedMoveDefinition,RedMoveCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
const move=(id:number,symbol:string,basePP:number,effectKey="MoveDescriptionDamage",rangeID="MOVE_RANGE_FRONT_FOE"):RedMoveDefinition=>({id,symbol,basePP,effectKey,rangeID,nameKey:symbol,basePower:7,type:"TYPE_NORMAL",accuracy1:125,accuracy2:125,aiWeight:10,aiConditionRandomChance:75,numberOfChainedHits:1,targetingFlags:0,aiTargetingFlags:0});
const records=[move(154,"MOVE_TACKLE",22),move(260,"MOVE_SCRATCH",22),move(250,"MOVE_POUND",22),move(182,"MOVE_VINE_WHIP",15),move(190,"MOVE_QUICK_ATTACK",13,"MoveDescriptionTwoTilesAhead","MOVE_RANGE_TWO_TILES_FOE"),move(217,"MOVE_GROWL",20,"MoveDescriptionGrowl","MOVE_RANGE_ROOM_FOES"),move(1,"MOVE_MEMENTO",10,"MoveDescriptionMemento"),move(2,"MOVE_FRENZY_PLANT",10)];
const catalog:RedMoveCatalog={digest:"fixture",move(id){const row=records.find(x=>x.id===id);if(!row)throw Error("unknown");return row;},learnset(pmdId){return {pmdId,speciesKey:"fixture",tmHm:[],levelUp:[{level:1,moveId:154},{level:6,moveId:1},{level:6,moveId:260},{level:6,moveId:154},{level:7,moveId:250},{level:7,moveId:182},{level:8,moveId:190},{level:8,moveId:217},{level:9,moveId:2},{level:10,moveId:190}]};}};
const state:RedLearningState={slots:[{moveId:154,pp:7,maxPp:22}],pending:[],deferred:[]};
const advance=(s:RedLearningState=state,fromLevel=5,toLevel=10)=>advanceRedMoveLearning({catalog,pmdId:1,state:s,fromLevel,toLevel,hasWeights:false});
test("multi-level learning retains old PP, defers unsupported moves and queues overflow without duplicates",()=>{
 const result=advance();
 assert.deepEqual(result.state.slots.map(s=>[s.moveId,s.pp]),[[154,7],[260,22],[250,22],[182,15]]);
 assert.deepEqual(result.state.pending,[190,217]);assert.deepEqual(result.state.deferred,[1]);
 assert.deepEqual(result.changes.map(c=>c.outcome),["deferred","learned","learned","learned","pending","pending"]);
 assert.deepEqual(state,{slots:[{moveId:154,pp:7,maxPp:22}],pending:[],deferred:[]});
});
test("replacement only accepts the first eligible candidate and preserves all other PP",()=>{
 const full=advance().state;
 const input={catalog,pmdId:1,level:10,state:full,moveId:190,choice:{kind:"replace",slot:1} as const,hasWeights:false};
 const result=decideRedMoveLearning(input);assert.ok(result);
 assert.deepEqual(result.state.slots.map(s=>[s.moveId,s.pp]),[[154,7],[190,13],[250,22],[182,15]]);
 assert.deepEqual(result.state.pending,[217]);assert.equal(result.change.outcome,"replaced");
 assert.equal(decideRedMoveLearning({...input,moveId:217}),undefined);
 assert.equal(decideRedMoveLearning({...input,level:7}),undefined);
 assert.equal(decideRedMoveLearning({...input,choice:{kind:"replace",slot:4}}),undefined);
 assert.equal(full.slots[1]?.moveId,260);
});
test("declining changes only the pending queue; a repeated source entry may be offered later",()=>{
 const full=advance(state,5,8).state;
 const decision=decideRedMoveLearning({catalog,pmdId:1,level:8,state:full,moveId:190,choice:{kind:"decline"},hasWeights:false});
 assert.ok(decision);assert.deepEqual(decision.state.slots,full.slots);assert.deepEqual(decision.state.pending,[217]);
 assert.deepEqual(advance(decision.state,8,10).state.pending,[217,190]);
});
test("rejects invalid slots, malformed PP and duplicate IDs across learning queues",()=>{
 assert.throws(()=>advance({...state,pending:[154]}));
 assert.throws(()=>advance({...state,slots:[{moveId:154,pp:23,maxPp:22}]}));
 assert.throws(()=>advance({...state,slots:[{moveId:1,pp:1,maxPp:10}]}));
});

const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("real original catalog learns Leech Seed and Vine Whip and queues overflow in source order",{skip:!source},()=>{
 const original=parseRedMoveCatalog(readFileSync(source!));
 const run=(pmdId:number,toLevel:number)=>advanceRedMoveLearning({catalog:original,pmdId,state:{slots:redInitialMoveSlots(original,pmdId),pending:[],deferred:[]},fromLevel:5,toLevel,hasWeights:true}).state;
 const symbols=(ids:readonly number[])=>ids.map(id=>original.move(id).symbol);
 const bulbasaur=run(1,15);
 assert.deepEqual(symbols(bulbasaur.slots.map(s=>s.moveId)),["MOVE_TACKLE","MOVE_GROWL","MOVE_LEECH_SEED","MOVE_VINE_WHIP"]);
 assert.deepEqual(symbols(bulbasaur.deferred),[]);
 assert.deepEqual(symbols(bulbasaur.pending),["MOVE_POISONPOWDER","MOVE_SLEEP_POWDER"]);
 const pikachu=run(25,15);
 assert.deepEqual(symbols(pikachu.slots.map(s=>s.moveId)),["MOVE_THUNDERSHOCK","MOVE_GROWL","MOVE_TAIL_WHIP","MOVE_THUNDER_WAVE"]);
 assert.deepEqual(symbols(pikachu.pending),["MOVE_QUICK_ATTACK","MOVE_DOUBLE_TEAM"]);
 assert.deepEqual(symbols(pikachu.deferred),[]);
});
