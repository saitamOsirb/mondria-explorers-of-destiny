import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import {
  findRedMonsterFiles, findRedMonsterData, selectMonsterRecords,
  decodeRedPose, decodeRedWalk, indexRedPoseBounds, encodeRedActorSheet, parseRedActorArgs,
} from "./extract-red-actors.mjs";

const PTR=x=>0x08000000+x;
const ptr=(b,at,to)=>b.writeUInt32LE(PTR(to),at);

test("423-record catalog distinguishes the National Dex from the ROM monster index",()=>{
  const catalog=JSON.parse(readFileSync(new URL("./monster-pose-catalog.json",import.meta.url)));
  assert.equal(catalog.length,423);
  assert.deepEqual(catalog[303],{index:304,name:"pelipper",poses:229});
  assert.deepEqual(catalog[251],{index:252,name:"skarmory",poses:192});
});

test("verified monster tables identify Pelipper and Skarmory instead of unrelated ROM indexes",()=>{
  const b=Buffer.alloc(33554432), files=0x510018, records=0x357B98;
  b.write("SIRO",0x10000);
  for(const i of [1,2,3,10,12,25,81,133,252,304]) ptr(b,files+(i-1)*8+4,0x10000);
  ptr(b,files+496*8+4,0x20000);
  for(const [i,dex] of [[1,1],[2,2],[3,3],[10,10],[12,12],[25,25],
    [81,81],[133,133],[252,227],[304,279]]) {
    b.writeUInt16LE(dex,records+i*0x48+0x3c);
    b[records+i*0x48+8]=3;
  }
  assert.equal(findRedMonsterFiles(b),files);
  assert.equal(findRedMonsterData(b),records);
  const selection=selectMonsterRecords(b,records,[279,12,227]);
  assert.deepEqual(selection.map(x=>[x.dex,x.index,x.name]),
    [[12,12,"butterfree"],[227,252,"skarmory"],[279,304,"pelipper"]]);
});

function actorFixture(){
  const b=Buffer.alloc(4096);
  b.write("SIRO",0x600);
  ptr(b,0x604,0x700);ptr(b,0x700,0x100);ptr(b,0x704,0x800);
  b.writeUInt32LE(1,0x708);ptr(b,0x70c,0x300);
  ptr(b,0x100,0x200);
  b.writeInt16LE(0,0x200);
  b.writeUInt16LE(512,0x204); // 8x8 OAM, y zero
  b.writeUInt16LE(256,0x206); // x zero
  b.writeInt16LE(-1,0x20a);b.writeUInt16LE(0xffff,0x20c);
  ptr(b,0x300,0x400);ptr(b,0x400,0x500);
  b.writeUInt32LE(32,0x404);b.fill(0x11,0x500,0x520);
  ptr(b,0x800,0x900);
  for(let dir=0;dir<8;dir++)ptr(b,0x900+dir*4,0xa00);
  b[0xa00]=5;b.writeUInt16LE(0,0xa02);
  b[0xb04]=203;b[0xb05]=35;b[0xb06]=80;
  return b;
}

test("raw 4bpp fragments and native Walk ticks render as client-compatible 8-direction PNG",()=>{
  const b=actorFixture();
  const pose=decodeRedPose(b,0x100,0x300,0,0);
  assert.equal(pose.parts.length,1);
  assert.equal(pose.parts[0].width,8);
  const actor=decodeRedWalk(b,0x600,1,0xb00,0);
  assert.deepEqual(actor.directions.map(d=>d[0].ticks),Array(8).fill(5));
  const walk=encodeRedActorSheet(actor,"Walk");
  assert.equal(walk.frameWidth,40);
  assert.equal(walk.frameHeight,40);
  assert.equal(walk.png.readUInt32BE(16),40);
  assert.equal(walk.png.readUInt32BE(20),320);
  const idat=walk.png.indexOf("IDAT",30,"ascii");
  const packed=walk.png.readUInt32BE(idat-4);
  const pixels=inflateSync(walk.png.subarray(idat+4,idat+4+packed));
  const rgbaAt=(x,y)=>[...pixels.subarray(y*(1+40*4)+1+x*4,
    y*(1+40*4)+1+x*4+4)];
  assert.deepEqual(rgbaAt(16,16),[203,35,80,255]);
  assert.deepEqual(rgbaAt(0,0),[0,0,0,0]);
  assert.deepEqual(walk.durations,[5]);
  assert.deepEqual(encodeRedActorSheet(actor,"Idle").durations,[60]);
});


