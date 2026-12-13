import test from "node:test";
import assert from "node:assert/strict";
import {decodeWeightQ8} from "./extract-red-combat-weights.mjs";
test("reads the original little-endian Q8 multiplier at offset 0x2c",()=>{
 const rom=Buffer.alloc(0x48*3);rom.writeUInt16LE(384,0x48+0x2c);rom.writeUInt16LE(128,0x90+0x2c);
 assert.equal(decodeWeightQ8(rom,0,1),384);assert.equal(decodeWeightQ8(rom,0,2),128);
});
test("rejects truncated data and invalid internal IDs",()=>{
 assert.throws(()=>decodeWeightQ8(Buffer.alloc(32),0,1));
 assert.throws(()=>decodeWeightQ8(Buffer.alloc(256),0,0));
 assert.throws(()=>decodeWeightQ8(Buffer.alloc(256),0,1.5));
});