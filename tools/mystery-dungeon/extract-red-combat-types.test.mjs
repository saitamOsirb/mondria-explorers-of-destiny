import test from "node:test";
import assert from "node:assert/strict";
import {decodeCombatTypes} from "./extract-red-combat-types.mjs";
test("reads original type bytes at offsets 0x13 and 0x14 of MonsterDataEntry",()=>{
 const rom=Buffer.alloc(512),offset=0x48;
 rom.writeUInt32LE(0x08000100,offset);rom.writeUInt32LE(0x08000110,offset+4);
 rom.writeInt16LE(1,offset+0x3c);
 rom[offset+0x13]=4;rom[offset+0x14]=8;
 assert.deepEqual(decodeCombatTypes(rom,0,1),{pmdId:1,dexId:1,types:["TYPE_GRASS","TYPE_POISON"]});
 rom[offset+0x14]=0;
 assert.deepEqual(decodeCombatTypes(rom,0,1).types,["TYPE_GRASS","TYPE_NONE"]);
});
test("rejects unknown type IDs and an empty primary type",()=>{
 const rom=Buffer.alloc(512),offset=0x48;
 rom.writeUInt32LE(0x08000100,offset);rom.writeUInt32LE(0x08000110,offset+4);
 rom[offset+0x13]=18;assert.throws(()=>decodeCombatTypes(rom,0,1));
 rom[offset+0x13]=0;assert.throws(()=>decodeCombatTypes(rom,0,1));
 rom[offset+0x13]=1;rom[offset+0x14]=255;assert.throws(()=>decodeCombatTypes(rom,0,1));
});
