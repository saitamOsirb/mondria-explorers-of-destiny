import test from "node:test";
import assert from "node:assert/strict";
import {findSweatEffectRow,findSweatArchive,decodeSweatSequence,renderSweatSheet,inspectSweatPoseRecords} from "./inspect-reunion-sweat.mjs";
const fixture=()=>{
 const b=Buffer.alloc(32768),pointer=(at,p)=>b.writeUInt32LE(0x08000000+p,at);
 b.write("pksdir0",16);b.writeUInt32LE(100,24);pointer(28,64);
 for(let i=0;i<100;i++){const name=i===0?"efbg000":"efob"+String(i-1).padStart(3,"0");b.write(name,1024+i*8);pointer(64+i*8,1024+i*8);pointer(68+i*8,i===2?2200:2100);}
 b.write("SIRO",2200);pointer(2204,2300);
 const root=2300;pointer(root,2400);pointer(root+4,2600);b.writeUInt32LE(12,root+8);
 pointer(root+20,5000);pointer(root+24,12000);b.writeUInt32LE(206,root+28);
 pointer(2616,2700);pointer(2700,2800);
 for(let i=0;i<5;i++){const at=2800+i*12;b[at]=[7,7,7,7,20][i];b.writeInt16LE(i<2?20:21,at+2);b.writeInt16LE(i,at+6);}
 for(const [i,a,v,w] of [[20,493,260,3124],[21,33257,260,3125]]){
  const at=3000+(i-20)*20;pointer(2400+i*4,at);b.writeInt16LE(-1,at);b.writeUInt16LE(a,at+4);b.writeUInt16LE(v,at+6);b.writeUInt16LE(w,at+8);
 }
 b.fill(0x11,5000+52*32,5000+55*32);b.set([32,128,240,0],12004);
 for(const [i,[pal,anim,loop]] of [[3,2,1],[3,3,0],[0,4,0],[11,5,1],[11,6,1]].entries()){
  const at=14000+i*36;[2,1,pal,anim,-1,0,0,0].forEach((v,j)=>b.writeInt32LE(v,at+j*4));b[at+33]=loop;
 }
 return b;
};
test("corroborates effect row and archive without US absolute addresses",()=>{
 const b=fixture();assert.equal(findSweatEffectRow(b),14072);
 assert.equal(findSweatArchive(b).root,2300);
 b[14072]=3;assert.throws(()=>findSweatEffectRow(b));
 b[2200]=0;assert.throws(()=>findSweatArchive(b));
});
test("reads five AX steps and two static 4bpp poses with transparency",()=>{
 const b=fixture(),d=decodeSweatSequence(b,2300);
 assert.equal(d.totalTicks,48);assert.deepEqual(d.frames.map(f=>f.pose),[20,20,21,21,21]);
 const img=renderSweatSheet(b,d);assert.equal(img.width,16);assert.equal(img.height,16);
 assert.deepEqual([...img.rgba.subarray(0,4)],[32,128,240,255]);
 assert.equal(img.rgba[(8*16)*4+3],0);
 assert.equal(img.rgba[(8*16+8)*4+3],255);
 b[2800]=8;assert.throws(()=>decodeSweatSequence(b,2300));
});

test("local tile index and ignored palette nibble can differ without changing AX geometry",()=>{
 const b=fixture();
 b.writeUInt16LE(0xac00|60,3008);
 const d=decodeSweatSequence(b,2300);
 assert.equal(d.parts[0].tile,60);
 assert.equal(d.parts[0].referenceTile,52);
 assert.equal(d.parts[0].raw.flags3,0xac00|60);
 b.writeUInt16LE(0x0c00|206,3008);
 assert.throws(()=>decodeSweatSequence(b,2300),/outside bank/);
});
test("unknown pose format reports both records and adjacent bounds rather than guessing",()=>{
 const b=fixture();
 const d=inspectSweatPoseRecords(b,2300);
 assert.equal(d.records[1].span,20);
 assert.deepEqual(d.records[1].words.slice(0,5),[65535,0,493,260,3124]);
 b.writeUInt16LE(0x1234,3004);
 assert.throws(()=>decodeSweatSequence(b,2300),/Unsupported EU AX pose 20:.*"records"/);
 b.writeUInt32LE(0x08000000+3006,2400+21*4);
 assert.throws(()=>decodeSweatSequence(b,2300),/Unsupported compact AX pose 20/);
});

test("B24P observed adjacent AX records differ only by auxiliary bit 11",()=>{
 const b=fixture();
 const records=[
  [19,2990,[65535,0,508,2300,15411]],
  [20,3000,[65535,0,493,2308,3124]],
  [21,3010,[65535,0,33257,2308,3125]],
  [22,3020,[65535,0,489,16623,48183,65535,0,489,22785,48183]]
 ];
 for(const [id,at,words] of records){
  b.writeUInt32LE(0x08000000+at,2400+id*4);
  words.forEach((word,i)=>b.writeUInt16LE(word,at+i*2));
 }
 const d=decodeSweatSequence(b,2300);
 assert.equal(d.totalTicks,48);
 assert.deepEqual(d.parts.map(p=>[p.id,p.raw.flags2,p.oamFlags2,p.auxBits,p.tile,p.x,p.y,p.width,p.height]),
  [[20,2308,260,4,52,4,-19,8,8],[21,2308,260,4,53,4,-23,8,16]]);
 assert.equal(inspectSweatPoseRecords(b,2300).records[1].span,10);
 const sheet=renderSweatSheet(b,d);
 assert.equal(sheet.width,16);assert.equal(sheet.height,16);
 assert.deepEqual([...sheet.rgba.subarray(0,4)],[32,128,240,255]);
 // Reject bit 10 (palette override), bit 9 and actual coordinate/flip changes.
 for(const flags of [0x0504,0x0304,0x0905,0x1904]){
  b.writeUInt16LE(flags,3006);
  assert.throws(()=>decodeSweatSequence(b,2300),/Unsupported EU AX pose 20/);
 }
});
