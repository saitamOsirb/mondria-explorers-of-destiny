import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {recoverObservedActorSpan,recoverB24PObservedActorSpan} from "./ground-actor-observed-recovery.mjs";
import {readEuropeanMessageBlock} from "./ground-localized-text-reader.mjs";
function fixture(){
  const rom=Buffer.alloc(1024);
  rom.write("B24P",0xac,"ascii");
  const start=256, boundary={offset:512,kinds:["actor-record"]};
  const end=start+5*24;
  const op=(i,o)=>{rom[start+i*24]=o;};
  op(0,0xcf);op(1,0xd0);op(2,0xd1);op(3,0xe4);op(4,0xf0);
  rom.writeInt16LE(3,start+3*24+2);
  function message(i,base){
    const at=start+i*24;
    rom.writeUInt32LE(0x08000000+base,at+12);
    [2,4,6,8].forEach((v,j)=>rom.writeUInt16LE(v,at+16+j*2));
    for(let j=0;j<5;j++)rom.write("A\0",base+j*2,"ascii");
  }
  message(1,400);message(2,end);
  const spec={ceiling:boundary.offset,count:2,
    sha:createHash("sha256").update(rom.subarray(start,start+48)).digest("hex")};
  return {rom,start,boundary,end,spec,message};
}
test("conditional dialogue decoding is opt-in and does not change default classification",()=>{
  const {rom,start}=fixture();
  assert.equal(readEuropeanMessageBlock(rom,start+24).status,"invalid-localized-block");
  assert.equal(readEuropeanMessageBlock(rom,start+24,512,{conditionalMessage:true}).status,"validated-five-language-block");
});
test("observed prefix recovers later conditional text boundary without treating first terminal as end",()=>{
  const {rom,start,boundary,spec,end}=fixture();
  const r=recoverObservedActorSpan(rom,start,boundary,24,spec);
  assert.equal(r?.status,"structural-span-candidate");
  assert.equal(r.boundary.offset,end);
  assert.equal(r.commands.length,5);
  assert.equal(r.commands[3].argShort,3);
  assert.equal(r.localizedMessageStatus.length,2);
  assert.equal(r.active,false);
  assert.equal(recoverB24PObservedActorSpan(rom,start,boundary,24),null);
});
test("changed observed prefix, unknown ceiling and regional mismatch fail closed",()=>{
  const {rom,start,boundary,spec}=fixture();
  assert.equal(recoverObservedActorSpan(rom,start,{offset:516},24,spec),null);
  rom[start+1]^=1;
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec),null);
  rom[start+1]^=1;rom.write("B24E",0xac,"ascii");
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec),null);
});
test("earliest text boundary must be aligned, independently validated and terminate in code",()=>{
  const {rom,start,boundary,spec,end,message}=fixture();
  message(2,end+1);
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec),null);
  message(2,end);rom[start+4*24]=0x30;
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec),null);
});
test("standalone conditional message outside the native CF chain fails closed",()=>{
  const {rom,start,boundary,spec}=fixture();
  rom[start+24*3]=0xd1;
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec),null);
});

function multiFallbackFixture(){
  const {rom,start,boundary,spec,message}=fixture();
  const end=start+7*24;
  rom.fill(0,start+2*24,boundary.offset);
  rom[start+2*24]=0xd0;message(2,440);
  rom[start+3*24]=0xd1;message(3,460);
  rom[start+4*24]=0xd1;message(4,end);
  rom[start+5*24]=0xe4;rom.writeInt16LE(3,start+5*24+2);
  rom[start+6*24]=0xf0;
  // First message from fixture originally pointed inside the extended code.
  message(1,480);
  spec.sha=createHash("sha256").update(rom.subarray(start,start+48)).digest("hex");
  return {rom,start,boundary,spec,end};
}
test("consecutive D1 fallback records preserve the exact terminal boundary",()=>{
  const {rom,start,boundary,spec,end}=multiFallbackFixture();
  const r=recoverObservedActorSpan(rom,start,boundary,24,spec);
  assert.equal(r?.boundary.offset,end);
  assert.deepEqual(r.commands.map(c=>c.op),[0xcf,0xd0,0xd0,0xd1,0xd1,0xe4,0xf0]);
  assert.equal(r.localizedMessageStatus.length,4);
  assert.equal(r.commands[5].argShort,3);
});
test("D0 after the fallback chain and D1 outside CF are rejected with exact diagnostics",()=>{
  const {rom,start,boundary,spec}=multiFallbackFixture();
  let failure;
  const options={onFailure:x=>{failure=x;}};
  rom[start+4*24]=0xd0;
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec,options),null);
  assert.deepEqual(failure,{reason:"unexpected-conditional-message",offset:start+4*24,
    opcode:0xd0,previous:0xd1,candidateEnd:440});
  rom[start+4*24]=0xd1;
  rom[start+3*24]=0x30;
  rom.fill(0,start+3*24+12,start+4*24);
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec,options),null);
  assert.equal(failure.reason,"unexpected-conditional-message");
  assert.equal(failure.offset,start+4*24);
});
test("diagnostic callback reports corrupt text pointers without accepting the span",()=>{
  const {rom,start,boundary,spec}=multiFallbackFixture();
  rom.writeUInt32LE(0,start+4*24+12);
  let failure;
  assert.equal(recoverObservedActorSpan(rom,start,boundary,24,spec,{onFailure:x=>{failure=x;}}),null);
  assert.equal(failure.reason,"invalid-message-layout");
  assert.equal(failure.offset,start+4*24);
});
