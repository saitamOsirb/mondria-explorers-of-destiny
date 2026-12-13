import test from "node:test";
import assert from "node:assert/strict";
import {decodeGrowth,decodeMonster,findSystemArchive} from "./extract-red-species-progression.mjs";
test("reads all 100 original 12-byte level records and rejects malformed curves",()=>{
 const data=Buffer.alloc(1200);
 for(let i=0;i<100;i++){const at=i*12;data.writeInt32LE(i*123,at);data.writeUInt16LE(7,at+4);data.set([2,3,4,5],at+6);}
 const levels=decodeGrowth(data);
 assert.deepEqual(levels[99],{level:100,experience:12177,hp:7,attack:2,specialAttack:3,defense:4,specialDefense:5});
 assert.throws(()=>decodeGrowth(data.subarray(0,1199)));
 data.writeInt32LE(-1,12);assert.throws(()=>decodeGrowth(data));
});
test("system archive discovery requires an actual pointer table, not just filename strings",()=>{
 const rom=Buffer.alloc(1024),names=["lvmp001","lvmp158","monspara"];
 rom.write("pksdir0\0",32,"ascii");rom.writeInt32LE(names.length,40);rom.writeUInt32LE(0x08000040,44);
 names.forEach((name,i)=>{const at=256+i*32;rom.write(name,at,"ascii");rom.writeUInt32LE(0x08000000+at,64+i*8);rom.writeUInt32LE(0x08000000+512+i*32,68+i*8);});
 assert.equal(findSystemArchive(rom).get("monspara"),576);
 rom.writeUInt32LE(0,68);assert.throws(()=>findSystemArchive(rom));
});
test("MonsterDataEntry decodes signed recruit rate and distinct IDs",()=>{
 const rom=Buffer.alloc(512),at=72;
 rom.writeUInt32LE(0x08000100,at);rom.writeUInt32LE(0x08000110,at+4);
 rom[at+9]=1;rom[at+0x16]=17;rom.writeUInt16LE(22,at+0x1e);
 rom.writeInt32LE(13,at+0x20);rom.writeInt16LE(1,at+0x3c);rom.writeInt16LE(-999,at+0x40);
 const decoded=decodeMonster(rom,0,1);
 assert.equal(decoded.dexId,1);assert.equal(decoded.expYield,13);assert.equal(decoded.recruitRate,-999);assert.equal(decoded.friendArea,17);
});
