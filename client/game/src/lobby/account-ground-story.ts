import { prepareRemasteredCanvas, drawRemasteredActor, currentGraphicsFilter, remasterScale, drawRemasteredMap, remasteredMapRevision } from "../graphics-remaster.js";
import {magnemiteReactions} from "./account-magnemite-scene.mjs";
import {storyAtlasRow,groundDirection} from "./account-story-directions.mjs";
import {thunderwaveApproach,thunderwaveDeparture} from "./account-story-cues.js";
import {reunionPose,reunionSoundEvents,type ReunionTimeline,type ReunionRole} from "./account-reunion-timeline.js";
import {dungeonAnimationFrameIndex} from "../expedition/dungeon-actor-sprites.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
import type {IntroCinematicBeat} from "./intro-cutscene-script.js";
type Actor={id:number;x:number;y:number;row:number;fromY?:number;toY?:number;fromX?:number;hover?:boolean;turns?:number[];delayMs?:number;durationMs?:number;jump?:boolean;exit?:boolean;sleepMs?:number;pmdSleep?:boolean;starterWake?:boolean;effect?:number;effectDelayMs?:number;burrow?:{motion:"emerge"|"submerge";durationMs:number;delayMs?:number};turnDelayMs?:number;turnFrameMs?:number;faceMovement?:boolean};
export function accountActorHasMotion(actor:Actor):boolean{
 return actor.fromX!==undefined||actor.fromY!==undefined||actor.toY!==undefined;
}
export function accountActorPosition(actor:Actor,progress:number){
 const p=Math.max(0,Math.min(1,progress));
 return {x:actor.fromX===undefined?actor.x:actor.fromX+(actor.x-actor.fromX)*p,
  y:actor.fromY!==undefined?actor.fromY+(actor.y-actor.fromY)*p:
    actor.toY!==undefined?actor.y+(actor.toY-actor.y)*p:actor.y,
  walking:accountActorHasMotion(actor)&&p<1,visible:!actor.exit&&(actor.toY===undefined||p<1)||!!actor.exit&&p<1};
}
type Shot={map:"reunion"|"outside"|"inside"|"thunderwave-entry"|"thunderwave-end"|"thunderwave-dream"|"mt-steel-entry"|"wigglytuff-square";cx:number;cy:number;actors:Actor[];centered?:boolean;flashIn?:boolean;flashOut?:boolean;holdMs?:number;blackFade?:{inMs?:number;outAtMs?:number;outMs?:number};shake?:1|2};
const ROOT="/dungeon/awakening/";
const WIDTH=240,HEIGHT=160;
/** Wide camera uses the full source map, like the awakening viewer.
 * Integer physical-pixel zoom; never scale X and Y independently. */
export function fitAccountGroundCamera(viewWidth:number,viewHeight:number,dpr:number,mapWidth:number,mapHeight:number,cx:number,cy:number,visibleHeight=HEIGHT){
 const ratio=Number.isFinite(dpr)&&dpr>0?dpr:1;
 const w=Math.max(1,Math.round(viewWidth*ratio)),h=Math.max(1,Math.round(viewHeight*ratio));
 const scale=Math.max(1,Math.ceil(Math.max(w/mapWidth,h/mapHeight,h/Math.max(HEIGHT,visibleHeight))));
 const width=Math.min(mapWidth,Math.ceil(w/scale)),height=Math.min(mapHeight,Math.ceil(h/scale));
 const left=Math.max(0,Math.min(mapWidth-width,Math.round(cx-width/2)));
 const top=Math.max(0,Math.min(mapHeight-height,Math.round(cy-height/2)));
 return {width,height,left,top,scale,cssWidth:width*scale/ratio,cssHeight:height*scale/ratio,
  cssLeft:Math.floor((w-width*scale)/2)/ratio,cssTop:Math.floor((h-height*scale)/2)/ratio};
}
const point=(id:number,x:number,y:number,row:number,halfX=true,fromY?:number):Actor=>({id,x:x*8+(halfX?4:0),y:y*8+4,row,...(fromY===undefined?{}:{fromY:fromY*8+4})});
/** Source station coordinates: GS178 g3, GS9 g17/g18/g20, GS12 g2/g3.
 * These are representative poses, not an interpreter of the original scripts. */
