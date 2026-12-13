import test from "node:test";
import assert from "node:assert/strict";
import {selectB24PMorningPartnerRow} from "./b24p-morning-partner-row.mjs";
const source={op:209,arg:null,text:"Store the items."};
const branch={offset:3755308,op:207,variable:40,textType:2,speaker:1};
const native=[
 {offset:3755332,op:208,arg:1,english:"Store them.",branch},
 {offset:3755356,op:208,arg:2,english:source.text,branch},
 {offset:3755380,op:209,arg:0,english:source.text,branch}
];
test("European explicit kind 2 and default kind 3 resolve to different original records",()=>{
 assert.equal(selectB24PMorningPartnerRow(source,native,2,s=>s).offset,3755356);
 assert.equal(selectB24PMorningPartnerRow(source,native,3,s=>s).offset,3755380);
 assert.equal(selectB24PMorningPartnerRow(source,native,1,s=>s),null);
});
test("do not resolve if exact text, command group or fingerprint differs",()=>{
 assert.equal(selectB24PMorningPartnerRow({...source,text:"Other"},native,2,s=>s),null);
 assert.equal(selectB24PMorningPartnerRow(source,native.slice(1),2,s=>s),null);
 assert.equal(selectB24PMorningPartnerRow(source,native.map(b=>({...b,branch:{...branch,variable:39}})),3,s=>s),null);
 assert.equal(selectB24PMorningPartnerRow(source,native.map(b=>b.arg===2?{...b,offset:3755358}:b),2,s=>s),null);
});
