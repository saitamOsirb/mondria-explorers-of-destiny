import test from "node:test";
import assert from "node:assert/strict";
import {referenceTextKey,projectNativeText,buildExactTextIndex,localizeCheckpoint} from "./localize-base-runtime.mjs";
const text=value=>({kind:"text",value});
const name={kind:"placeholder",raw:"$n0"};
const block=(offset,value,withName=true)=>({offset,translations:[{language:"en",unknownTokenCount:0,tokens:[text("Hello "),name]},{language:"es",unknownTokenCount:0,tokens:withName?[text(value+" "),name]:[text(value)]}]});
test("native tokens, formatting and exact placeholder identities",()=>{
 assert.equal(referenceTextKey(" {COLOR CYAN}Hello\n{NAME_0}{RESET} "),"Hello {NAME_0}");
 assert.equal(projectNativeText([text("Hello "),name]),"Hello {NAME_0}");
 assert.equal(projectNativeText([{kind:"placeholder",raw:"$d0"}]),null);
 const index=buildExactTextIndex([block(1,"Hola"),block(2,"Hola"),block(3,"Sin nombre",false)],"es");
 assert.equal(index.get("Hello {NAME_0}").size,1);
 assert.deepEqual(index.get("Hello {NAME_0}").get("Hola {NAME_0}"),[1,2]);
});
test("checkpoint atomicity rejects ambiguous or missing translations",()=>{
 const page={speaker:"guide",text:"Hello {NAME_0}",take:0,waitFrames:0};
 const pkg={variants:Object.fromEntries(["1","2","3"].map(v=>[v,{3:[page]}])),choices:{}};
 const ok=localizeCheckpoint(pkg,3,buildExactTextIndex([block(1,"Hola")],"es"));
 assert.equal(ok.matched,3);assert.equal(ok.package.variants["2"][3][0].text,"Hola {NAME_0}");
 const bad=localizeCheckpoint(pkg,3,buildExactTextIndex([block(1,"Hola"),block(2,"Buenas")],"es"));
 assert.equal(bad.package,null);assert.equal(bad.ambiguous.length,3);
 assert.equal(localizeCheckpoint(pkg,3,new Map()).missing.length,3);
});

test("typographic differences do not require fuzzy matching",()=>{
 assert.equal(referenceTextKey("We’re here. “Hello!”"),referenceTextKey("We're here. \"Hello!\""));
 assert.notEqual(referenceTextKey("Hello there"),referenceTextKey("Hello here"));
});

test("variant-specific native records take precedence over ambiguous text",()=>{
 const page={speaker:"guide",text:"Store the items.",take:1,waitFrames:0,source:{scope:"morning-hero",row:35}};
 const pkg={variants:Object.fromEntries(["1","2","3"].map(v=>[v,{8:[page]}])),choices:{}};
 const index=new Map([["Store the items.",new Map([["Uno",[1]],["Dos",[2]]])]]);
 const ordered=new Map([["morning-hero:1",new Map([[35,"Uno"]])],["morning-hero:2",new Map([[35,"Dos"]])],["morning-hero:3",new Map([[35,"Uno"]])]]);
 const result=localizeCheckpoint(pkg,8,index,ordered);
 assert.equal(result.matched,3);
 assert.equal(result.package.variants["2"][8][0].text,"Dos");
 assert.equal(result.package.variants["3"][8][0].text,"Uno");
});
