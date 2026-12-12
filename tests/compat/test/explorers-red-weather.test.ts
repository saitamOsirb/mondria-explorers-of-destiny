import test from "node:test";
import assert from "node:assert/strict";
import {RED_WEATHERS,redWeatherFromId,redFloorWeather,redWeatherDamageMultiplierQ16} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-weather-rules.js";
import {redCalculateDamage,redAccuracyCheck,type RedDamageActor} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-damage-rules.js";
test("all eight weather IDs follow original enum and campaign floor mapping",()=>{
 assert.deepEqual(RED_WEATHERS,["clear","sunny","sandstorm","cloudy","rain","hail","fog","snow"]);
 for(let i=0;i<8;i++)assert.equal(redWeatherFromId(i),RED_WEATHERS[i]);
 for(const i of [-1,8,1.5,NaN])assert.equal(redWeatherFromId(i),undefined);
 const sky=(number:number)=>redFloorWeather({dungeonId:"sky-tower",number},true);
 assert.deepEqual([6,7,11,12,24,25].map(sky),["clear","rain","hail","cloudy","sunny","clear"]);
 assert.equal(redFloorWeather({dungeonId:"frosty-grotto",number:1},true),"snow");
 assert.equal(redFloorWeather({dungeonId:"sky-tower",number:24}),"clear");
 assert.equal(redFloorWeather({dungeonId:"tiny-woods",number:4},true),"clear");
});
test("source weather damage modifiers retain Q16 constants",()=>{
 assert.equal(redWeatherDamageMultiplierQ16("sunny","TYPE_FIRE"),0x18000);
 assert.equal(redWeatherDamageMultiplierQ16("sunny","TYPE_WATER"),0x8000);
 assert.equal(redWeatherDamageMultiplierQ16("rain","TYPE_FIRE"),0x8000);
 assert.equal(redWeatherDamageMultiplierQ16("rain","TYPE_WATER"),0x18000);
 assert.equal(redWeatherDamageMultiplierQ16("cloudy","TYPE_NORMAL"),0x10000);
 assert.equal(redWeatherDamageMultiplierQ16("cloudy","TYPE_GRASS"),0xc000);
 assert.equal(redWeatherDamageMultiplierQ16("fog","TYPE_ELECTRIC"),0x8000);
 for(const w of ["snow","hail","sandstorm","clear"] as const)assert.equal(redWeatherDamageMultiplierQ16(w,"TYPE_FIRE"),0x10000);
});
test("weather is consumed in shared damage and stacks with Water Sport",()=>{
 const a:RedDamageActor={level:20,teamMember:true,attack:40,specialAttack:40,defense:20,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]};
 const input={attacker:a,target:a,moveType:"TYPE_FIRE" as const,power:20,critChance:0,critRoll:99,varianceRoll:8192};
 const normal=redCalculateDamage(input).damage;
 const sun=redCalculateDamage({...input,weather:"sunny"}).damage;
 const rain=redCalculateDamage({...input,weather:"rain"}).damage;
 const cloud=redCalculateDamage({...input,weather:"cloudy"}).damage;
 assert.ok(sun>normal&&normal>cloud&&cloud>rain);
 assert.ok(Math.abs(sun-normal*1.5)<=1);
 assert.ok(Math.abs(rain-normal*0.5)<=1);
 assert.ok(Math.abs(redCalculateDamage({...input,weather:"sunny",waterSport:true}).damage-cloud)<=1);
});
test("Thunder always hits in rain and loses two accuracy stages in sun; other moves remain unchanged",()=>{
 const base={accuracy:70,accuracyStage:10,evasionStage:10,roll:99,moveSymbol:"MOVE_THUNDER"};
 assert.equal(redAccuracyCheck({...base,weather:"rain"}).hit,true);
 assert.equal(redAccuracyCheck({...base,weather:"sunny"}).threshold,48);
 assert.equal(redAccuracyCheck({...base,weather:"clear"}).threshold,70);
 assert.equal(redAccuracyCheck({...base,weather:"rain",moveSymbol:"MOVE_TACKLE"}).hit,false);
 assert.equal(redAccuracyCheck({...base,accuracy:125,weather:"sunny"}).hit,true);
 assert.equal(redAccuracyCheck({...base,accuracyStage:0,weather:"sunny"}).threshold,22);
});

