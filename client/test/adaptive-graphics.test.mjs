import test from "node:test";
import assert from "node:assert/strict";
import {createAdaptiveGraphics} from "../public/dungeon/awakening/adaptive-graphics.mjs";
function drive(a,from,to,dt,opts={}){for(let t=from;t<=to;t+=dt)a.tick(t,opts);}
test("sustained slow frames lower quality, never below original",()=>{
 const a=createAdaptiveGraphics({initialLevel:2});drive(a,0,40000,40);assert.equal(a.filter,"original");
});
test("healthy sustained performance gradually recovers",()=>{
 const a=createAdaptiveGraphics();drive(a,0,40000,16);assert.equal(a.filter,"xbr4x");
});
test("queued jobs prevent upgrades and paused frames do not downgrade",()=>{
 const a=createAdaptiveGraphics();drive(a,0,24000,16,{queued:3});assert.equal(a.filter,"scale2x");drive(a,24016,60000,100,{paused:true});assert.equal(a.filter,"scale2x");
});
test("brief slowdown does not change quality",()=>{
 const a=createAdaptiveGraphics({initialLevel:2});drive(a,0,3000,40);assert.equal(a.filter,"hq2x");
});
