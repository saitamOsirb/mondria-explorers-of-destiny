import test from "node:test";
import assert from "node:assert/strict";
import {scale2x,sceneScale,normalizeFilter} from "../public/dungeon/awakening/sprite-remaster.mjs";
test("original default and bounded render resolution",()=>{
 assert.equal(normalizeFilter(undefined),"original");assert.equal(normalizeFilter("unknown"),"original");
 assert.equal(sceneScale("scale4x",240,160),4);assert.equal(sceneScale("scale4x",800,600),2);assert.equal(sceneScale("scale2x",1500,1000),1);
});
test("Scale2x preserves isolated and uniform pixels",()=>{
 assert.deepEqual([...scale2x(Uint32Array.of(7),1,1)],[7,7,7,7]);
 assert.deepEqual([...scale2x(Uint32Array.of(1,1,1,1),2,2)],Array(16).fill(1));
});
test("Scale2x chooses matching neighbours without blending alpha",()=>{
 const src=Uint32Array.of(0,1,0,1,2,3,0,3,0);
 const out=scale2x(src,3,3);
 assert.deepEqual([out[14],out[15],out[20],out[21]],[1,2,2,3]);
 assert.deepEqual([...src],[0,1,0,1,2,3,0,3,0]);
});
