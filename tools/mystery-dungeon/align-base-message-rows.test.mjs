import test from "node:test";
import assert from "node:assert/strict";
import {alignMessageRows,projectRegionalHeroDefaults,branchLocalMessageMatches} from "./align-base-message-rows.mjs";
const row=(text,op=52,arg=1)=>({text,op,arg});
const native=(text,op=52,arg=1)=>({english:text,op,arg});
const key=s=>s?.trim()??null;
test("same text distinguished by order and branch",()=>{
 const a=[row("A"),row("Yes",208,1),row("Yes",208,2),row("B")];
 const b=[native("A"),native("Yes",208,1),native("Other",208,3),native("Yes",208,2),native("B")];
 const r=alignMessageRows(a,b,key);
 assert.equal(r.matches.size,4);assert.equal(r.matches.get(2).record,b[3]);
});
test("unresolved optimal alignment is rejected",()=>{
 const r=alignMessageRows([row("A"),row("Yes"),row("B")],[native("A"),native("Yes"),native("Yes"),native("B")],key);
 assert.equal(r.matches.size,2);assert.equal(r.matches.has(1),false);
});
test("regional letter requires full structural and text anchors",()=>{
 const a=[row("Start"),...Array.from({length:7},(_,i)=>row("Line "+i,53,null)),row("End")];
 const b=a.map(x=>native(x.text,x.op,x.arg));b[1].english="Regional start";b[7].english="Regional end";
 assert.equal(alignMessageRows(a,b,key).matches.get(1).method,"regional-letter-structure");
 b[0].english="Different opening";
 assert.equal(alignMessageRows(a,b,key).matches.has(1),false);
});

test("regional hero default projects only verified hero variable groups",()=>{
 const a={offset:0,op:207,variable:39,textType:1,speaker:0};
 const rows=[{offset:24,op:208,arg:1,english:"Hello",branch:a},{offset:48,op:209,arg:0,english:"Hello",branch:a},{offset:72,op:52,arg:1,english:"Next"}];
 const result=projectRegionalHeroDefaults(rows);
 assert.equal(result.projected.length,2);
 assert.equal(result.projected[0].offset,48);
 assert.equal(result.projected[0].op,51);
 assert.equal(result.projected[0].arg,0);
 assert.equal(result.projected[0].alternatives.length,2);
 const other=rows.map(x=>x.branch?{...x,branch:{...a,variable:40}}:x);
 assert.equal(projectRegionalHeroDefaults(other).projected.length,3);
});
test("conditional branch-local order requires complete exact branch and anchored group",()=>{
 const a=[{op:208,arg:1,text:"Hello",group:0},{op:209,arg:null,text:"Yes",group:0},{op:209,arg:null,text:"Yes",group:0}];
 const b=a.map((x,i)=>({...x,english:x.text,offset:24*(i+1),branch:{offset:0}}));
 const initial=new Map([[0,{record:b[0],method:"ordered-exact"}]]);
 assert.equal(branchLocalMessageMatches(a,b,x=>x,initial).get(1).record.offset,48);
 assert.equal(branchLocalMessageMatches(a,[...b,{...b[2],offset:96}],x=>x,initial).size,1);
});