test("legacy damage and accuracy remain neutral without weather or a move symbol",()=>{
 const actor:RedDamageActor={level:20,teamMember:true,attack:40,specialAttack:40,defense:20,specialDefense:20,types:["TYPE_NORMAL","TYPE_NONE"]};
 const damage={attacker:actor,target:actor,moveType:"TYPE_FIRE" as const,power:20,critChance:0,critRoll:99,varianceRoll:8192};
 assert.deepEqual(redCalculateDamage(damage),redCalculateDamage({...damage,weather:"clear"}));
 const accuracy={accuracy:70,accuracyStage:10,evasionStage:10,roll:99};
 assert.deepEqual(redAccuracyCheck(accuracy),redAccuracyCheck({...accuracy,weather:"clear"}));
 assert.deepEqual(redAccuracyCheck({...accuracy,weather:"rain"}),redAccuracyCheck(accuracy));
});

import {redInitialWeatherClock,redWeatherClockValid,redSetWeatherTimer,redActiveWeather,redAdvanceWeatherClock,redWeatherBoundary,redWeatherResidualDamage} from "../src/mondria-explorers-of-destiny/contexts/expeditions/engine/red-weather-rules.js";
test("weather clock starts at eight and advances only before normal speed phases",()=>{
 const clock=redInitialWeatherClock();
 assert.deepEqual(clock,{version:1,damageCounter:8,timers:[0,0,0,0,0,0,0,0]});
 assert.deepEqual(Array.from({length:24},(_,i)=>i).filter(redWeatherBoundary),[2,6,10,14,18,22]);
 let state=clock;
 for(let i=0;i<8;i++)state=redAdvanceWeatherClock(state);
 assert.equal(state.damageCounter,0);
 state=redAdvanceWeatherClock(state);assert.equal(state.damageCounter,9);
 for(let i=0;i<9;i++)state=redAdvanceWeatherClock(state);
 assert.equal(state.damageCounter,0);
 assert.equal(clock.damageCounter,8);
});
test("artificial weather timers coexist; largest wins and equal timers prefer lower source ID",()=>{
 const floor={dungeonId:"sky-tower",number:11};
 const initial=redInitialWeatherClock();
 assert.equal(redActiveWeather(floor,true,initial),"hail");
 const rain=redSetWeatherTimer(initial,"rain");
 const tied=redSetWeatherTimer(rain,"sunny");
 assert.equal(redActiveWeather(floor,true,tied),"sunny");
 assert.equal(tied.timers[1],20);assert.equal(tied.timers[4],20);
 let state=redSetWeatherTimer(redAdvanceWeatherClock(tied),"rain");
 assert.equal(redActiveWeather(floor,true,state),"rain");
 for(let i=0;i<20;i++)state=redAdvanceWeatherClock(state);
 assert.equal(redActiveWeather(floor,true,state),"hail");
 assert.equal(redActiveWeather(floor,undefined,tied),"clear");
 assert.deepEqual(initial.timers,Array(8).fill(0));
});
test("weather residual is fixed five HP, capped and respects original dual-type immunities",()=>{
 assert.equal(redWeatherResidualDamage("hail",["TYPE_NORMAL","TYPE_NONE"],100),5);
 assert.equal(redWeatherResidualDamage("hail",["TYPE_WATER","TYPE_ICE"],100),0);
 for(const immune of ["TYPE_ROCK","TYPE_GROUND","TYPE_STEEL"] as const)assert.equal(redWeatherResidualDamage("sandstorm",["TYPE_NORMAL",immune],100),0);
 assert.equal(redWeatherResidualDamage("sandstorm",["TYPE_NORMAL","TYPE_NONE"],3),3);
 for(const weather of ["snow","rain","sunny","fog","cloudy","clear"] as const)assert.equal(redWeatherResidualDamage(weather,["TYPE_NORMAL"],100),0);
 assert.equal(redWeatherResidualDamage("hail",["TYPE_NORMAL"],0),0);
});
test("clock snapshot rejects malformed counters, versions and timer vectors",()=>{
 const clock=redInitialWeatherClock();
 assert.ok(redWeatherClockValid(clock));
 for(const value of [null,{}, {...clock,version:2},{...clock,damageCounter:-1},{...clock,damageCounter:10},{...clock,timers:[1]},{...clock,timers:[21,0,0,0,0,0,0,0]},{...clock,timers:[0.5,0,0,0,0,0,0,0]}])assert.equal(redWeatherClockValid(value),false);
});
