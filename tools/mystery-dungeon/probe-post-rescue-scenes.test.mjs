import test from "node:test";
import assert from "node:assert/strict";
import {POST_RESCUE_TARGETS,postRescueProbe,summarizeCommands} from "./probe-post-rescue-scenes.mjs";
test("post-rescue probe retains verified base IDs and separates reunion candidates",()=>{
 assert.deepEqual(POST_RESCUE_TARGETS.map(t=>[t.referenceMap,t.nativeMaps,t.groups]),[
  [178,[183],[3]],[9,[10],[17,18,20]],[12,[13],[2,3]]]);
 assert.throws(()=>postRescueProbe(Buffer.alloc(32),{scriptMapTable:{commandStride:16}}),/Unverified/);
 const result=postRescueProbe(Buffer.alloc(32),{scriptMapTable:{profile:"B24P-split-town-and-base",commandStride:24,offset:0,bindings:[]}});
 assert.equal(result.active,false);
 assert.equal(result.scenes.length,3);
 assert.ok(result.scenes.every(s=>s.status==="out-of-range"));
});
test("command report only exposes structural fields, not embedded text or bytes",()=>{
 const c={offset:0,op:0xdb,argByte:0,argShort:15,arg1:0,arg2:0,rawHex:"private",preview:"private"};
 assert.deepEqual(summarizeCommands(Buffer.alloc(24),[c]),[{offset:0,opcode:0xdb,argByte:0,argShort:15,arg1:0,arg2:0}]);
});
