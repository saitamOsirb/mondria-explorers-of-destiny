import test from "node:test";
import assert from "node:assert/strict";
import {traceRedProjectile,redDirection,RED_PROJECTILE_RANGE} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-projectile.js";
import {redConfusedStep,redConfusionSkipsAttack} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-confusion.js";
import type {DungeonFloor} from "../src/shared/mystery-dungeon-contract.js";
const floor:DungeonFloor={dungeonId:"fixture",number:1,width:15,height:5,rows:["###############","#.............#","#.............#","#............>#","###############"],rooms:[{id:1,x:1,y:1,width:13,height:3}],spawn:{x:1,y:2},stairs:{x:13,y:3}};
test("original projectile reaches the tenth tile, never the eleventh, and stops at the nearest body",()=>{
 const near={id:"near",x:6,y:2},far={id:"far",x:11,y:2},beyond={id:"beyond",x:12,y:2};
 assert.equal(RED_PROJECTILE_RANGE,10);
 const tenth=traceRedProjectile(floor,floor.spawn,1,0,[far,beyond],[]);
 assert.equal(tenth.target,far);assert.equal(tenth.cells.length,10);
 assert.equal(traceRedProjectile(floor,floor.spawn,1,0,[beyond],[]).target,undefined);
 assert.equal(traceRedProjectile(floor,floor.spawn,1,0,[far,near],[]).target,near);
});
test("wall, ally and boundary stop projectiles; diagonal rays can cut corners",()=>{
 const wall={...floor,rows:floor.rows.map((row,i)=>i===2?row.slice(0,4)+"#"+row.slice(5):row)};
 assert.equal(traceRedProjectile(wall,floor.spawn,1,0,[{x:6,y:2}],[]).cells.length,2);
 const ally=traceRedProjectile(floor,floor.spawn,1,0,[{x:6,y:2}],[{x:3,y:2}]);
 assert.equal(ally.target,undefined);assert.equal(ally.cells.length,2);
 const corner={...floor,rows:["###############","#.#...........#","##............#","#............>#","###############"]};
 assert.deepEqual(traceRedProjectile(corner,{x:1,y:1},1,1,[{x:2,y:2}],[]).target,{x:2,y:2});
 assert.equal(traceRedProjectile(floor,{x:13,y:2},1,0,[],[]).cells.length,0);
 assert.throws(()=>traceRedProjectile(floor,floor.spawn,0,0,[],[]));
});
test("confused walk scans legal directions without crossing allies, walls or guardians",()=>{
 const origin={x:2,y:2};
 const blocked=[{x:2,y:3},{x:1,y:3},{x:1,y:2}];
 assert.deepEqual(redConfusedStep(floor,origin,0,blocked),{x:1,y:1});
 const surrounded=Array.from({length:8},(_,i)=>{const {dx,dy}=redDirection(i);return {x:origin.x+dx,y:origin.y+dy};});
 assert.equal(redConfusedStep(floor,origin,0,surrounded),origin);
 assert.throws(()=>redDirection(8));
 assert.equal(redConfusionSkipsAttack(69),true);assert.equal(redConfusionSkipsAttack(70),false);
});