// Preserve the GBA 240x160 composition rather than cropping actors on wide displays.
export function fitNativeStoryCamera(viewWidth:number,viewHeight:number,dpr:number,mapWidth:number,mapHeight:number,cx:number,cy:number){
 const ratio=Number.isFinite(dpr)&&dpr>0?dpr:1;
 const width=Math.min(WIDTH,mapWidth),height=Math.min(HEIGHT,mapHeight);
 const available=Math.min(viewWidth*ratio/width,viewHeight*ratio/height);
 const scale=available>=1?Math.floor(available):Math.max(.01,available);
 return {width,height,scale,left:Math.max(0,Math.min(mapWidth-width,Math.round(cx-width/2))),top:Math.max(0,Math.min(mapHeight-height,Math.round(cy-height/2))),cssWidth:width*scale/ratio,cssHeight:height*scale/ratio,cssLeft:(viewWidth-width*scale/ratio)/2,cssTop:(viewHeight-height*scale/ratio)/2};
}
export function accountGroundShot(beat:IntroCinematicBeat|"tiny-woods-defeat"|"post-thunderwave-base"|"magnemite-letter"|"thunderwave-arrival"|"thunderwave-retry"|"thunderwave-dream"|"thunderwave-mailbox"|"thunderwave-mail-warning"|"thunderwave-mail-reminder"|"mt-steel-arrival"|"sinister-prelude",take:number,hero:number,partner:number):Shot|null{
 // GS182 g1/g2: relative approach, surprise, Dugtrio departure, then entry.
 // Coordinates and durations are representative web staging, not decoded waypoints.
 // GS12 g3/g23/g24 and GS9 g30/g31: representative poses based
 // on native station links 26, 28, 30, 33, 36, 39 (not cue playback).
 if(beat==="sinister-prelude"){
  if(take===700)return {map:"inside",cx:240,cy:276,actors:[]};
  if(take===701)return {map:"inside",cx:240,cy:276,actors:[point(hero,30,29,0,false)],holdMs:500};
  const team=[point(hero,34,28,0,true),point(partner,34,32,4,true)];
  const villains=[point(94,34,39,4,true),point(23,37,39,4,true),point(308,31,39,4,true)];
  if(take===710||take===720)return {map:"outside",cx:276,cy:276,actors:team};
  if(take===711||take===722)return {map:"outside",cx:276,cy:296,actors:[...team,...villains,...(take===722?[point(10,31,34,6,true)]:[])]};
  if(take===712)return {map:"outside",cx:276,cy:276,actors:team};
  if(take===713)return {map:"outside",cx:264,cy:272,actors:[...team,point(279,31,35,0,true)]};
  if(take===721)return {map:"outside",cx:276,cy:276,actors:[...team,point(10,31,34,6,true)]};
  return null;
 }
 if(beat==="mt-steel-arrival"){
  // GS162 g2 uses the same cyan map as GS162 g1. GS12 g20
  // places hero at (30,29) and Dugtrio at (30,35), half-tile.
  // Presentation takes are page projections, not native timing.
  if(take>=600)return {map:"wigglytuff-square",cx:776,cy:292,actors:[point(hero,97,37,4,false),point(partner,97,39,4,false),point(40,97,33,0,true),...(take===601?[point(81,79,37,6,true),point(81,77,39,6,true)]:[])]};
  if(take===500)return {map:"outside",cx:276,cy:292,actors:[point(hero,34,28,0,true),point(partner,34,45,4,true)]};
  if(take>=400){return {map:"outside",cx:276,cy:340,actors:[point(hero,32,44,4,true),point(partner,36,44,4,true),...(take===400?[point(50,32,40,0,true),point(81,36,40,0,true),point(81,34,38,0,true),point(51,34,42,0,true)]:[point(81,36,40,0,true),point(81,34,38,0,true)])]};}
  if(take===90)return {map:"inside",cx:240,cy:276,actors:[{...point(hero,30,29,0,false),sleepMs:4001,pmdSleep:true}],holdMs:4000,blackFade:{inMs:1000,outAtMs:3000,outMs:1000}};
  if(take===192)return {map:"thunderwave-dream",cx:244,cy:156,actors:[],holdMs:1500,blackFade:{outAtMs:0,outMs:1000}};
  if(take>=100&&take<180)return {map:"thunderwave-dream",cx:244,cy:156,actors:[]};
  if(take>=180&&take<192)return {map:"thunderwave-dream",cx:244,cy:156,actors:[],...(take===180?{blackFade:{inMs:1000},holdMs:1000}:{}),...(take===187?{shake:2 as const}:take>=188?{shake:1 as const}:{})};
  if(take>=200&&take<300){const page=take-200;
   // GS12 g20: sleep until the first voice, wake, then two searches.
   // Explicit WAIT totals are 60, 150 and 85 ticks; native helper
   // durations are not included until their playback is certified.
   const ms=(ticks:number)=>ticks*1000/60;
   const h=point(hero,30,29,0,false);
   if(page===0)return {map:"inside",cx:240,cy:276,actors:[]};
   if(page===1)return {map:"inside",cx:240,cy:276,actors:[{...h,pmdSleep:true,sleepMs:86400000}],blackFade:{inMs:ms(60)},holdMs:ms(60)};
   if(page===2)return {map:"inside",cx:240,cy:276,actors:[{...h,pmdSleep:true,sleepMs:1,turns:[0,2,6,0],turnDelayMs:ms(60),turnFrameMs:ms(15)}],holdMs:ms(150)};
   if(page===3)return {map:"inside",cx:240,cy:276,actors:[{...h,turns:[0,4,6,2,0],turnDelayMs:ms(10),turnFrameMs:ms(15)}],holdMs:ms(85)};
   const dugtrio=point(51,30,35,4,false);
   // Native sector 1 actor is at (30,35), half Y, not half X.
   if(page===4)return {map:"inside",cx:240,cy:276,actors:[{...h,jump:true},{...dugtrio,row:0,burrow:{motion:"emerge",durationMs:ms(45)},turns:[0,1,2,3,4],turnDelayMs:ms(75),turnFrameMs:ms(10)}],holdMs:ms(145)};
   if(page===11)return {map:"inside",cx:240,cy:276,actors:[h,{...dugtrio,effect:88}],holdMs:ms(30)};
   // Keep Dugtrio visible for the entire rescue request. Departure follows its final line.
   if(page===13)return {map:"inside",cx:240,cy:276,actors:[{...h,effect:89,effectDelayMs:ms(68)},{...dugtrio,burrow:{motion:"submerge",durationMs:ms(30)}}],holdMs:ms(78)};
   return {map:"inside",cx:240,cy:276,actors:[h,...(page>=5&&page<13?[dugtrio]:[])]};
  }
  if(take===300)return {map:"inside",cx:240,cy:276,actors:[]};
  // GS182 groups 1/2: native half-tile placements and exit link 0/1.
  // WALK_RELATIVE and WALK_GRID durations are web projections.
  const ms=(ticks:number)=>ticks*1000/60;
  const h=point(hero,20,18,4,true),p=point(partner,24,18,4,true);
  const dug=point(51,22,21,0,true);
  const scene=(actors:Actor[],holdMs=0):Shot=>({map:"mt-steel-entry",cx:180,cy:164,actors,holdMs});
  if(take===0)return scene([{...h,fromY:196,durationMs:ms(60)},{...p,fromY:196,durationMs:ms(60)}],ms(75));
  if(take===1||take===2)return scene([h,p],take===2?ms(30):0);
  if(take===3)return scene([{...h,row:5},{...p,row:3,jump:true},{...dug,burrow:{motion:"emerge",durationMs:ms(30),delayMs:0}}],ms(75));
  if(take===4)return scene([{...h,row:6,effect:89,effectDelayMs:ms(90)},{...p,row:2,effect:89,effectDelayMs:ms(90)},{...dug,burrow:{motion:"submerge",durationMs:ms(30),delayMs:0}}],ms(150));
  return scene([{...point(hero,22,16,4,false),fromX:h.x,fromY:h.y,delayMs:ms(45),durationMs:ms(75),faceMovement:true,exit:true},{...point(partner,22,16,4,false),fromX:p.x,fromY:p.y,delayMs:ms(60),durationMs:ms(75),faceMovement:true,exit:true}],ms(135));
 }
 if(beat==="tiny-woods-defeat")return {map:"reunion",cx:216,cy:188,actors:[
  ...(take===2?[{...point(hero,6,24,6,true),fromX:200},{...point(partner,9,24,6,true),fromX:232}]:[point(hero,25,24,take===0?2:4,false),point(partner,29,24,take===0?6:4,false)]),point(12,27,21,0,false)]};
 if(beat==="rescue-celebration")return {map:"reunion",cx:216,cy:188,actors:[
  point(hero,25,24,take===2?2:4,false),point(partner,29,24,take===2?6:4,false),
  ...(take===2?[]:[point(12,29,21,0,false),point(10,25,21,0,false)])]};
 if(beat==="rescue-base-arrival")return {map:"outside",cx:276,cy:292,actors:[
  point(hero,34,38,take===0?4:2,true,take===0?46:undefined),
  point(partner,37,38,take===0?4:6,true,take===0?46:undefined)]};
 if(beat==="post-thunderwave-base"){
  // GS9 g23: partner departs to link 18. GS9 g25: approaches link 19,
  // then both depart via links 20/21. Timing is a web projection.
  if(take===20)return {map:"outside",cx:276,cy:340,actors:[{...point(hero,32,44,2,true),turns:[2,1,0,7,6,5,4,3,2]}, {...point(partner,15,46,2,true,44),fromX:300,durationMs:3000,exit:true}],holdMs:3500};
  if(take===21)return {map:"outside",cx:276,cy:340,actors:[{...point(hero,50,42,6,false,36),fromX:252,durationMs:2400,exit:true},{...point(partner,50,42,6,false,38),fromX:276,durationMs:2400,exit:true}],holdMs:3000};
  if(take>=30&&take<=38){const page=take-30;return {map:"outside",cx:264,cy:344,actors:[point(hero,31,36,2,true),{...point(partner,34,38,4,true,page===0?50:undefined),durationMs:1600,jump:page===3||page===5}],holdMs:page===0?1600:page===3||page===5?700:0};}
  return take===0?{map:"outside",cx:276,cy:340,actors:[point(hero,32,44,2,true),point(partner,37,44,6,true)]}:{map:"outside",cx:264,cy:344,actors:[point(hero,31,36,2,true),point(partner,34,38,4,true,50)],holdMs:1600};
 }
 if(beat==="thunderwave-dream")return {map:"thunderwave-dream",cx:244,cy:156,actors:[]};
 if(beat==="thunderwave-mailbox")return {map:"outside",cx:252,cy:292,actors:[point(hero,31,36,4,true)]};
 if(beat==="thunderwave-mail-warning")return {map:"outside",cx:252,cy:276,actors:[point(hero,33,34,6,true)]};
 if(beat==="thunderwave-mail-reminder")return {map:"outside",cx:276,cy:232,actors:[point(hero,34,28,0,true)]};
 // GS12 g18 station displays the dark morning notice before loading entities.
 if(beat==="resume"&&take===41)return {map:"inside",cx:240,cy:276,actors:[],holdMs:500};
 if(beat==="resume")return {map:"inside",cx:240,cy:276,actors:[{...point(hero,30,29,0,false),sleepMs:take===40?1000:undefined,turns:take===40?[0,2,0,6,0]:undefined,turnDelayMs:110*1000/60,turnFrameMs:250,starterWake:take===40&&[1,4,7,25,52,54,66,104,133,152,155,158,252,255,258,300].includes(hero)}],holdMs:take===40?170*1000/60:0};
 // GS180 g1: reference placement and final link 0. Approach and cue timing
 // remain a projection; do not mark this as native script playback.
 if(beat==="thunderwave-arrival"||beat==="thunderwave-retry"){
  const retry=beat==="thunderwave-retry",ms=(ticks:number)=>ticks*1000/60;
  const floating=(x:number,y:number,row:number):Actor=>point(81,x,y,row,false);
  const timeline=take===1?thunderwaveDeparture(retry):thunderwaveApproach(retry);
  const ev=(actor:string,name:string)=>timeline.events.find(e=>e.actor===actor&&e.name===name)!;
  const approach=(id:number,x:number,role:string):Actor=>{const e=ev(role,"approach");return {...point(id,x,18,4,false,19),delayMs:ms(e.start),durationMs:ms(e.end-e.start)};};
  const rotate=(x:number,role:string,turns:number[]):Actor=>{const e=ev(role,"turn");return {...floating(x,16,4),turns,turnDelayMs:ms(e.start),turnFrameMs:ms(4)};};
  const enter=(id:number,x:number,role:string):Actor=>{const e=ev(role,"enter");return {...point(id,24,10,4,true),fromX:x*8,fromY:148,delayMs:ms(e.start),durationMs:ms(e.end-e.start),turns:role==="hero"?[4,5,6,6,4]:[4,3,2,2,4],turnFrameMs:ms(12),exit:true};};
  const clear=(x:number,role:string):Actor=>{const e=ev(role,"clear");return retry?{...floating(x,16,0),turns:role==="left"?[0,7,6,5]:[0,1,2,3],turnDelayMs:ms(e.start),turnFrameMs:ms(5)}:{...floating(x+(role==="left"?-2:2),16,0),fromX:x*8,delayMs:ms(e.start),durationMs:ms(e.end-e.start)};};
  return {map:"thunderwave-entry",cx:200,cy:148,actors:take===1?[enter(hero,23,"hero"),enter(partner,27,"partner"),clear(retry?21:23,"left"),clear(retry?29:27,"right")]:[approach(hero,23,"hero"),approach(partner,27,"partner"),rotate(retry?21:23,"left",[4,5,6,7,0]),rotate(retry?29:27,"right",[4,3,2,1,0])],holdMs:ms(timeline.ticks)};
 }
 if(beat==="magnemite-return"){
  const floating=(x:number,y:number,row:number,halfX:boolean)=>point(81,x,y,row,halfX);
  // GS181 g1 links: hero/partner walk north toward the two captive Magnemite.
  if(take===0)return {map:"thunderwave-end",cx:180,cy:216,actors:[
   {...point(hero,20,23,4,true,34),durationMs:1467},{...point(partner,24,23,4,true,34),durationMs:1467},floating(22,17,7,false),floating(23,17,1,false)],holdMs:1717};
  // GS181 links 1/3, followed by the station white flash.
  if(take===3)return {map:"thunderwave-end",cx:180,cy:204,actors:[
   {...point(hero,20,19,5,true,23),durationMs:667},{...point(partner,24,19,3,true,23),durationMs:667},floating(22,17,7,false),floating(23,17,1,false)],flashOut:true,holdMs:1667};
  // GS180 g3: slot positions and link flags from the native station.
  const slots=[floating(26,15,0,true),floating(29,17,0,false),floating(23,15,0,true),floating(21,17,0,false)];
  if(take===2){
   const durationMs=2200; // projected WALK_GRID duration, not ROM-measured
   return {map:"thunderwave-entry",cx:200,cy:148,actors:[
    {...point(hero,23,20,4,false),turns:[4,3,2,1,0],turnDelayMs:1000,turnFrameMs:1000/60*8},
    {...point(partner,27,20,4,false),turns:[4,5,6,7,0],turnDelayMs:1000,turnFrameMs:1000/60*8},
    ...slots.map((actor,i)=>({...floating(i<2?31:18,33,0,false),fromX:actor.x,fromY:actor.y,delayMs:500,durationMs,faceMovement:true,exit:true}))
   ],holdMs:Math.max(2700,1000+32*1000/60+1500)};
  }
  if(take===1||take>=10&&take<=14){
   const page=take===1?0:take-10,plan=magnemiteReactions(page);
   const actors=slots.map((actor,i)=>{
    const reaction=plan.actors[i]!;
    return {...actor,row:reaction.row,...(reaction.effect?{effect:reaction.effect}:{}),...(reaction.turns?{turns:reaction.turns,turnDelayMs:plan.holdTicks*1000/60,turnFrameMs:4*1000/60}:{})};
   });
   const spinTicks=Math.max(0,...plan.actors.map(a=>((a.turns?.length??1)-1)*4));
   return {map:"thunderwave-entry",cx:200,cy:148,actors:[point(hero,23,20,4,false),point(partner,27,20,page<4?3:4,false),...actors],flashIn:page===0,holdMs:(plan.holdTicks+spinTicks)*1000/60};
  }
 }
 // GS9 g18 initial positions, links 13/14, and Pelipper link 3.
 if(beat==="magnemite-briefing"){
  if(take>=50&&take<=52)return {map:"outside",cx:276,cy:252,actors:[point(hero,34,28,0),{...point(partner,34,31,4),effect:take===50?92:88}],holdMs:take===50?800:400};
  if(take===53)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),{...point(partner,31,36,2),effect:89}],holdMs:700};
  if(take===0)return {map:"outside",cx:276,cy:252,actors:[point(hero,34,28,0),point(partner,34,31,4)]};
  if(take===1)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),point(partner,31,36,4)]};
  if(take===56)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),point(partner,31,36,4),{...point(279,31,35,2),y:280,fromX:436,fromY:284,faceMovement:true,durationMs:3000,turns:[2,1,0],turnDelayMs:3000,turnFrameMs:250}],holdMs:3750};
  if(take===57)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),point(partner,31,36,4),{...point(279,31,35,0),y:280}],holdMs:20*1000/60};
  if(take===58)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,6),point(partner,31,36,6)]};
  if(take===54)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),point(partner,31,36,4),{...point(279,16,35,2),y:280,fromX:252,fromY:280,faceMovement:true,turns:[0,1,2],turnDelayMs:0,turnFrameMs:125,delayMs:250,durationMs:2000,exit:true}],holdMs:2250};
  if(take===55)return {map:"outside",cx:264,cy:280,actors:[point(hero,34,32,7),point(partner,31,36,4),{...point(279,31,35,0),y:280}]};
  return {map:"outside",cx:264,cy:280,holdMs:3500,actors:[point(hero,34,32,7),point(partner,31,36,4),{...point(279,31,35,2),y:280,fromX:436,fromY:284,faceMovement:true,durationMs:3000,turns:[2,1,0],turnDelayMs:3000,turnFrameMs:250}]};
 }
 // GS9 g20 player and partner placements, partner at link 16.
 if(beat==="magnemite-letter")return {map:"outside",cx:264,cy:280,actors:[point(hero,31,36,4),point(partner,34,34,0)]};
 return null;
}
interface Sprite {width:number;height:number;sheetWidth:number;sheetHeight:number;durations:number[];directionDurations?:number[][];anchorX?:number;anchorY?:number}
function validStorySheet(image:HTMLImageElement,meta:Sprite):boolean{
 return Number.isInteger(meta.width)&&meta.width>0&&Number.isInteger(meta.height)&&meta.height>0&&image.naturalWidth===meta.sheetWidth&&image.naturalHeight===meta.sheetHeight&&meta.sheetWidth===meta.width*meta.durations.length&&[1,8].includes(meta.sheetHeight/meta.height)&&meta.durations.every(n=>Number.isFinite(n)&&n>0);
}
interface Quiz {storyActorSprites?:Record<string,{idle:Sprite;walk:Sprite;source?:string;directionOrder?:"gba"|"pmd"}>;storyActorSources?:Record<string,{source?:string}>;wakeSprites:Record<string,Sprite>;walkSprites?:Record<string,Sprite>;storySleepSprites?:Record<string,Sprite&{source?:string}>;storyBurrowSprites?:Record<string,Record<string,Sprite&{source?:string}>>;storyNativeSprites?:Record<string,Record<string,Sprite>>;storyEffects?:Record<string,Sprite&{loop:boolean;paletteVerified:boolean}>}
interface LoadedActor {burrow?:{image:HTMLImageElement;meta:Sprite};directionOrder:"gba"|"pmd";actor:Actor;idle:HTMLImageElement;meta:Sprite;walk?:{image:HTMLImageElement;meta:Sprite};sleep?:{image:HTMLImageElement;meta:Sprite;directionOrder?:"gba"|"pmd"};wake?:{image:HTMLImageElement;meta:Sprite};effect?:{image:HTMLImageElement;meta:Sprite&{loop:boolean;paletteVerified:boolean}}}
export function accountGroundMapUrl(shot:Shot,hero:number):string{
 return ROOT+(shot.map==="thunderwave-entry"||shot.map==="thunderwave-end"||shot.map==="thunderwave-dream"||shot.map==="mt-steel-entry"||shot.map==="wigglytuff-square"?"story-maps/"+shot.map+".webp":shot.map==="reunion"?"awakening-wide.webp":"story-base/"+hero+"-"+shot.map+".webp");
}
export interface AccountGroundController {setShot(take:number,onStart?:()=>void):void;setReunionWindow(timeline:ReunionTimeline,window:{from:number;to:number},cue:(id:number)=>void):void;dispose():void}
export function startAccountGroundScene(doc:Document,canvas:HTMLCanvasElement,beat:IntroCinematicBeat|"tiny-woods-defeat"|"post-thunderwave-base"|"magnemite-letter"|"thunderwave-arrival"|"thunderwave-retry"|"thunderwave-dream"|"thunderwave-mailbox"|"thunderwave-mail-warning"|"thunderwave-mail-reminder"|"mt-steel-arrival"|"sinister-prelude",save:AccountCampaignSave,onStatus:(state:"loading"|"ready"|"missing",detail?:string)=>void):AccountGroundController{
 const ctx=canvas.getContext("2d"),win=doc.defaultView!;
 canvas.width=WIDTH;canvas.height=HEIGHT;
 let active=true,generation=0,raf=0;
 let viewportDirty=true;
 const observer=new ResizeObserver(()=>{viewportDirty=true;});
 if(canvas.parentElement)observer.observe(canvas.parentElement);
 const resized=()=>{viewportDirty=true;};win.addEventListener("resize",resized);
 const reduced=win.matchMedia?.("(prefers-reduced-motion: reduce)").matches??false;
 const cache=new Map<string,Promise<HTMLImageElement>>();
 const image=(url:string)=>{
  let value=cache.get(url);
  if(!value){const img=doc.createElement("img");img.src=url;value=img.decode().then(()=>img).catch(()=>{cache.delete(url);throw Error(url+" (missing or invalid image)");});cache.set(url,value);}
  return value;
 };
 let quiz:Promise<Quiz>|null=null;
 type Playback={timeline:ReunionTimeline;window:{from:number;to:number};cue:(id:number)=>void};
 const setShot=(take:number,playback?:Playback,onStart?:()=>void)=>{
  const current=++generation;win.cancelAnimationFrame(raf);
  onStatus("loading"); // Keep the preceding frame visible while decoding the next shot.
  const shot=accountGroundShot(beat,playback?0:take,save.hero,save.partner);
  if(!ctx||!shot){onStatus("missing","Canvas / story shot");return;}
  // Capture validated coordinates before the asynchronous paint callback.
  let {cx,cy}=shot;
  quiz??=fetch(ROOT+"quiz.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(ROOT+"quiz.json (HTTP "+r.status+")");return r.json() as Promise<Quiz>;}).catch(error=>{quiz=null;throw error;});
  void (async()=>{
   const [bg,data]=await Promise.all([image(accountGroundMapUrl(shot,save.hero)),quiz!]);
   if(bg.naturalWidth<WIDTH||bg.naturalHeight<HEIGHT)throw Error(accountGroundMapUrl(shot,save.hero)+" (invalid dimensions)");
   if(shot.centered){cx=Math.floor(bg.naturalWidth/2);cy=Math.floor(bg.naturalHeight/2);}
   const actors=await Promise.all(shot.actors.map(async original=>{
    const actor=shot.centered?{...original,x:original.x+cx,y:original.y+cy,...(original.fromX===undefined?{}:{fromX:original.fromX+cx}),...(original.fromY===undefined?{}:{fromY:original.fromY+cy}),...(original.toY===undefined?{}:{toY:original.toY+cy})}:original;
    const native=data.storyActorSprites?.[actor.id];
    if(beat==="sinister-prelude"&&(native?.source??data.storyActorSources?.[actor.id]?.source)!=="local-pmdo")throw Error("Missing PMD story actor "+actor.id+"; run gba:sinister:actors");
    const meta=native?.idle??data.wakeSprites?.[actor.id];
    if(!meta?.width||!meta.height||!meta.durations?.length)throw Error(ROOT+"quiz.json: wakeSprites["+actor.id+"]");
    const idle=await image(ROOT+(native?"story-actors/idle/":"awakening-sprite/")+actor.id+".webp");
    if(!validStorySheet(idle,meta))throw Error("Invalid story sprite atlas for species "+actor.id+"; repair local actor resources");
    const directionOrder=native?.directionOrder??((native?.source??data.storyActorSources?.[actor.id]?.source)==="local-gba"?"gba":"pmd");
    const loaded:LoadedActor={actor,idle,meta,directionOrder};
    const walkMeta=native?.walk??data.walkSprites?.[actor.id];
    if(playback||accountActorHasMotion(actor)){
     if(!walkMeta)throw Error("Missing story Walk metadata for "+actor.id);
     const walkImage=await image(ROOT+(native?"story-actors/walk/":"tiny-woods-walk/")+actor.id+".webp");
     if(!validStorySheet(walkImage,walkMeta))throw Error("Invalid story Walk atlas for species "+actor.id);
     loaded.walk={meta:walkMeta,image:walkImage};
    }
    if(actor.burrow){
     const motion=actor.burrow.motion;
     const burrowMeta=data.storyBurrowSprites?.[motion]?.[actor.id];
     if(!burrowMeta||burrowMeta.source!=="local-pmdo")throw Error("Missing PMD Dugtrio "+motion+" animation; run gba:mt-steel:dugtrio-assets");
     const burrowImage=await image(ROOT+"story-actors/burrow/"+motion+"/"+actor.id+".webp");
     if(!validStorySheet(burrowImage,burrowMeta))throw Error("Invalid PMD Dugtrio "+motion+" animation");
     loaded.burrow={image:burrowImage,meta:burrowMeta};
    }
    if(actor.pmdSleep){
     const sleepMeta=data.storySleepSprites?.[actor.id];
     if(sleepMeta?.source!=="local-pmdo")throw Error("Missing PMD Sleep animation "+actor.id+"; run gba:mt-steel:night-assets");
     const src=await image(ROOT+"story-actors/sleep/"+actor.id+".webp");
     if(!validStorySheet(src,sleepMeta))throw Error("Invalid PMD Sleep animation "+actor.id);
     loaded.sleep={image:src,meta:sleepMeta,directionOrder:"pmd"};
    }else if(actor.sleepMs){
     const loadNative=async(command:number)=>{
      const meta=data.storyNativeSprites?.[String(command)]?.[actor.id];
      if(!meta)throw Error("Missing native story animation "+command+" for "+actor.id);
      const src=await image(ROOT+"story-native/"+command+"/"+actor.id+".webp");
      if(!validStorySheet(src,meta))throw Error("Invalid native story animation "+command+" for "+actor.id);
      return {image:src,meta};
     };
     if(actor.starterWake){[loaded.sleep,loaded.wake]=await Promise.all([loadNative(38),loadNative(39)]);}
     else loaded.sleep=await loadNative(6);
    }
    if(actor.effect){const meta=data.storyEffects?.[actor.effect];if(meta){try{const src=await image(ROOT+"story-effects/"+actor.effect+".webp");if(validStorySheet(src,meta))loaded.effect={image:src,meta};}catch(error){console.warn("Story effect unavailable",error);}}}
    return loaded;
   }));
   if(!active||current!==generation)return;
   const started=win.performance.now();onStart?.();
   let camera:ReturnType<typeof fitAccountGroundCamera>|null=null;
   let lastPaint=-Infinity,lastRatio=0,ready=false,lastFilter:string|undefined,lastScale=0,lastMapRevision=-1;
   const moving=!!playback||actors.some(entry=>accountActorHasMotion(entry.actor));
   const hold=shot.holdMs??(moving?1300:0);
   const emitted=new Set<number>();
   viewportDirty=true;
   function paint(now:number){
    if(!active||current!==generation||!canvas.isConnected)return;
    const ratio=win.devicePixelRatio||1;
    const filter=currentGraphicsFilter();
    const desiredScale=camera?remasterScale(filter,camera.width,camera.height):1;
    const changed=viewportDirty||ratio!==lastRatio||!camera||filter!==lastFilter||desiredScale!==lastScale||lastMapRevision!==remasteredMapRevision();
    if(changed){
     const rect=canvas.parentElement!.getBoundingClientRect();
     camera=(beat==="magnemite-return"||beat==="thunderwave-arrival"||beat==="thunderwave-retry"||beat==="post-thunderwave-base"||beat==="mt-steel-arrival"||beat==="sinister-prelude"?fitNativeStoryCamera:fitAccountGroundCamera)(rect.width,rect.height,ratio,bg.naturalWidth,bg.naturalHeight,cx,cy);
     lastFilter=filter;
     Object.assign(canvas.style,{width:camera.cssWidth+"px",height:camera.cssHeight+"px",left:camera.cssLeft+"px",top:camera.cssTop+"px"});
     viewportDirty=false;lastRatio=ratio;
    }
    if(!camera||(!changed&&((reduced&&ready)||now-lastPaint<1000/30))){raf=win.requestAnimationFrame(paint);return;}
    lastPaint=now;
    let {left,top}=camera;const {width,height}=camera;
    const elapsed=reduced?Math.max(4096,hold):Math.max(0,now-started);
    if(!reduced&&shot.shake){
     // Source mode 2: 3-tick interval, amplitude 2px; mode 1: 4 ticks, amplitude 8px.
     // Deterministic visual RNG is isolated from gameplay RNG.
     const tick=Math.floor(elapsed*60/1000/(shot.shake===2?3:4)),amp=shot.shake===2?1:4;
     const jitter=(salt:number)=>((Math.imul(tick+salt,1664525)>>>16)%5-2)*amp;
     left=Math.max(0,Math.min(bg.naturalWidth-width,left+jitter(11)));top=Math.max(0,Math.min(bg.naturalHeight-height,top+jitter(37)));
    }
    const scale=prepareRemasteredCanvas(ctx!,width,height,filter);lastScale=scale;lastMapRevision=remasteredMapRevision();
    ctx!.clearRect(0,0,width,height);
    drawRemasteredMap(ctx!,bg,left,top,width,height,0,0,width,height);
    const progress=Math.min(1,elapsed/1300);
    const phase=playback?Math.min(playback.window.to,playback.window.from+(reduced?4096:elapsed*60/1000)):0;
    if(playback)for(const e of reunionSoundEvents(playback.timeline,playback.window.from,phase,playback.window.from===0))if(!emitted.has(e.index)){emitted.add(e.index);playback.cue(e.id);}
    const roles:ReunionRole[]=["hero","guide","butterfree","caterpie"];
    const positions=actors.map((entry,i)=>{
     const position=playback?reunionPose(playback.timeline,roles[i]!,{...entry.actor,visible:true,walking:false},phase):{...accountActorPosition(entry.actor,entry.actor.durationMs?Math.max(0,elapsed-(entry.actor.delayMs??0))/entry.actor.durationMs:progress),row:entry.actor.turns?.[Math.min(entry.actor.turns.length-1,Math.max(0,Math.floor((elapsed-(entry.actor.turnDelayMs??entry.actor.delayMs??0))/(entry.actor.turnFrameMs??67))))]??entry.actor.row};
     const walking=position.walking&&(playback||elapsed>=(entry.actor.delayMs??0));
     const row=!playback&&walking&&entry.actor.faceMovement?groundDirection(entry.actor.x-(entry.actor.fromX??entry.actor.x),(entry.actor.toY??entry.actor.y)-(entry.actor.fromY??entry.actor.y),position.row):position.row;
     return {...entry,...position,row,walking};
    }).filter(entry=>entry.visible).sort((a,b)=>a.y-b.y);
    for(const entry of positions){
     const walking=entry.walking&&entry.walk;
     const sleepEnd=entry.actor.sleepMs??0;
     const sleeping=entry.sleep&&elapsed<sleepEnd;
     const waking=entry.wake&&elapsed>=sleepEnd&&elapsed<sleepEnd+1000/6;
     const motion=entry.actor.burrow;
     const burrowStart=motion?.delayMs??(motion?.motion==="submerge"?18*1000/60:30*1000/60);
     if(motion?.motion==="emerge"&&elapsed<burrowStart)continue;
     if(motion?.motion==="submerge"&&elapsed>=burrowStart+motion.durationMs)continue;
     const burrow=motion&&entry.burrow&&elapsed>=burrowStart&&elapsed<burrowStart+motion.durationMs;
     const pose=burrow?entry.burrow:sleeping?entry.sleep:waking?entry.wake:walking||undefined;
     const meta=pose?.meta??entry.meta,src=pose?.image??entry.idle;
     const row=storyAtlasRow(entry.row,burrow?"pmd":sleeping?(entry.sleep?.directionOrder??"gba"):waking?"gba":entry.directionOrder,meta.sheetHeight/meta.height);
     const durations=meta.directionDurations?.[row]??meta.durations;
     const animationElapsed=burrow?Math.min(elapsed-burrowStart,entry.actor.burrow!.durationMs):waking?elapsed-sleepEnd:entry.walking?Math.max(0,elapsed-(entry.actor.delayMs??0)):Math.max(0,elapsed-(entry.actor.sleepMs? sleepEnd:accountActorHasMotion(entry.actor)?1300:0));
     const frame=burrow?Math.min(durations.length-1,Math.floor(Math.min(1,animationElapsed/entry.actor.burrow!.durationMs)*(durations.length-1)+0.000001)):waking?0:dungeonAnimationFrameIndex(durations,animationElapsed);
     // Same center anchor and native pixel scale as the original awakening.
     drawRemasteredActor(ctx!,scale,src,frame*meta.width,row*meta.height,meta.width,meta.height,Math.round(entry.x-left-(meta.anchorX??meta.width/2)),Math.round(entry.y-top-(meta.anchorY??meta.height/2)-(entry.actor.hover&&!reduced?Math.sin(elapsed/180+entry.actor.x)*2:0)-(entry.actor.jump&&!reduced&&elapsed<600?Math.abs(Math.sin(elapsed/95))*5:0)),meta.width,meta.height);
     if(entry.effect){const {image,meta}=entry.effect;const total=meta.durations.reduce((a,b)=>a+b,0)*1000/60;const effectElapsed=elapsed-(entry.actor.effectDelayMs??0);if(effectElapsed>=0&&(meta.loop||effectElapsed<total)){const f=dungeonAnimationFrameIndex(meta.durations,reduced?0:effectElapsed);drawRemasteredActor(ctx!,scale,image,f*meta.width,0,meta.width,meta.height,Math.round(entry.x-left-(meta.anchorX??0)),Math.round(entry.y-top-(meta.anchorY??0)),meta.width,meta.height);}}
    }
    if(!reduced&&(shot.flashIn||shot.flashOut)){const alpha=shot.flashIn?Math.max(0,1-elapsed/1000):Math.max(0,Math.min(1,(elapsed-667)/1000));if(alpha>0){ctx!.fillStyle="rgba(255,255,255,"+alpha+")";ctx!.fillRect(0,0,width,height);}}
    if(shot.blackFade){
     const f=shot.blackFade,alpha=f.outAtMs!==undefined&&elapsed>=f.outAtMs?Math.min(1,(elapsed-f.outAtMs)/(f.outMs??1)):f.inMs?Math.max(0,1-elapsed/f.inMs):0;
     if(alpha>0){ctx!.fillStyle="rgba(0,0,0,"+alpha+")";ctx!.fillRect(0,0,width,height);}
    }
    if(!ready&&(playback?phase>=playback.window.to:elapsed>=hold)){ready=true;onStatus("ready");}
    if(active&&current===generation)raf=win.requestAnimationFrame(paint);
   }
   paint(started);
  })().catch(error=>{if(active&&current===generation){console.warn("Explorers story asset:",error);onStatus("missing",error instanceof Error?error.message:String(error));}});
 };
 return {setShot(take,onStart){setShot(take,undefined,onStart);},setReunionWindow(timeline,window,cue){if(beat==="rescue-celebration")setShot(0,{timeline,window,cue});},dispose(){active=false;++generation;win.cancelAnimationFrame(raf);observer.disconnect();win.removeEventListener("resize",resized);}};
}
