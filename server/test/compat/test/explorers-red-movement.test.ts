import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRedMovementCatalog} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-movement-catalog.js";
import {redCrossableTerrain,redCanOccupyTerrain,redCanStepTerrain,redAutonomousMovementAllowed,type RedMovementType,type RedCrossableTerrain,type RedTerrainClass,type RedMovementTile} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-movement-rules.js";
import {parseRedCatalog,type RedCatalog,type RedSpecies} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-rescue-catalog.js";
const red:RedCatalog={digest:"fixture",byPmd:id=>({pmdId:id,dexId:id} as RedSpecies),byDex:id=>({pmdId:id,dexId:id} as RedSpecies)};
const fixture=()=>({schemaVersion:1,reference:{repository:"pret/pmd-red",commit:"69fd3c11cb8d90fc727984344ef5f3e90226f2c8"},cartridgeSha256:"b".repeat(64),speciesDigest:red.digest,profiles:Array.from({length:419},(_,i)=>({pmdId:i+1,dexId:i+1,movementType:i%6,canMove:i%2===0}))});
const bytes=(v:unknown)=>Buffer.from(JSON.stringify(v));
test("movement catalog preserves internal IDs, raw values, independent autonomous flag and species digest",()=>{
 const c=parseRedMovementCatalog(bytes(fixture()),red);
 assert.equal(c.speciesDigest,red.digest);assert.deepEqual(c.byPmd(1),{movementType:0,canMove:true});
 assert.deepEqual(c.byPmd(419),{movementType:4,canMove:true});assert.ok(Object.isFrozen(c.byPmd(1)));
 assert.throws(()=>c.byPmd(420));
});
test("movement catalog rejects mismatches, duplicates, unknown movement types and nonboolean flags",()=>{
 assert.throws(()=>parseRedMovementCatalog(bytes({...fixture(),speciesDigest:"other"}),red));
 for(const patch of [{pmdId:2},{dexId:2},{movementType:6},{movementType:1.5},{canMove:1}]){
  const f=fixture();Object.assign(f.profiles[0]!,patch);assert.throws(()=>parseRedMovementCatalog(bytes(f),red));
 }
});
test("six original movement values resolve to four crossable terrain classes depending on lava",()=>{
 const types=[0,1,2,3,4,5] as const;
 assert.deepEqual(types.map(t=>redCrossableTerrain(t,false)),[0,1,2,3,0,1]);
 assert.deepEqual(types.map(t=>redCrossableTerrain(t,true)),[0,1,2,3,1,0]);
 assert.throws(()=>redCrossableTerrain(6 as RedMovementType,false));
});
test("four original occupancy classes reject occupied and impassable destinations",()=>{
 const classes=[0,1,2,3] as const;
 assert.deepEqual(classes.map(c=>classes.filter(terrain=>redCanOccupyTerrain(c,{terrain}))),[[1],[1,2],[1,2,3],[0,1,2,3]]);
 for(const c of classes){assert.equal(redCanOccupyTerrain(c,{terrain:1,impassable:true}),false);assert.equal(redCanOccupyTerrain(c,{terrain:1,occupied:true}),false);assert.equal(redCanOccupyTerrain(c,undefined),false);}
});
test("diagonal corner policy checks nonwall flanks rather than species occupancy",()=>{
 const tiles=new Map<string,RedMovementTile>([["1:1",{terrain:1,occupied:true}],["2:1",{terrain:2}],["1:2",{terrain:3}],["2:2",{terrain:1}]]);
 const step=(crossable:RedCrossableTerrain,dx=1,dy=1)=>redCanStepTerrain({crossable,from:{x:1,y:1},dx,dy,tileAt:(x,y)=>tiles.get(x+":"+y)});
 assert.equal(step(0),true);assert.equal(step(1),true);assert.equal(step(0,1,0),false);
 tiles.set("2:1",{terrain:0});assert.equal(step(0),false);assert.equal(step(2),false);assert.equal(step(3),true);
 tiles.set("2:2",{terrain:0,impassable:true});assert.equal(step(3),false);
 assert.equal(step(3,2,0),false);assert.equal(step(3,0,0),false);
});
test("autonomous movement flag does not prevent the leader from walking",()=>{
 const p={movementType:0 as const,canMove:false};
 assert.equal(redAutonomousMovementAllowed(p,"leader"),true);
 assert.equal(redAutonomousMovementAllowed(p,"companion"),false);
 assert.equal(redAutonomousMovementAllowed(p,"enemy"),false);
 assert.equal(redAutonomousMovementAllowed({...p,canMove:true},"enemy"),true);
});
const species=process.env.MONDRIA_PMD_SPECIES_JSON,movement=process.env.MONDRIA_PMD_MOVEMENT_JSON;
test("real local ROM movement catalog covers all 419 profiles",{skip:!species||!movement},()=>{
 const c=parseRedCatalog(readFileSync(species!)),m=parseRedMovementCatalog(readFileSync(movement!),c);
 assert.equal(m.speciesDigest,c.digest);
 for(let id=1;id<=419;id++){const p=m.byPmd(id);assert.ok(p.movementType>=0&&p.movementType<=5);assert.equal(typeof p.canMove,"boolean");}
 assert.equal(m.byPmd(c.byDex(14).pmdId).canMove,false); // Kakuna
});
