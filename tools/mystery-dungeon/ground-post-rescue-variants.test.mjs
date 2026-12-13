import test from "node:test";
import assert from "node:assert/strict";
import {inspectPostRescueVariants,isPostRescueVariant} from "./ground-post-rescue-variants.mjs";
function fixture(){
 const rom=Buffer.alloc(256);
 rom[0]=0xcf;rom[24]=0xd0;rom[48]=0xd1;rom[72]=0xf0;
 for(const [at,base] of [[24,96],[48,116]]){
  rom.writeUInt32LE(0x08000000+base,at+12);
  for(let i=0;i<5;i++){
   if(i)rom.writeUInt16LE(i*4,at+14+i*2);
   rom.write("abc",base+i*4,"ascii");
  }
 }
 return rom;
}
test("variant chain accepts CF or variable ask, but not D0 after fallback",()=>{
 for(const op of [0xcf,0xd6,0xd7,0xd8,0xd0])assert.equal(isPostRescueVariant(0xd0,op),true);
 assert.equal(isPostRescueVariant(0xd0,0xd1),false);
 assert.equal(isPostRescueVariant(0xd1,0xd1),true);
});
test("recover all conditional records up to independently validated local text",()=>{
 const result=inspectPostRescueVariants(fixture(),0,{offset:136,kinds:["lives-script-target"]});
 assert.equal(result.status,"structural-span-candidate");
 assert.equal(result.boundary.offset,96);
 assert.equal(result.variantCount,2);
 assert.deepEqual(result.commands.map(c=>c.op),[0xcf,0xd0,0xd1,0xf0]);
 assert.equal(result.active,false);
});
test("reject orphan variants, invalid text and missing terminal",()=>{
 for(const mutate of [r=>r[0]=0xdb,r=>r[48]=0xd0,r=>r.writeUInt32LE(1,36),r=>r[72]=0xdb]){
  const rom=fixture();mutate(rom);
  // D0 followed by D0 is valid; make the first one a fallback in that case.
  if(rom[48]===0xd0)rom[24]=0xd1;
  const result=inspectPostRescueVariants(rom,0,{offset:136});
  assert.equal(result.status,"unresolved-variant-span");
  assert.deepEqual(result.commands,[]);
 }
});
test("no known boundary never scans or guesses a first terminal",()=>{
 assert.equal(inspectPostRescueVariants(fixture(),0,null).reason,"invalid-neighbor-bound");
 const rom=fixture();rom[72]=0xdb;
 assert.equal(inspectPostRescueVariants(rom,0,{offset:136}).status,"unresolved-variant-span");
});
