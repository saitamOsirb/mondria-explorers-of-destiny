import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedMoveCatalog,redInitialMoveSlots,redPlanMoveLearning,redLearnedBetween,type RedMoveCatalog,type RedMoveDefinition} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-move-catalog.js";
test("rejects incomplete move catalogs",()=>assert.throws(()=>parseRedMoveCatalog(Buffer.from("{}"))));
const source=process.env.MONDRIA_PMD_MOVES_JSON;
test("original move records and form-specific learnsets", {skip:!source},()=>{
 const c=parseRedMoveCatalog(readFileSync(source!));
 assert.equal(c.learnset(290).speciesKey,"Wurmple");
 assert.equal(c.learnset(419).speciesKey,"DeoxysSpeed");
 assert.deepEqual(redInitialMoveSlots(c,1),[{moveId:154,pp:22,maxPp:22},{moveId:217,pp:20,maxPp:20}]);
 assert.deepEqual(redInitialMoveSlots(c,25).map(s=>[s.moveId,s.pp]),[[188,17],[217,20]]);
 assert.equal(c.move(217).effectKey,"MoveDescriptionGrowl");
 assert.equal(c.move(154).basePower,7);
 assert.equal(c.move(154).accuracy2,95);
 assert.deepEqual(redLearnedBetween(c,1,5,10,1).map(s=>s.level),[7,10]);
});
const symbols=["MOVE_TACKLE","MOVE_GROWL","MOVE_LEER","MOVE_SCRATCH","MOVE_VOLT_TACKLE","MOVE_POUND"];
const mock:RedMoveCatalog={digest:"test",move(id){return {id,symbol:symbols[id-1],basePP:20} as RedMoveDefinition;},learnset(pmdId){return {pmdId,speciesKey:"fixture",levelUp:[{moveId:1,level:1},{moveId:2,level:4},{moveId:1,level:6},{moveId:3,level:7},{moveId:4,level:8},{moveId:5,level:9},{moveId:6,level:10}],tmHm:[]};}};
test("learning keeps used PP, fills four slots, defers overflow, gates IQ moves",()=>{
 const start=redInitialMoveSlots(mock,1).map((s,i)=>({...s,pp:i===0?3:s.pp}));
 const result=redPlanMoveLearning(mock,1,start,5,10,1);
 assert.deepEqual(result.slots.map(s=>s.moveId),[1,2,3,4]);assert.equal(result.slots[0]?.pp,3);
 assert.deepEqual(result.pending,[6]);assert.equal(start.length,2);
 assert.deepEqual(redPlanMoveLearning(mock,1,start,5,10,333).pending,[5,6]);
});
