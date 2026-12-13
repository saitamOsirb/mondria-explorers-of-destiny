import test from "node:test";
import assert from "node:assert/strict";
import {createSceneRenderer} from "../../client/public/dungeon-runtime/scene-renderer.mjs";
import {PIXI_ENTRY} from "./red-intro-pixi-bundle.mjs";
const doc={createElement(){return {width:1,height:1,remove(){},getContext(type){return type==="2d"?{fillRect(){},drawImage(){}}:null;}}}};
test("CSP polyfill belongs to the same bundle entry as Pixi",()=>assert.ok(PIXI_ENTRY.startsWith('import "pixi.js/unsafe-eval";')));
test("strict test cannot silently fall back to canvas",async()=>{
 const r=await createSceneRenderer({doc,preference:"webgpu",strict:true,loadPixi:async()=>{throw Error("GPU unavailable");}});
 assert.equal(r.name,"unavailable");assert.equal(r.frames,0);assert.equal(r.draw(240,160,[]),false);r.destroy();
});
test("auto records fallback and counts successful frame submissions",async()=>{
 const failed=[];
 const r=await createSceneRenderer({doc,loadPixi:async()=>{throw Error("GPU unavailable");},onFailure:(name)=>failed.push(name)});
 assert.deepEqual(failed,["webgpu","webgl"]);assert.equal(r.name,"canvas2d");assert.equal(r.frames,0);
 assert.equal(r.draw(240,160,[]),true);assert.equal(r.frames,1);r.destroy();
});
