import test from "node:test";
import assert from "node:assert/strict";
import {createFrameMeter} from "../public/dungeon/awakening/graphics-performance.mjs";
test("frame meter reports bounded rolling statistics",()=>{
 const m=createFrameMeter(3);[0,10,20,30,70].forEach(t=>m.tick(t));const s=m.snapshot();
 assert.equal(s.count,3);assert.equal(s.mean,20);assert.equal(s.fps,50);assert.equal(s.p95,40);assert.equal(s.p99,40);assert.equal(s.slow,1);
});
test("hidden page and long suspensions clear frame history",()=>{
 const m=createFrameMeter();m.tick(0);m.tick(16);m.tick(32,false);m.tick(48);assert.equal(m.snapshot().count,0);m.tick(64);assert.equal(m.snapshot().count,1);m.tick(3000);assert.equal(m.snapshot().count,0);
});
