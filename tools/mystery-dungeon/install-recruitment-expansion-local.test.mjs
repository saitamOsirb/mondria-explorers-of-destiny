import test from "node:test";
import assert from "node:assert/strict";
import {discoverFiles,verifyManifest,PROFILES,XML_HASHES} from "./install-recruitment-expansion-local.mjs";
import {REVISION} from "./install-wigglytuff-local.mjs";

function fakeDirectories(){
 return Object.entries(PROFILES).flatMap(([id,ms])=>{
  const dir=id.padStart(4,"0");
  return ["AnimData.xml",...ms.flatMap(([m])=>[m+"-Anim.png",m+"-Shadow.png"]),"credits.txt"].map(n=>({type:"file",path:"sprite/"+dir+"/"+n,sha:n==="AnimData.xml"?XML_HASHES[id]:"a".repeat(40),size:100}));
 });
}
function provider(rows){
 return async url=>{
  assert.ok(url.endsWith("?ref="+REVISION));
  return {ok:true,json:async()=>rows.filter(row=>url.includes("/"+row.path.split("/")[1]+"?"))};
 };
}
test("expanded recruitment requires every pinned motion, credit and XML identity",async()=>{
 const rows=fakeDirectories();
 const files=await discoverFiles(provider(rows));
 assert.equal(Object.keys(PROFILES).length,13);
 assert.equal(files.length,139);
 assert.deepEqual(verifyManifest(files),files);
 await assert.rejects(discoverFiles(provider(rows.slice(1))),/Missing or oversized/);
 await assert.rejects(discoverFiles(provider(rows.map((row,i)=>i===0?{...row,sha:"b".repeat(40)}:row))),/Unexpected XML revision/);
 assert.throws(()=>verifyManifest(files.slice(1)),/Incomplete pinned recruitment manifest/);
 assert.throws(()=>verifyManifest(files.map((row,i)=>i===0?[row[0],"../escape",row[2]]:row)),/Invalid pinned blob/);
});
