import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {awakeningFrame,supportsAwakeningTimeline,FRAME_MS,EXIT_LINKS,EXIT_LEAD_MS,EXIT_PARTNER_DELAY_MS,samplePath,butterfreeDistressRow} from "../public/dungeon-runtime/awakening-timeline.mjs";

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

test("Butterfree distress follows the reference 30-tick direction cycle",()=>{
 for(const [tick,row] of [[0,6],[29,6],[30,0],[60,2],[90,0],[120,6]])
  assert.equal(butterfreeDistressRow(tick*FRAME_MS),row);
 assert.equal(butterfreeDistressRow(NaN),6);
});
test("arrival endpoint is retained across subsequent dialogue and exit",()=>{
 const other={...quiz,wakeActors:{...quiz.wakeActors,butterfree:{x:0,y:0,row:0}}};
 for(const [step,finished] of [[28,false],[37,false],[37,true]]){
  const {x,y}=awakeningFrame(other,step,100,finished).actors.butterfree;
  assert.deepEqual({x,y},quiz.butterfreePath.at(-1));
 }
});
test("invalid coordinates and malformed message layouts do not enter the adapter",()=>{
 for(const other of [{...quiz,wakeActors:null},{...quiz,awakening:[null,...quiz.awakening.slice(1)]},
  {...quiz,butterfreePath:[{x:NaN,y:0},...quiz.butterfreePath.slice(1)]}]){
  assert.equal(supportsAwakeningTimeline(other),false);
  assert.deepEqual(awakeningFrame(other,27,100),{blocked:false,done:false,cues:[],actors:{}});
 }
 assert.deepEqual(awakeningFrame(quiz,NaN,100),{blocked:false,done:false,cues:[],actors:{}});
 assert.deepEqual(awakeningFrame(quiz,27,NaN),awakeningFrame(quiz,27,0));
});

test("path sampling preserves the initial facing at zero elapsed time",()=>{
 const path=[{x:10,y:20,row:5},{x:10,y:20},{x:40,y:20}];
 assert.deepEqual(samplePath(path,0,6),{x:10,y:20,row:5,walking:true});
 assert.deepEqual(samplePath(path,Number.NaN,6),{x:10,y:20,row:5,walking:true});
 assert.deepEqual(samplePath(path,100,6),{x:40,y:20,row:6,walking:false});
});

test("stationary path sampling does not create a walking actor",()=>{
 assert.deepEqual(samplePath([{x:4,y:5,row:2},{x:4,y:5}],0,6),{x:4,y:5,row:2,walking:false});
});

test("Butterfree arrival fanfare stops once movement reaches the native link endpoint",()=>{
 const start=awakeningFrame(quiz,27,0);
 assert.deepEqual(start.cues.filter(e=>e.id===450),[{key:"27:0:450",id:450}]);
 const moving=awakeningFrame(quiz,27,100);
 assert.equal(moving.cues.some(e=>e.stop===true),false);
 const settled=awakeningFrame(quiz,27,10000);
 assert.deepEqual(settled.cues.filter(e=>e.stop===true),[{key:"27:arrival-stop:450",id:450,stop:true}]);
 assert.equal(awakeningFrame(quiz,28,0).cues.some(e=>e.id===450),false);
});

test("hero and partner departures use independent clocks and final link gates both actors",()=>{
 const beforeHero=awakeningFrame(quiz,37,EXIT_LEAD_MS/2,true);
 assert.equal(beforeHero.actors.hero.walking,false);
 assert.equal(beforeHero.actors.partner.walking,false);
 const heroFirst=awakeningFrame(quiz,37,EXIT_LEAD_MS+FRAME_MS,true);
 assert.equal(heroFirst.actors.hero.walking,true);
 assert.equal(heroFirst.actors.partner.walking,false);
 assert.deepEqual({x:heroFirst.actors.partner.x,y:heroFirst.actors.partner.y},{x:quiz.wakeActors.partner.x,y:quiz.wakeActors.partner.y});
 const partnerStarts=awakeningFrame(quiz,37,EXIT_PARTNER_DELAY_MS+FRAME_MS,true);
 assert.equal(partnerStarts.actors.partner.walking,true);
 assert.ok(partnerStarts.actors.hero.x<quiz.wakeActors.hero.x);
 assert.equal(partnerStarts.blocked,true);
 assert.equal(awakeningFrame(quiz,37,10000,true).done,true);
});

test("departure preserves final dialogue facing and waits for the partner clock",()=>{
 const other={...quiz,wakeActors:{...quiz.wakeActors,hero:{...EXIT_LINKS.hero[0],row:2},partner:{...EXIT_LINKS.partner[0],row:6}}};
 assert.equal(awakeningFrame(other,37,EXIT_PARTNER_DELAY_MS-FRAME_MS,true).done,false);
 assert.equal(awakeningFrame(quiz,37,EXIT_LEAD_MS,true).actors.hero.row,2);
});

test("partner notice and question fanfares follow explicit stop waits",()=>{
 for(const [step,id,wait] of [[10,465,1],[13,469,5]]){
  assert.equal(awakeningFrame(quiz,step,0).blocked,true);
  assert.deepEqual(awakeningFrame(quiz,step,0).cues.map(e=>e.id),[id]);
  assert.equal(awakeningFrame(quiz,step,(wait-.5)*FRAME_MS).cues.some(e=>e.stop),false);
  assert.equal(awakeningFrame(quiz,step,(wait+1)*FRAME_MS).cues.some(e=>e.id===id&&e.stop),true);
 }
 assert.equal(awakeningFrame(quiz,16,0).cues.some(e=>e.id===470),true);
 assert.equal(awakeningFrame(quiz,29,11*FRAME_MS).cues.some(e=>e.id===463),true);
});

test("partner turns west after the Butterfree surprise and retains facing",()=>{
 assert.equal(awakeningFrame(quiz,29,11*FRAME_MS).actors.partner.row,4);
 assert.equal(awakeningFrame(quiz,30,0).actors.partner.row,6);
 assert.equal(awakeningFrame(quiz,31,0).actors.partner.row,6);
});

test("partner joy and Butterfree distress lift without changing ground endpoints",()=>{
 for(const [step,role,ground,height] of [[23,"partner",quiz.wakeActors.partner,5],[36,"butterfree",quiz.butterfreePath.at(-1),4]]){
  const first=awakeningFrame(quiz,step,0);
  const peak=awakeningFrame(quiz,step,9*FRAME_MS);
  const end=awakeningFrame(quiz,step,19*FRAME_MS);
  assert.equal(first.actors[role].y,ground.y);
  assert.equal(peak.actors[role].y,ground.y-height);
  assert.equal(peak.actors[role].x,ground.x);
  assert.equal(peak.actors[role].walking,false);
  assert.equal(peak.blocked,true);
  assert.equal(end.actors[role].y,ground.y);
  assert.equal(end.actors[role].x,ground.x);
  assert.equal(end.actors[role].walking,false);
 }
 assert.equal(awakeningFrame(quiz,36,19*FRAME_MS).blocked,false);
 assert.equal(awakeningFrame(quiz,23,41*FRAME_MS).blocked,false);
});
