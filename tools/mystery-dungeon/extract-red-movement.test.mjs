import test from "node:test";
import assert from "node:assert/strict";
import {decodeMovement} from "./extract-red-movement.mjs";
test("reads movement type and autonomous movement flag at original offsets",()=>{
 const rom=Buffer.alloc(0x48*7);
 for(let i=1;i<=6;i++){rom[i*0x48+0x15]=i-1;rom[i*0x48+0x1c]=i%2;assert.deepEqual(decodeMovement(rom,0,i),{movementType:i-1,canMove:i%2===1});}
});
test("rejects truncated records, invalid addresses and unknown movement bytes",()=>{
 const rom=Buffer.alloc(0x48*2);
 for(const id of [0,420,1.5,NaN])assert.throws(()=>decodeMovement(rom,0,id));
 assert.throws(()=>decodeMovement(rom,-1,1));
 assert.throws(()=>decodeMovement(rom.subarray(0,-1),0,1));
 rom[0x48+0x15]=6;assert.throws(()=>decodeMovement(rom,0,1));
 rom[0x48+0x15]=0;rom[0x48+0x1c]=2;assert.throws(()=>decodeMovement(rom,0,1));
});
