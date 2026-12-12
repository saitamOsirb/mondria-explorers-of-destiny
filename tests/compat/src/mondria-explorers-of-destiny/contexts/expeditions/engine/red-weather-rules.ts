/** Original natural floor weather and combat modifiers.
 * pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8:
 * include/constants/weather.h, src/weather.c, dungeon_damage.c,
 * dungeon_move_util.c (AccuracyCalc). No abilities or artificial weather yet.
 */
import type {RedChargeWeather} from "./red-charge-rules.js";
import type {RedType} from "./red-damage-rules.js";
import {redOriginalFloorEnvironment} from "./red-floor-environment.js";
import type {DungeonFloor,DungeonRun} from "./types.js";
import {redSpeedCanAct,redNextSpeedPhase} from "./red-speed-clock.js";
export const RED_WEATHERS=["clear","sunny","sandstorm","cloudy","rain","hail","fog","snow"] as const;
export type RedWeather=typeof RED_WEATHERS[number];
export function redWeatherFromId(id:number):RedWeather|undefined{
 return Number.isInteger(id)&&id>=0&&id<RED_WEATHERS.length?RED_WEATHERS[id]:undefined;
}
/** Static source floor only. Synthetic/unknown floors deliberately remain
 * neutral; no unseeded random roll or weather invented for them. */
export function redFloorWeather(floor:Pick<DungeonFloor,"dungeonId"|"number">,enabled?:true):RedWeather{
 if(!enabled)return "clear";
 return redWeatherFromId(redOriginalFloorEnvironment(floor.dungeonId,floor.number)?.weatherId??0)??"clear";
}
export function redWeatherDamageMultiplierQ16(weather:RedChargeWeather,type:RedType):number{
 if(weather==="sunny")return type==="TYPE_FIRE"?0x18000:type==="TYPE_WATER"?0x8000:0x10000;
 if(weather==="rain")return type==="TYPE_WATER"?0x18000:type==="TYPE_FIRE"?0x8000:0x10000;
 if(weather==="cloudy"&&type!=="TYPE_NORMAL")return 0xc000;
 if(weather==="fog"&&type==="TYPE_ELECTRIC")return 0x8000;
 return 0x10000;
}
export function redWeatherAccuracyStage(weather:RedChargeWeather,symbol:string|undefined,stage:number):number{
 return weather==="sunny"&&symbol==="MOVE_THUNDER"?Math.max(0,stage-2):stage;
}

/** Original floor initialization sets 9 and immediately runs one weather update.
 * In this pilot environmental damage is a single floor-wide pulse, not a
 * per-actor tick (the cartridge's actor opportunities can differ by speed). */
export type RedWeatherClock=NonNullable<DungeonRun["redWeatherClock"]>;
export const RED_WEATHER_MOVE_DURATION=20;
export const RED_WEATHER_DAMAGE=5;
export function redInitialWeatherClock():RedWeatherClock{
 return {version:1,damageCounter:8,timers:Array<number>(8).fill(0)};
}
export function redWeatherClockValid(value:unknown):value is RedWeatherClock{
 if(!value||typeof value!=="object")return false;
 const v=value as Partial<RedWeatherClock>;
 return v.version===1&&Number.isInteger(v.damageCounter)&&v.damageCounter!>=0&&v.damageCounter!<=9&&Array.isArray(v.timers)&&v.timers.length===8&&v.timers.every(n=>Number.isInteger(n)&&n>=0&&n<=RED_WEATHER_MOVE_DURATION);
}
export function redActiveWeather(floor:Pick<DungeonFloor,"dungeonId"|"number">,enabled?:true,clock?:RedWeatherClock):RedWeather{
 const natural=redFloorWeather(floor,enabled);
 if(!enabled||!clock)return natural;
 let index=-1,max=0;
 for(let i=0;i<8;i++){const turns=clock.timers[i]!;if(turns>max){index=i;max=turns;}}
 return index<0?natural:RED_WEATHERS[index]!;
}
export function redWeatherBoundary(phase:number|undefined):boolean{
 return phase!==undefined&&redSpeedCanAct(1,redNextSpeedPhase(phase));
}
export function redAdvanceWeatherClock(clock:RedWeatherClock):RedWeatherClock{
 if(!redWeatherClockValid(clock))throw Error("invalid-red-weather-clock");
 return {version:1,damageCounter:clock.damageCounter===0?9:clock.damageCounter-1,timers:clock.timers.map(n=>Math.max(0,n-1))};
}
/** Future weather moves write the source duration before the normal update.
 * Do not discard other active timers; equal maxima prefer the lower enum ID. */
export function redSetWeatherTimer(clock:RedWeatherClock,weather:RedWeather):RedWeatherClock{
 if(!redWeatherClockValid(clock))throw Error("invalid-red-weather-clock");
 const id=RED_WEATHERS.indexOf(weather);
 if(id<0)throw Error("invalid-red-weather");
 return {...clock,timers:clock.timers.map((n,i)=>i===id?RED_WEATHER_MOVE_DURATION:n)};
}
export function redWeatherResidualDamage(weather:RedWeather,types:readonly RedType[],hp:number):number{
 if(hp<=0)return 0;
 if(weather==="hail"&&!types.includes("TYPE_ICE"))return Math.min(hp,RED_WEATHER_DAMAGE);
 if(weather==="sandstorm"&&!types.some(t=>t==="TYPE_GROUND"||t==="TYPE_ROCK"||t==="TYPE_STEEL"))return Math.min(hp,RED_WEATHER_DAMAGE);
 return 0;
}
