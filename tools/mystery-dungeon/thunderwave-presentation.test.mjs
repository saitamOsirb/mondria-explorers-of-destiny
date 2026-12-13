import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {canTalkToCaterpie,tinyWoodsPrimaryAction} from "./red-tiny-woods-presentation.mjs";
import {createDungeonAudio} from "./red-tiny-woods-combat.mjs";
test("Thunderwave rescue interaction is stage-bound and adjacent",()=>{
 const view={dungeonId:"thunderwave-cave",status:"active",floorNumber:6,totalFloors:6,hero:{x:1,y:1},floor:{rows:["###","#..","###"]},rescueTarget:{id:"magnemite",speciesId:81,x:2,y:1}};
 assert.equal(canTalkToCaterpie(view),true);
 assert.deepEqual(tinyWoodsPrimaryAction(view,[1,0]),{type:"stairs"});
 assert.equal(canTalkToCaterpie({...view,floorNumber:5}),false);
 assert.equal(canTalkToCaterpie({...view,dungeonId:"tiny-woods"}),false);
});
test("Thunderwave selects its own audio instead of Tiny Woods",async()=>{
 const media=[];
 const audio=createDungeonAudio({formats:{14:["webm"],125:["webm"]},musicId:14,makeAudio:()=>{const a={paused:true,play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}};media.push(a);return a;}});
 audio.playMusic();await Promise.resolve();assert.equal(media[0].src,"/audio/14.webm");audio.stop();
});
test("campaign uses shared presentation and refuses a missing cave atlas",async()=>{
 const flow=await readFile(new URL("../../client/game/src/lobby/account-campaigns.ts",import.meta.url),"utf8");
 const renderer=await readFile(new URL("./red-tiny-woods.html",import.meta.url),"utf8");
 assert.doesNotMatch(flow,/AccountDungeonRuntime|caveRuntime/);
 assert.match(flow,/thunderwave-cave-atlas\.webp/);
 assert.match(renderer,/await atlas.decode\(\)/);
 assert.match(renderer,/musicId:thunderwave\?14:125/);
});
