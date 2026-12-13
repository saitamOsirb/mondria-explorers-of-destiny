import test from "node:test";
import assert from "node:assert/strict";
import {localizePages,matchingSector} from "./localize-thunderwave-runtime.mjs";
const text=value=>({kind:"text",value});
const block=(en,es,arg=2)=>({op:52,arg,translations:[{language:"en",unknownTokenCount:0,tokens:[text(en)]},{language:"es",unknownTokenCount:0,tokens:[text(es)]}]});
const page=(text,speakerSlot=2)=>({text,speakerSlot});
test("same actor script, order and speaker are required",()=>{
 const pages=[page("A"),page("B")];
 assert.equal(localizePages(pages,[{start:1,blocks:[block("B","y"),block("A","x")]}],"es").pages,null);
 assert.equal(localizePages(pages,[{start:1,blocks:[block("A","x",3),block("B","y")]}],"es").pages,null);
 assert.deepEqual(localizePages(pages,[{start:1,blocks:[block("A","x"),block("B","y")]}],"es").pages,[page("x"),page("y")]);
});
test("ambiguous translations are never selected arbitrarily",()=>{
 const scopes=[{start:1,blocks:[block("A","x")]},{start:2,blocks:[block("A","z")]}];
 assert.equal(localizePages([page("A")],scopes,"es").pages,null);
 assert.equal(localizePages([page("A")],[scopes[0],scopes[0]],"es").distinct,1);
});
test("floor argument is retained as a runtime placeholder",()=>{
 const b=block("B","P");for(const t of b.translations)t.tokens.push({kind:"placeholder",raw:"$d0"});
 assert.equal(localizePages([page("B{VALUE_0}")],[{start:1,blocks:[b]}],"es").pages[0].text,"P{VALUE_0}");
});
test("entry fingerprint requires both dynamic actors and four positions",()=>{
 const lives=[[23,19],[27,19],[23,16],[27,16]].map(([xTiles,yTiles],i)=>({kind:[0,34,64,65][i],position:{xTiles,yTiles},scriptOffsets:[24]}));
 const sector={lives,stations:[{}]};
 assert.equal(matchingSector(sector,"entry"),true);
 assert.equal(matchingSector(sector,"rescue"),false);
});
