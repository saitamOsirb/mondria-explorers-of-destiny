import test from "node:test";
import assert from "node:assert/strict";
import {resolvePmdAnimation} from "./red-awakening.mjs";
const anim=(name,body)=>"<Anim><Name>"+name+"</Name>"+body+"</Anim>";
test("resolves multi-hop PMD aliases without fabricated frames",()=>{
 const xml=anim("Faint","<CopyOf>Sleep</CopyOf>")+anim("Sleep","<CopyOf>Idle</CopyOf>")+anim("Idle","<FrameWidth>32</FrameWidth>");
 assert.equal(resolvePmdAnimation(xml,"Faint").name,"Idle");
 assert.match(resolvePmdAnimation(xml,"Faint").entry,/<FrameWidth>32/);
});
test("distinguishes absent animations from broken aliases",()=>{
 assert.throws(()=>resolvePmdAnimation(anim("Idle",""),"Faint"),{code:"ENOENT"});
 assert.throws(()=>resolvePmdAnimation(anim("Faint","<CopyOf>Sleep</CopyOf>"),"Faint"),/Missing PMD animation Sleep/);
 assert.throws(()=>resolvePmdAnimation(anim("Idle","<CopyOf>Walk</CopyOf>")+anim("Walk","<CopyOf>Idle</CopyOf>"),"Idle"),/Cyclic/);
 assert.throws(()=>resolvePmdAnimation(anim("Idle","<CopyOf>..\/Walk</CopyOf>"),"Idle"),/Invalid/);
});
