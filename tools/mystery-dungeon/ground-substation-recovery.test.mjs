import test from "node:test";
import assert from "node:assert/strict";
import {recoverB24PSubstation,verifyB24PMap221} from "./ground-substation-recovery.mjs";

function fixture(){
  const rom=Buffer.alloc(5652740);
  rom.write("B24P",0xac,"ascii");
  const start=5587848,refOffset=5588632;
  const ref={scriptOffset:start,refOffset,type:7};
  const context={map:221,group:1,sector:0,header:5603360,stride:24};
  const records=[
    [0x47],[0x23,1],[0x26,1],[0x08,0,0,221],
    [0x39,0,30,0,0,0x0855464c,0x001e000d,0x003a002b],
    [0x39,0,30,0,0,0x08554550,0x0058002b,0x00ba008b],
    [0x30],[0xdb,0,1],[0x25,1],[0x0c,0,-1],[0x44,0,0,10],
    [0x22,1,30],[0xe3,0,3],[0x28,1,2,60,16777215],[0xdb,0,1],
    [0x28,1],[0x23,1],[0x25,1],[0xef]
  ];
  for(const [i,[op,b=0,h=0,a=0,d=0,p=0,w1=0,w2=0]] of records.entries()){
    const at=start+i*24;
    rom[at]=op;rom[at+1]=b;rom.writeInt16LE(h,at+2);
    rom.writeInt32LE(a,at+4);rom.writeInt32LE(d,at+8);
    [p,w1,w2].forEach((v,j)=>rom.writeUInt32LE(v,at+12+j*4));
    if(op===0x39){
      const base=p-0x08000000;
      const offsets=[0,w1&65535,w1>>>16,w2&65535,w2>>>16];
      for(let j=0;j<5;j++){
        const from=base+offsets[j],to=j<4?base+offsets[j+1]-1:from+2;
        rom.fill(65,from,to);rom[to]=0;
      }
    }
  }
  const table={profile:"B24P-split-town-and-base",offset:2603716,commandStride:24};
  const headers=[5513204,5523580,5533496,5538560,5554112,5554784,5559704,5566744,
    5574464,5582560,5587744,5603360,5606056,5609472,5611244,5640784,5642268,
    5644036,5645932,5649052,5649052,5649052,5649052,5649052,5650772,5652048,
    5652728,5652728,5652728,5652728,5652728];
  headers.forEach((v,i)=>rom.writeUInt32LE(0x08000000+v,table.offset+(210+i)*4));
  const header={headerOffset:5603360,groups:[0,1].map(group=>({group,sectors:[{sector:0,stations:[ref]}]}))};
  return {rom,ref,context,table,header};
}
test("Western Cave fingerprint ends before multilingual strings",()=>{
  const {rom,ref,context}=fixture();
  const r=recoverB24PSubstation(rom,ref,context);
  assert.equal(r?.status,"bounded");
  assert.equal(r.commands.length,19);
  assert.equal(r.boundaryOffset,5588304);
  assert.equal(r.commands.at(-1).op,0xef);
  assert.ok(r.localizedMessageStatus.every(m=>m.status==="validated-five-language-block"));
  assert.equal(r.active,false);
});
test("altered cinematic operands, pointers and identities fail closed",()=>{
  const {rom,ref,context}=fixture();
  assert.equal(recoverB24PSubstation(rom,ref,{...context,group:2}),null);
  assert.equal(recoverB24PSubstation(rom,{...ref,refOffset:ref.refOffset+4},context),null);
  rom[ref.scriptOffset+3*24+4]^=1;
  assert.equal(recoverB24PSubstation(rom,ref,context),null);
  rom[ref.scriptOffset+3*24+4]^=1;
  rom[ref.scriptOffset+4*24+12]^=1;
  assert.equal(recoverB24PSubstation(rom,ref,context),null);
});
test("targeted map 221 requires intact observed table neighborhood",()=>{
  const {rom,ref,context,table,header}=fixture();
  const r=recoverB24PSubstation(rom,ref,context);
  assert.equal(verifyB24PMap221(rom,table,header,r),true);
  rom[table.offset+220*4]^=1;
  assert.equal(verifyB24PMap221(rom,table,header,r),false);
  rom[table.offset+220*4]^=1;
  assert.equal(verifyB24PMap221(rom,table,{...header,groups:[]},r),false);
});
test("localized decoding is separate from exact structural recovery",()=>{
  const {rom,ref,context,table,header}=fixture();
  rom[5588304]=0;
  const r=recoverB24PSubstation(rom,ref,context);
  assert.equal(r?.commands.length,19);
  assert.ok(r.localizedMessageStatus.some(m=>m.status==="invalid-localized-block"));
  assert.equal(verifyB24PMap221(rom,table,header,r),false);
});
