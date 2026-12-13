import test from "node:test";
import assert from "node:assert/strict";
import {alignMessageRows} from "./align-base-message-rows.mjs";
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
