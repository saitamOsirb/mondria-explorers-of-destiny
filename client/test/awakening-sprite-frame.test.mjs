import test from "node:test";
import assert from "node:assert/strict";
import {awakeningSpriteFrame} from "../public/dungeon-runtime/awakening-sprite-frame.mjs";
const meta={width:32,height:40,sheetWidth:128,sheetHeight:320,durations:[8,8,8,8],directionDurations:[[2,2],...[1,2,3,4,5,6,7].map(()=>[8,8,8,8])],anchorX:16,anchorY:25};
const image={complete:true,naturalWidth:128,naturalHeight:320};
test("short directional sequences retain full atlas stride",()=>{assert.deepEqual(awakeningSpriteFrame(meta,image,0,40),{frame:1,facing:0,rows:8,columns:4,anchorX:16,anchorY:25});});
test("GBA direction is reversed exactly once",()=>assert.equal(awakeningSpriteFrame(meta,image,2,0,"gba").facing,6));
test("bad geometry and invalid durations fail closed",()=>{assert.equal(awakeningSpriteFrame(meta,{...image,naturalWidth:32},0,0),null);assert.equal(awakeningSpriteFrame({...meta,durations:[0,8,8,8]},image,0,0),null);});
