import test from "node:test";
import assert from "node:assert/strict";
import {inspectReunionGraphicBinding} from "./export-reunion-map.mjs";
function fixture(){
 const rom=Buffer.alloc(8192),conversion={status:"verified-conversion-pattern",offset:0},profile={tableOffset:3000};
 rom.writeInt16LE(2,183*12+4);
 const names=["D01P01","D01P01c","D01P01m"],archive=new Map(names.map(n=>[n,{}]));
 for(const [i,name] of names.entries()){
  rom.write(name+"\0",4000+i*32,"ascii");
  rom.writeUInt32LE(0x08000000+4000+i*32,3000+2*28+i*4);
 }
 return {rom,conversion,profile,archive};
}
const run=f=>inspectReunionGraphicBinding(f.rom,f.conversion,f.profile,f.archive);
test("reunion binding reads native file ID, not script ID",()=>{
 const r=run(fixture());assert.equal(r.status,"corroborated-reunion-resource-row");
 assert.equal(r.row.fileId,2);assert.equal(r.mapTableOffset,3056);assert.equal(r.active,false);
});
test("reunion binding refuses unverified table or incorrect graphics",()=>{
 for(const [mutate,reason] of [
  [f=>f.conversion.status="candidate","unverified-table-prefix"],
  [f=>f.rom.writeInt16LE(-1,183*12+4),"no-static-file-index"],
  [f=>f.rom.writeUInt32LE(1,3056),"invalid-resource-pointer"],
  [f=>f.archive.delete("D01P01"),"missing-native-resource"],
  [f=>f.rom.writeUInt32LE(0x08000000+4032,3056),"reference-resource-mismatch"]
 ]){const f=fixture();mutate(f);assert.equal(run(f).reason,reason);}
});
