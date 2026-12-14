import test from "node:test";
import assert from "node:assert/strict";
import {scale2x,scale3x,sceneScale,normalizeFilter,readGraphicsFilter,writeGraphicsFilter} from "../public/dungeon/awakening/sprite-remaster.mjs";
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

test("Scale3x preserves flat colours and chooses diagonal edges",()=>{
 assert.deepEqual([...scale3x(Uint32Array.of(7),1,1)],Array(9).fill(7));
 const src=Uint32Array.of(0,1,0,1,2,3,0,3,0),out=scale3x(src,3,3);
 assert.deepEqual([out[30],out[31],out[32],out[39],out[40],out[41],out[48],out[49],out[50]],[1,1,2,1,2,3,2,3,3]);
 assert.equal(sceneScale("scale3x",240,160),3);
 assert.equal(sceneScale("scale3x",800,600),2);
});
test("filter persistence preserves other settings",()=>{
 let value=JSON.stringify({musicVolume:.3});const store={getItem:()=>value,setItem:(_,v)=>{value=v;}};
 writeGraphicsFilter("scale3x",store);assert.equal(readGraphicsFilter(store),"scale3x");assert.equal(JSON.parse(value).musicVolume,.3);
 writeGraphicsFilter("invalid",store);assert.equal(readGraphicsFilter(store),"original");
});
