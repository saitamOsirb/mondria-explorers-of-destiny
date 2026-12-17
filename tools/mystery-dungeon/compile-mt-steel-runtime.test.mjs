import test from "node:test";
import assert from "node:assert/strict";
import {extractSteelPages,extractSteelPrelude,compileMtSteel} from "./compile-mt-steel-runtime.mjs";
const sample=`    WAIT(15),
    MSG_VAR(2, PARTNER_TALK_KIND, 1),
    VARIANT(/* == */  1, _("a")),
    VARIANT(/* == */  1, _("b")),
    VARIANT_DEFAULT(_("c")),
    VARIANT_DEFAULT(_("d")),
    TEXTBOX_CLEAR,
    WAIT(30),
    MSG_NPC(-1, _("e")),`;
test("select partner branch and preserve wait order",()=>{
 assert.deepEqual(extractSteelPages(sample,1).map(p=>[p.text,p.speakerSlot,p.waitFrames]),[["a",1,15],["b",1,0],["e",-1,30]]);
 for(const v of [2,3])assert.deepEqual(extractSteelPages(sample,v).map(p=>p.text),["c","d","e"]);
});
test("reject unsupported dialogue and missing stations",()=>{
 assert.throws(()=>extractSteelPages('MSG_QUIET(0, _("x"))',1));
 assert.throws(()=>extractSteelPages(sample,4));
 assert.throws(()=>compileMtSteel("",""));
});

// Exercise the compiler contract against both actual consumers, not just synthetic opcodes.
test("Mt. Steel consumers accept the pinned story reference emitted by the compiler",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {PMD_RED_COMMIT}=await import("./pmd-red-story-reference.mjs");
 for(const path of ["../../client/game/src/lobby/account-mt-steel-arrival.ts","../../client/public/dungeon/awakening/tiny-woods.html","./red-tiny-woods.html"]){
  const source=await readFile(new URL(path,import.meta.url),"utf8");
  assert.ok(source.includes('sourceCommit!=="'+PMD_RED_COMMIT+'"'),path);
 }
});

test("prelude preserves original message modes, waits and cue positions",()=>{
 const pages=extractSteelPrelude('WAIT(15),\nFANFARE_PLAY2(468),\nWAIT(10),\nMSG_QUIET(0, _("a")),\nMSG_NPC(2, _("b")),\nMSG_ON_BG_AUTO(30, _("c")),');
 assert.deepEqual(pages.map(p=>[p.speakerSlot,p.mode,p.waitFrames,p.cues]),[[0,"thought",25,[{id:468,at:15}]],[2,"dialogue",0,[]],[-1,"dark",0,[]]]);
 assert.throws(()=>extractSteelPrelude('MSG_VAR(2, PARTNER_TALK_KIND, 1)'));
});

test("return choice variants retain native case 3 and independent choice labels",async()=>{
 const {readSteelReturnSegment}=await import("./compile-mt-steel-runtime.mjs");
 const code='MSG_VAR(2, PARTNER_TALK_KIND, 1),\nVARIANT(/* == */ 1, _("a")),\nVARIANT(/* == */ 3, _("c")),\nVARIANT_DEFAULT(_("b")),\nCHOICE(/* label */ 27, _("yes")),\nCHOICE(/* label */ 28, _("no")),';
 assert.equal(readSteelReturnSegment(code,3).pages[0].text,"c");
 assert.deepEqual(readSteelReturnSegment(code,2).choices.map(c=>c.target),[27,28]);
});

test("boss dialogue compiler rejects a missing native cutscene",async()=>{
 const {compileSteelBossDialogue}=await import("./compile-mt-steel-runtime.mjs");
 assert.throws(()=>compileSteelBossDialogue("",""),/Missing boss cutscene/);
});

test("follow-up compiler requires the native morning and Wigglytuff station",async()=>{
 const {compileSteelFollowup}=await import("./compile-mt-steel-runtime.mjs");
 assert.throws(()=>compileSteelFollowup("","",""),/Missing s_gs9_g29/);
});

test("entry and summit dialogue retain source fanfare order across partner variants",()=>{
 const script='WAIT(10),\nFANFARE_PLAY2(466),\nWAIT(5),\nFANFARE_PLAY2(470),\nMSG_VAR(2, PARTNER_TALK_KIND, 1),\nVARIANT(/* == */ 1, _("a")),\nVARIANT_DEFAULT(_("b")),\nWAIT(2),\nMSG_NPC(2, _("c")),';
 for(const v of [1,2,3]){
  const pages=extractSteelPages(script,v);
  assert.equal(pages.length,2);
  assert.deepEqual(pages[0].cues,[{id:466,at:10},{id:470,at:15}]);
  assert.equal(pages[0].waitFrames,15);
  assert.equal(pages[0].text,v===1?"a":"b");
  assert.deepEqual(pages[1].cues,[]);
  assert.equal(pages[1].waitFrames,2);
 }
});
