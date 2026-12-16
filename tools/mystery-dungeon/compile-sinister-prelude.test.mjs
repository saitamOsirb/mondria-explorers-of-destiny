import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {readPreludePages,compileSinisterPrelude} from "./compile-sinister-prelude.mjs";
import {storyReferencePath,assertStoryReference} from "./pmd-red-story-reference.mjs";

test("prelude preserves multi-page variants, cue order and native music boundaries",()=>{
 const source=[
 'MSG_VAR(2, PARTNER_TALK_KIND, 1),',
 'VARIANT(/* == */  1, _("first")),',
 'VARIANT(/* == */  3, _("third")),',
 'VARIANT_DEFAULT(_("default one")),',
 'VARIANT_DEFAULT(_("default two")),',
 'WAIT(10),','BGM_SWITCH(MUS_THERES_TROUBLE),','FANFARE_PLAY2(473),',
 'MSG_NPC(2, _("challenge")),','BGM_FADEOUT(60),',
 'ALERT_CUE(10),','MSG_NPC(1, _("finish")),'
 ].join("\n");
 const side=["overheard one","overheard two"];
 const p=readPreludePages(source,2,30,side);
 assert.deepEqual(p.map(x=>x.text),["default one","default two","challenge",...side,"finish"]);
 assert.deepEqual(p.map(x=>x.take),[710,710,711,713,713,712]);
 assert.deepEqual(p[2].cues,[{id:473,at:10}]);
 assert.equal(p[2].musicStep,29);
 assert.equal(readPreludePages(source,1,30,side)[0].text,"first");
 assert.equal(readPreludePages(source,3,30,side)[0].text,"third");
 assert.throws(()=>readPreludePages(source,1,30,[]),/side track/);
 assert.throws(()=>readPreludePages('MSG_UNKNOWN(1, _("no"))',1,31),/Unsupported/);
});
test("pinned chapter contains five checkpoints and the original partner branches",async t=>{
 const checkout=storyReferencePath();
 let inputs;
 try{inputs=await Promise.all(["ground_data_b01p02a_station.h","ground_data_b01p01a_station.h","ground_event_data.h"].map(n=>readFile(join(checkout,"src/data/ground",n),"utf8")));}
 catch(error){if(error.code==="ENOENT"){t.skip("Local pinned source not installed");return;}throw error;}
 assertStoryReference(checkout);
 const data=compileSinisterPrelude(...inputs);
 assert.deepEqual(Object.keys(data.steps),["0","2","3","4","5"]);
 assert.deepEqual(Object.values(data.steps[3].variants).map(p=>p.length),[34,34,34]);
 assert.deepEqual(Object.values(data.steps[5].variants).map(p=>p.length),[28,29,29]);
 for(const step of Object.values(data.steps))for(const pages of Object.values(step.variants))for(const page of pages){
  assert.ok(page.waitFrames>=0&&page.waitFrames<=600);
  assert.ok(page.cues.every(c=>c.at<=page.waitFrames));
 }
 assert.throws(()=>compileSinisterPrelude(inputs[0],inputs[1],inputs[2].replace("JUMPIF(JUDGE_GE, CLEAR_COUNT, 3, /* to label */ 0)","INVALID_CLEAR_GATE")),/Unexpected native prelude sequence/);
});