test("B24P packed AX poses are delimited by the NEXT pose pointer, not 0xFFFF",()=>{
  const b=actorFixture();
  // Pose 0 at 0x200 consists of ONE 10-byte OAM record. The next pose
  // immediately follows at 0x20a: there is NO explicit per-pose sentinel.
  ptr(b,0x104,0x20a);
  b.writeInt16LE(0,0x20a);
  b.writeUInt16LE(0,0x20c); // ax_pose marker (normal record)
  b.writeUInt16LE(512,0x20e);
  b.writeUInt16LE(256,0x210);
  b.writeUInt16LE(0,0x212);
  // Pose 1 is followed immediately by another valid pose at 0x214.
  ptr(b,0x108,0x214);
  b.writeInt16LE(0,0x214);
  b.writeUInt16LE(0,0x216);
  b.writeUInt16LE(512,0x218);
  b.writeUInt16LE(256,0x21a);
  b.writeUInt16LE(0,0x21c);
  // Walk references poses 0 and 1 in a shared sequence.
  b[0xa00]=5;b.writeInt16LE(0,0xa02);
  b[0xa0c]=4;b.writeInt16LE(1,0xa0e);
  b[0xa18]=0;
  const bounds=indexRedPoseBounds(b,0x100,3);
  assert.deepEqual(bounds.addresses,[0x200,0x20a,0x214]);
  assert.equal(bounds.ends.get(0x200),0x20a);
  assert.equal(bounds.ends.get(0x20a),0x214);
  const pose=decodeRedPose(b,0x100,0x300,0,0,new Map(),0x20a);
  assert.equal(pose.parts.length,1);
  assert.equal(pose.bytes.length,32);
  assert.throws(()=>decodeRedPose(b,0x100,0x300,0,0,new Map(),0x20b),
    /Unaligned pose boundary/);
  const actor=decodeRedWalk(b,0x600,3,0xb00,0);
  assert.equal(actor.poses.size,2);
  assert.deepEqual(actor.directions[0].map(x=>[x.pose,x.ticks]),[[0,5],[1,4]]);
  const sheet=encodeRedActorSheet(actor,"Walk");
  assert.equal(sheet.frames,2);
  assert.equal(sheet.png.readUInt32BE(16),80);
  assert.equal(sheet.png.readUInt32BE(20),320);
  // A second short pose must have been rendered rather than merged into pose 0.
  assert.deepEqual(sheet.durations,[5,4]);
});

test("indexed pose boundaries use the nearest higher address despite shared pointers",()=>{
  const b=Buffer.alloc(128);
  ptr(b,0,64);ptr(b,4,64);ptr(b,8,90);ptr(b,12,74);
  const bounds=indexRedPoseBounds(b,0,4);
  assert.deepEqual(bounds.addresses,[64,64,90,74]);
  assert.equal(bounds.ends.get(64),74);
  assert.equal(bounds.ends.get(74),90);
  assert.equal(bounds.ends.get(90),null);
});

test("actor CLI validates ROM path, flags and Dex species selection",()=>{
  assert.throws(()=>parseRedActorArgs([]),/Missing --rom/);
  assert.throws(()=>parseRedActorArgs(["--rom","game.gba","--unknown"]),/Unknown/);
  const args=parseRedActorArgs(["--rom","game.gba","--species","10,12,279","--install"]);
  assert.deepEqual(args.species,[10,12,279]);
  assert.equal(args.install,true);
  assert.equal(parseRedActorArgs(["--rom","game.gba","--all"]).species,"all");
  assert.equal(parseRedActorArgs(["--rom","game.gba","--diagnose","--species","10"]).diagnose,true);
});
