import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {awakeningFrame,supportsAwakeningTimeline,FRAME_MS,EXIT_LINKS,samplePath} from "../public/dungeon-runtime/awakening-timeline.mjs";

const root=new URL("../public/dungeon/awakening/",import.meta.url);
const quiz=JSON.parse(await readFile(new URL("quiz.json",root),"utf8"));
const html=await readFile(new URL("index.html",root));
const manifest=JSON.parse(await readFile(new URL("manifest.json",root),"utf8"));

test("the actual served awakening package uses the production timeline",()=>{
 assert.ok(supportsAwakeningTimeline(quiz));
 assert.ok(html.toString().includes('from "../../dungeon-runtime/awakening-timeline.mjs"'));
 assert.ok(html.toString().includes("if(transitioning&&state.done&&!introSent)completeIntro()"));
 assert.deepEqual(manifest.files["index.html"],{bytes:html.length,sha256:createHash("sha256").update(html).digest("hex")});
});

test("script waits precede messages and hero turns in the documented order",()=>{
 assert.equal(awakeningFrame(quiz,0,99*FRAME_MS).blocked,true);
 assert.equal(awakeningFrame(quiz,0,101*FRAME_MS).blocked,false);
 assert.equal(awakeningFrame(quiz,12,0).actors.hero.row,2);
 assert.equal(awakeningFrame(quiz,12,25*FRAME_MS).actors.hero.row,6);
 assert.equal(awakeningFrame(quiz,12,50*FRAME_MS).actors.hero.row,2);
 assert.deepEqual(awakeningFrame(quiz,12,50*FRAME_MS).cues.map(e=>e.id),[468,468,468]);
 assert.equal(awakeningFrame(quiz,12,103*FRAME_MS).blocked,false);
});

test("Butterfree arrives on the original link path before the next message",()=>{
 const start=awakeningFrame(quiz,27,0);
 assert.deepEqual({x:start.actors.butterfree.x,y:start.actors.butterfree.y},quiz.butterfreePath[0]);
 assert.equal(start.actors.butterfree.walking,true);
 assert.equal(start.blocked,true);
 const done=awakeningFrame(quiz,27,10000);
 assert.deepEqual({x:done.actors.butterfree.x,y:done.actors.butterfree.y},quiz.butterfreePath.at(-1));
 assert.equal(done.blocked,false);
 assert.equal(awakeningFrame(quiz,28,0).actors.butterfree.walking,false);
});

test("the exit waits for both actors, traversing GS178 links 8-13",()=>{
 assert.equal(awakeningFrame(quiz,37,0,true).done,false);
 assert.equal(awakeningFrame(quiz,37,1000,true).blocked,true);
 const done=awakeningFrame(quiz,37,10000,true);
 assert.equal(done.done,true);
 for(const role of ["hero","partner"]){
  assert.deepEqual({x:done.actors[role].x,y:done.actors[role].y},EXIT_LINKS[role].at(-1));
  assert.equal(done.actors[role].walking,false);
 }
});

test("a different message layout does not receive hard-coded cue indices",()=>{
 const other={...quiz,awakening:quiz.awakening.slice(1)};
 assert.equal(supportsAwakeningTimeline(other),false);
 assert.deepEqual(awakeningFrame(other,27,100),{blocked:false,done:false,cues:[],actors:{}});
});
