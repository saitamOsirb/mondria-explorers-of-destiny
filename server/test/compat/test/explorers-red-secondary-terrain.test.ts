import test from "node:test";
import assert from "node:assert/strict";
import {DUNGEON_STAGES} from "../src/shared/dungeon-stages-catalog.js";
import {generateRedRescueInspiredFloor} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
import {redOriginalSecondaryEnvironment,redTilesetLiquid,planRedSecondaryTerrain} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-secondary-terrain.js";
test("all 187 campaign floors have source secondary terrain metadata",()=>{
 let n=0;
 for(const stage of DUNGEON_STAGES){
  for(let floor=1;floor<=stage.floors;floor++){const env=redOriginalSecondaryEnvironment(stage.id,floor);assert.ok(env);assert.equal(env.secondaryStructuresBudget,0);n++;}
  assert.equal(redOriginalSecondaryEnvironment(stage.id,stage.floors+1),undefined);
 }
 assert.equal(n,187);
 assert.equal(redOriginalSecondaryEnvironment("__proto__",1),undefined);
});
test("tileset liquid table retains six non-none source entries",()=>{
 assert.deepEqual(Array.from({length:76},(_,i)=>[i,redTilesetLiquid(i)]).filter(r=>r[1]!=="none"),[[9,"water"],[35,"water"],[46,"lava"],[48,"lava"],[59,"lava"],[70,"lava"]]);
 for(const id of [-1,76,NaN,1.5])assert.equal(redTilesetLiquid(id),undefined);
});
test("source flags, layout and fixed rooms gate formations independently of density",()=>{
 const env=redOriginalSecondaryEnvironment;
 assert.equal(env("thunderwave-cave",1)?.standaloneLakeDensity,10);
 assert.equal(env("thunderwave-cave",1)?.formationsAllowed,false);
 assert.equal(env("mt-blaze",3)?.formationsAllowed,false);
 assert.equal(env("mt-blaze",4)?.formationsAllowed,true);
 assert.equal(env("sky-tower",1)?.standaloneLakeDensity,0);
 assert.equal(env("sky-tower",1)?.formationsAllowed,true);
 assert.equal(env("sky-tower",18)?.formationsAllowed,false);
 assert.equal(env("sky-tower-summit",9)?.formationsAllowed,false);
 assert.equal(env("magma-cavern-pit",2)?.formationsAllowed,false);
 assert.deepEqual([4,5,8,9,12,13,14].map(i=>env("lapis-cave",i)?.standaloneLakeDensity),[10,10,20,20,30,40,40]);
});
test("deterministic preview uses known liquid kinds without mutating any floor",()=>{
 for(const [id,n,kind] of [["sky-tower",1,"water"],["mt-blaze",4,"lava"],["magma-cavern",8,"lava"]] as const){
  const floor=generateRedRescueInspiredFloor(123,n,id),before=JSON.stringify(floor);
  const cells=planRedSecondaryTerrain(floor,123);
  assert.ok(cells.length>0);
  assert.deepEqual(cells,planRedSecondaryTerrain(JSON.parse(before),123));
  assert.equal(JSON.stringify(floor),before);
  assert.equal(new Set(cells.map(c=>c.x+":"+c.y)).size,cells.length);
  for(const c of cells){
   assert.equal(c.kind,kind);
   assert.equal(floor.rows[c.y]?.[c.x],"#");
   assert.ok(c.x>0&&c.y>0&&c.x<floor.width-1&&c.y<floor.height-1);
   assert.ok(!floor.rooms.some(r=>c.x>=r.x&&c.y>=r.y&&c.x<r.x+r.width&&c.y<r.y+r.height));
  }
 }
});
test("preview fails closed for fixed, unknown-liquid, disabled and synthetic floors",()=>{
 for(const [id,n] of [["tiny-woods",1],["mt-blaze",1],["great-canyon",1],["sky-tower",18],["sky-tower-summit",9]] as const)
  assert.deepEqual(planRedSecondaryTerrain(generateRedRescueInspiredFloor(1,n,id),1),[]);
 const floor=generateRedRescueInspiredFloor(1,1,"tiny-woods");
 assert.deepEqual(planRedSecondaryTerrain({...floor,number:4},1),[]);
 assert.throws(()=>planRedSecondaryTerrain(floor,NaN),/invalid-red-terrain-seed/);
});
