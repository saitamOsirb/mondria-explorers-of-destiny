import test from "node:test";
import assert from "node:assert/strict";
import {auditPostRescueLinks} from "./ground-post-rescue-links.mjs";
const scene={label:"reunion",nativeMapId:183,groups:[{group:3,sectors:[{sector:0,actors:[{kind:53,slots:[{role:"initialization",scriptOffset:100,commands:[
 {offset:100,opcode:0x95,arg1:14},{offset:124,opcode:0x6b,arg1:14},{offset:148,opcode:0x6b,arg1:99}
]}]}]}]}]};
const link={index:14,position:{xTiles:52,yTiles:21,xFlags:0,yFlags:6,x:416,y:null},widthRaw:1,heightRaw:1,ret:2,flags:1};
test("reunion link references preserve dynamic axes and distinguish missing IDs",()=>{
 const result=auditPostRescueLinks({linkStatus:"contiguous-link-table-candidate",links:[link]},scene);
 assert.equal(result.references.length,3);
 assert.equal(result.references[0].matchesReference,true);
 assert.equal(result.references[0].status,"reference-matched-link-candidate");
 assert.deepEqual(result.references[1].axes,{x:{mode:"fixed",pixel:416,flagsRaw:0},y:{mode:"current-axis",pixel:null,flagsRaw:6}});
 assert.equal(result.references[2].status,"unresolved-link");
 assert.ok(result.references.every(r=>!r.active));
});
test("unbounded link table or changed regional flags never establishes a matching destination",()=>{
 assert.equal(auditPostRescueLinks({linkStatus:"unknown-link-bound",links:[link]},scene).references[0].status,"unresolved-link");
 const changed={...link,position:{...link.position,yFlags:2}};
 assert.equal(auditPostRescueLinks({linkStatus:"contiguous-link-table-candidate",links:[changed]},scene).references[0].status,"regional-link-difference");
});
