import test from "node:test";
import assert from "node:assert/strict";
import {compileReunionTimeline} from "./compile-reunion-runtime.mjs";
const fixture=()=>({scene:"post-rescue-reunion",active:false,timingVerified:false,phases:100,events:[
 ...Array.from({length:19},(_,phase)=>({phase,operation:"native-message"})),
 {phase:20,completedPhase:30,actionId:"actor:53",operation:"ground-link-walk-request",groundLink:{axes:{x:{pixel:416},y:{mode:"current-axis"}}}},
 {phase:30,actionId:"actor:53",kind:"deleted"},
 {phase:31,actionId:"actor:54",kind:"deleted"}]});
test("projection retains native link and deletion",()=>{const t=compileReunionTimeline(fixture());assert.equal(t.messages.length,19);assert.deepEqual(t.events[0],{phase:20,end:30,role:"butterfree",kind:"move",x:416});assert.equal(t.events[2].role,"caterpie");});
test("rejects incomplete trace",()=>{const f=fixture();f.events.pop();assert.throws(()=>compileReunionTimeline(f));});

test("rotation links remain separate from walk requests",()=>{const f=fixture();f.events.splice(19,0,{phase:19,actionId:"actor:53",operation:"ground-link-rotation-request",groundLink:{axes:{x:{pixel:416},y:{mode:"current-axis"}}}});assert.deepEqual(compileReunionTimeline(f).events[0],{phase:19,role:"butterfree",kind:"face-link",x:416});});
