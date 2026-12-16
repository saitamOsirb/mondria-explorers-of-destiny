import test from "node:test";
import assert from "node:assert/strict";
import {combatPlan,DUNGEON_CUES,createDungeonAudio} from "./red-tiny-woods-combat.mjs";
const hero={kind:"hero",x:2,y:2},enemy={kind:"enemy",entityId:"e",x:3,y:2};
test("confirmed attack animates attacker then hit and faint before next turn",()=>{
 const plan=combatPlan({type:"attack",dx:1,dy:0},[{type:"hit",entityId:"e",amount:7},{type:"enemy-fainted",entityId:"e"}],[hero,enemy],[hero],100);
 assert.equal(plan.poses[0].motion,"Attack");assert.equal(plan.poses[1].motion,"Faint");assert.equal(plan.poses[1].ghost,enemy);
 assert.deepEqual(plan.sounds.map(s=>s.cue),["attack","hit"]);assert.ok(plan.duration>=450);
});
test("counterattack animates visible enemy and hero hurt after attack",()=>{
 const plan=combatPlan({type:"move",dx:1,dy:0},[{type:"hit",entityId:"e",amount:3},{type:"enemy-hit",entityId:"e",amount:2}],[hero,enemy],[hero,enemy],0);
 assert.ok(plan.poses.some(p=>p.key==="enemy:e"&&p.motion==="Attack"&&p.start===340));assert.ok(plan.poses.some(p=>p.key==="hero"&&p.motion==="Hurt"));assert.ok(plan.duration>=680);
});
test("music uses 125, effects prefer local WebM, mute prevents new voices",async()=>{
 const played=[];const makeAudio=()=>({paused:true,play(){this.paused=false;played.push(this.src);return Promise.resolve();},pause(){this.paused=true;}});
 const a=createDungeonAudio({formats:{125:["webm","wav"],344:["webm"]},makeAudio});
 a.playMusic();await Promise.resolve();a.cue("attack");assert.deepEqual(played,["/audio/125.webm","/audio/344.webm"]);a.toggle();a.cue("attack");assert.equal(played.length,2);a.stop();assert.equal(DUNGEON_CUES.music,125);
});

test("walking is silent without muting combat or interactions",()=>{
 const plan=combatPlan({type:"walk",dx:1,dy:0},[{type:"walk"},{type:"item-picked"},{type:"enemy-hit",entityId:"e",amount:2}],[hero,enemy],[hero,enemy],0);
 assert.equal(plan.sounds.some(s=>s.cue==="step"),false);
 assert.ok(plan.sounds.some(s=>s.cue==="pickup"));assert.ok(plan.sounds.some(s=>s.cue==="hurt"));
});

test("campaign audio uses the exact original IDs inside the imported asset directory",async()=>{
 const played=[];const makeAudio=()=>({paused:true,play(){this.paused=false;played.push(this.src);return Promise.resolve();},pause(){this.paused=true;}});
 const audio=createDungeonAudio({formats:{125:["webm"],344:["webm"]},audioBase:"./audio/",makeAudio});
 audio.playMusic();await Promise.resolve();audio.cue("attack");
 assert.deepEqual(played,["./audio/125.webm","./audio/344.webm"]);audio.stop();
});

test("partner attacks and enemy retaliates against the partner, not the leader",()=>{
 const partner={kind:"partner",x:3,y:3};
 const plan=combatPlan({type:"wait"},[{type:"companion-hit",entityId:"e",amount:3},{type:"enemy-hit-companion",entityId:"e",amount:2}],[hero,partner,enemy],[hero,partner,enemy],0);
 assert.ok(plan.poses.some(p=>p.key==="partner"&&p.motion==="Attack"));
 assert.ok(plan.poses.some(p=>p.key==="partner"&&p.motion==="Hurt"));
 assert.ok(!plan.poses.some(p=>p.key==="hero"&&p.motion==="Hurt"));
 assert.ok(plan.sounds.some(p=>p.cue==="attack"));assert.ok(plan.sounds.some(p=>p.cue==="hurt"));
});

test("summit music replaces dungeon track once, and respects mute",async()=>{
 const played=[],voices=[];const makeAudio=()=>{const v={paused:true,play(){this.paused=false;played.push(this.src);return Promise.resolve();},pause(){this.paused=true;}};voices.push(v);return v;};
 const a=createDungeonAudio({formats:{120:["webm"],114:["webm"]},musicId:120,makeAudio});
 a.playMusic();a.setMusic(114);a.setMusic(114);await Promise.resolve();
 assert.deepEqual(played,["/audio/120.webm","/audio/114.webm"]);assert.equal(voices[0].paused,true);assert.equal(voices[1].paused,false);
 a.toggle();a.setMusic(120);assert.equal(played.length,2);a.toggle();await Promise.resolve();assert.equal(played.at(-1),"/audio/120.webm");a.stop();
});

test("third ally uses its own attack and hurt poses",()=>{
 const mag={kind:"reserve",entityId:"story-magnemite",id:81,x:2,y:3};
 const plan=combatPlan({type:"wait"},[{type:"reserve-move",actorId:mag.entityId,dx:1,dy:-1},{type:"reserve-hit",actorId:mag.entityId,entityId:"e",amount:4},{type:"enemy-hit-reserve",entityId:"e",targetId:mag.entityId,amount:2}],[hero,mag,enemy],[hero,mag,enemy],0);
 assert.ok(plan.poses.some(p=>p.key==="reserve:story-magnemite"&&p.motion==="Attack"));
 assert.ok(plan.poses.some(p=>p.key==="reserve:story-magnemite"&&p.motion==="Hurt"));
 assert.ok(!plan.poses.some(p=>p.key==="partner"||p.key==="hero"));
});
