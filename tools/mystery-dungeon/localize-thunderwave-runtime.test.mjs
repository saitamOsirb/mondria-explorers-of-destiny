import test from "node:test";
import assert from "node:assert/strict";
import {localizePages,matchingSector,selectPartnerBranch,matchesMorningSector,matchesWakeSector,wakeEvidence} from "./localize-thunderwave-runtime.mjs";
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

test("B24P partner branch selects explicit cases or default, never both",()=>{
 const branch={offset:100,op:207,variable:40,speaker:1};
 const conditional=(arg,op)=>({op,arg,branch});
 const a=conditional(1,208),b=conditional(1,208),d=conditional(0,209),e=conditional(2,208);
 assert.deepEqual(selectPartnerBranch([a,b,d,e],1),[a,b]);
 assert.deepEqual(selectPartnerBranch([a,b,d,e],2),[e]);
 assert.deepEqual(selectPartnerBranch([a,b,d,e],3),[d]);
});
test("same English in an unselected partner case does not make translation ambiguous",()=>{
 const branch={offset:100,op:207,variable:40,speaker:1};
 const a={...block("A","x"),op:208,arg:1,branch,offset:124};
 const b={...block("A","y"),op:209,arg:0,branch,offset:148};
 const pages=[{text:"A"}],scopes=[{start:100,blocks:[a,b]}];
 assert.equal(localizePages(pages,scopes,"es").pages,null);
 assert.equal(localizePages(pages,scopes,"es",{partnerVariant:1}).pages[0].text,"x");
 assert.equal(localizePages(pages,scopes,"es",{partnerVariant:3}).pages[0].text,"y");
});
test("morning and wake geometry distinguish script contexts",()=>{
 const actor=(kind,xTiles,yTiles)=>({kind,position:{xTiles,yTiles}});
 assert.equal(matchesMorningSector({lives:[actor(0,31,36),actor(34,34,50)],stations:[{}]}),true);
 assert.equal(matchesMorningSector({lives:[actor(0,31,36),actor(34,34,44)],stations:[{}]}),false);
 assert.equal(matchesWakeSector({lives:[actor(0,30,29)],stations:[{}]}),true);
 const page={text:"A",mode:"thought"};
 assert.equal(localizePages([page],[{start:1,blocks:[block("A","x")]}],"es").pages,null);
 assert.equal(localizePages([page],[{start:1,blocks:[{...block("A","x"),op:51,arg:0}]}],"es").pages[0].text,"x");
});

test("regional HERO_TALK_KIND defaults restore direct thought opcodes",()=>{
 const branch={offset:100,op:207,variable:39,textType:1,speaker:0};
 const native=(en,es,op,arg,offset)=>({...block(en,es),op,arg,offset,branch:[208,209].includes(op)?branch:null});
 const scopes=[{start:76,blocks:[native("alternate one","a",208,1,124),native("alternate two","b",208,2,148),native("A","x",209,0,172),native("B","y",51,0,196),native("C","z",51,0,220),native("D","w",51,0,244)]}];
 const pages=["A","B","C","D"].map(text=>({text,mode:"thought"}));
 assert.equal(localizePages(pages,scopes,"es").pages,null);
 assert.deepEqual(localizePages(pages,scopes,"es",{heroDefaults:true}).pages,pages.map((p,i)=>({...p,text:["x","y","z","w"][i]})));
 const evidence=wakeEvidence(pages,scopes)[0];
 assert.equal(evidence.projectedCount,4);
 assert.deepEqual(evidence.records[0].matchingPages,[0]);
 assert.equal(evidence.records[0].nativeOp,209);
});
test("regional projection never accepts unrelated variables or non-hero speaker",()=>{
 const page={text:"A",mode:"thought"};
 for(const [variable,speaker] of [[40,0],[39,1]]){
  const b={...block("A","x"),op:209,arg:0,branch:{offset:100,op:207,variable,textType:1,speaker}};
  assert.equal(localizePages([page],[{start:100,blocks:[b]}],"es",{heroDefaults:true}).pages,null);
 }
});

test("retry has different Magnemite placement than first arrival",()=>{const lives=[[23,19],[27,19],[21,16],[29,16]].map(([xTiles,yTiles],i)=>({kind:[0,34,64,65][i],position:{xTiles,yTiles},scriptOffsets:[24]}));assert.equal(matchingSector({lives,stations:[{}]},"retry"),true);assert.equal(matchingSector({lives,stations:[{}]},"entry"),false);});
test("defeat requires original automatic background message",()=>{const p={text:"A",mode:"dark"};assert.equal(localizePages([p],[{start:1,blocks:[block("A","x")]}],"es").pages,null);assert.equal(localizePages([p],[{start:1,blocks:[{...block("A","x"),op:57,arg:30}]}],"es").pages[0].text,"x");});
