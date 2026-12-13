import test from "node:test";
import assert from "node:assert/strict";
import {recoverNativeDismissalSpan} from "./ground-function-reader.mjs";

const cases=[
  {id:59,name:"DISMISSAL_SALLY_MEMBER_FUNC",scriptOffset:2618504,header:[0x0827f8bc,0x003e001d,0x0078005b]},
  {id:61,name:"DISMISSAL_SALLY_MEMBER3_FUNC",scriptOffset:2620080,header:[0x0827fb70,0x0040001e,0x007c005e]}
];
function fixture(row){
  const rom=Buffer.alloc(0x280000);
  rom.write("B24P",0xac,"ascii");
  const z=[0,0,0];
  const records=[
    [0xf2,0,3,row.header],[0x3b,9,0,z],[0xcc,0,0,z],
    [0x32,0,-1,[0x0827f760,0x006d003f,0x010f00c4]],
    [0x32,0,-1,[0x0827f548,0x00c4005c,0x01a20140]],
    [0x30,0,0,z],[0xf4,0,0,z],[0xee,0,0,z]
  ];
  for(const [i,[op,b,h,words]] of records.entries()){
    const at=row.scriptOffset+i*24;
    rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);
    words.forEach((v,j)=>rom.writeUInt32LE(v,at+12+j*4));
  }
  return rom;
}
for(const row of cases){
  test("B24P dismissal "+row.id+" preserves pooled text and direct return",()=>{
    const rom=fixture(row),end=row.scriptOffset+8*24;
    const result=recoverNativeDismissalSpan(rom,row,end,24);
    assert.equal(result?.status,"structural-span-candidate");
    assert.equal(result.commands.length,8);
    assert.equal(result.commands.at(-1).op,0xee);
    assert.equal(result.boundary.offset,end);
    assert.equal(result.active,false);
    // Empty synthetic text is deliberately not certified as localized dialogue.
    assert.ok(result.localizedMessageStatus.every(m=>m.status==="invalid-localized-block"));
  });
  test("B24P dismissal "+row.id+" rejects changed operands and bounds",()=>{
    const rom=fixture(row),end=row.scriptOffset+8*24;
    assert.equal(recoverNativeDismissalSpan(rom,row,end-1,24),null);
    assert.equal(recoverNativeDismissalSpan(rom,row,end,16),null);
    rom[row.scriptOffset+24+1]=8;
    assert.equal(recoverNativeDismissalSpan(rom,row,end,24),null);
    rom[row.scriptOffset+24+1]=9;
    rom[row.scriptOffset+3*24+12]^=1;
    assert.equal(recoverNativeDismissalSpan(rom,row,end,24),null);
  });
}
