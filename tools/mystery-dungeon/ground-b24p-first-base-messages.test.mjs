import test from "node:test";
import assert from "node:assert/strict";
import {collectMessageCandidates,validateBaseEvidence} from "./ground-b24p-first-base-messages.mjs";
// Artificial localized blocks, not commercial cartridge bytes.
function block(rom,at,ptr,op){
 rom[at]=op;rom.writeUInt32LE(0x08000000+ptr,at+12);
 let n=0;
 for(const [i,str] of ["Hello","Hallo","Salut","Ciao","Hola"].entries()){
  if(i)rom.writeUInt16LE(n,at+14+i*2);
  n+=rom.write(str,ptr+n,"latin1");rom[ptr+n++]=0;
 }
}
test("localized records can be recovered from an otherwise unsupported span",()=>{
 const rom=Buffer.alloc(512);rom[0]=0xcf;block(rom,24,192,0xd0);
 block(rom,48,224,0xd1);rom[72]=0xd8;block(rom,96,256,0xd3);
 rom[120]=0xfe;block(rom,144,288,0x32);
 const result=collectMessageCandidates(rom,0,320);
 assert.deepEqual(result.blocks.map(b=>b.offset),[24,48,96,144]);
 assert.equal(result.blocks[0].translations[4].plainText,"Hola");
});
test("reject unaligned bounds and invalid text pointers",()=>{
 const rom=Buffer.alloc(512);rom[0]=0x32;rom.writeUInt32LE(0x08001000,12);
 const result=collectMessageCandidates(rom,0,96);
 assert.equal(result.blocks.length,0);assert.equal(result.invalid,1);
 assert.throws(()=>collectMessageCandidates(rom,1,96),/bounds/);
 assert.throws(()=>validateBaseEvidence({scriptMapTable:{profile:"B24P-split-town-and-base",commandStride:24,bindings:[{nativeMapId:10,headerOffset:4465688}]}}),/binding/);
});
