import test from "node:test";
import assert from "node:assert/strict";
import {DUNGEON_STAGES} from "../src/shared/dungeon-stages-catalog.js";
import {redOriginalFloorEnvironment,redFloorChargeTerrain,redIsTileGround,redOriginalChargeTerrain} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-floor-environment.js";
import {redNaturePowerMoveId} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-room-rules.js";
import {generateRedRescueInspiredFloor} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/layout.js";
test("all nineteen campaign stages have 187 source floor environments, and no invented extra floor",()=>{
 let count=0;
 for(const stage of DUNGEON_STAGES){
  for(let n=1;n<=stage.floors;n++){const env=redOriginalFloorEnvironment(stage.id,n);assert.ok(env,stage.id+":"+n);assert.ok(env.tilesetId>=0&&env.tilesetId<=75);count++;}
  assert.equal(redOriginalFloorEnvironment(stage.id,stage.floors+1),undefined);
 }
 assert.equal(count,187);
 for(const name of ["mondria-deepwood","__proto__","constructor","unknown"])assert.equal(redOriginalFloorEnvironment(name,1),undefined);
 for(const n of [0,-1,1.5,NaN,Infinity])assert.equal(redOriginalFloorEnvironment("tiny-woods",n),undefined);
});
test("source floor transitions retain exact tilesets and fixed-room identifiers",()=>{
 const tile=(id:string,n:number)=>redOriginalFloorEnvironment(id,n)?.tilesetId;
 assert.deepEqual([1,5,6,8,9].map(n=>tile("mt-steel",n)),[39,39,40,40,64]);
 assert.deepEqual([7,8,17,18,23].map(n=>tile("magma-cavern",n)),[46,59,59,48,48]);
 assert.equal(redOriginalFloorEnvironment("magma-cavern-pit",2)?.fixedRoomNumber,20);
 assert.equal(redOriginalFloorEnvironment("sky-tower-summit",9)?.fixedRoomNumber,8);
 assert.equal(redOriginalFloorEnvironment("lapis-cave",4)?.visibilityRange,2);
 assert.equal(redOriginalFloorEnvironment("lapis-cave",5)?.visibilityRange,0);
 assert.deepEqual(redOriginalFloorEnvironment("tiny-woods",1),{tilesetId:14,weatherId:0,visibilityRange:0,fixedRoomNumber:0});
});
test("original environment retains weather bytes without replacing active weather or synthesizing terrain",()=>{
 assert.equal(redOriginalFloorEnvironment("frosty-grotto",4)?.weatherId,7);
 assert.equal(redOriginalFloorEnvironment("frosty-grotto",5)?.weatherId,0);
 assert.equal(redOriginalFloorEnvironment("mt-freeze",8)?.weatherId,0);
 assert.equal(redOriginalFloorEnvironment("mt-freeze",9)?.weatherId,7);
 assert.equal(redOriginalFloorEnvironment("sky-tower",7)?.weatherId,4);
 assert.equal(redOriginalFloorEnvironment("sky-tower",11)?.weatherId,5);
 assert.equal(redOriginalFloorEnvironment("sky-tower",24)?.weatherId,1);
 for(const [stage,expected] of [["tiny-woods",124],["thunderwave-cave",124],["great-canyon",118],["lapis-cave",145]] as const){
  assert.equal(redNaturePowerMoveId(redOriginalFloorEnvironment(stage,1)!.tilesetId),expected);
 }
});
test("generated floor terrain is authoritative; wall, unknown cells and invalid coordinates fail closed",()=>{
 const floor=generateRedRescueInspiredFloor(123,1,"tiny-woods");
 assert.deepEqual(redFloorChargeTerrain(floor,floor.spawn),{isGround:true,isNormalTerrain:true});
 assert.deepEqual(redFloorChargeTerrain(floor,floor.stairs),{isGround:true,isNormalTerrain:true});
 assert.equal(redFloorChargeTerrain(floor,{x:0,y:0}),undefined);
 assert.equal(redFloorChargeTerrain(floor,{x:-1,y:0}),undefined);
 assert.equal(redFloorChargeTerrain(floor,{x:1.5,y:1}),undefined);
 const modified={...floor,rows:floor.rows.map((r,i)=>i===floor.spawn.y?r.slice(0,floor.spawn.x)+"~"+r.slice(floor.spawn.x+1):r)};
 assert.equal(redFloorChargeTerrain(modified,floor.spawn),undefined);
});

test("original IsTileGround distinguishes special water tilesets from ordinary secondary terrain",()=>{
 for(const tile of [0,49,32,33,54]){
  assert.deepEqual(([0,1,2,3] as const).map(t=>redIsTileGround(tile,t,false)),[true,false,false,false]);
 }
 assert.deepEqual(([0,1,2,3] as const).map(t=>redIsTileGround(35,t,false)),[true,true,false,true]);
 assert.deepEqual(([0,1,2,3] as const).map(t=>redIsTileGround(46,t,true)),[true,true,true,true]);
});
test("terrain charges require known traversable cells; water is non-ground but lava is ground with non-normal flags",()=>{
 const floor=generateRedRescueInspiredFloor(123,1,"sky-tower");
 const cell={x:1,y:1};
 const rows=floor.rows.map((r,i)=>i===cell.y?r.slice(0,cell.x)+"#"+r.slice(cell.x+1):r);
 const water={...floor,rows,redSecondaryTerrain:{version:1 as const,waterTraversal:true as const,cells:[{...cell,kind:"water" as const}]}};
 assert.deepEqual(redOriginalChargeTerrain(water,cell),{isGround:false,isNormalTerrain:false});
 const lava={...water,dungeonId:"mt-blaze",redSecondaryTerrain:{version:1 as const,waterTraversal:true as const,lavaTraversal:true as const,cells:[{...cell,kind:"lava" as const}]}};
 assert.deepEqual(redOriginalChargeTerrain(lava,cell),{isGround:true,isNormalTerrain:false});
 assert.equal(redOriginalChargeTerrain({...water,redSecondaryTerrain:undefined},cell),undefined);
 assert.equal(redOriginalChargeTerrain({...water,dungeonId:"unknown"},cell),undefined);
 assert.equal(redOriginalChargeTerrain({...water,dungeonId:"mt-steel",number:9},cell),undefined);
 assert.equal(redOriginalChargeTerrain(water,{x:0,y:0}),undefined);
 assert.deepEqual(redOriginalChargeTerrain(floor,floor.spawn),{isGround:true,isNormalTerrain:true});
});
