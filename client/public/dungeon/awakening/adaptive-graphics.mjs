import {createFrameMeter} from "./graphics-performance.mjs";
// Optional expedition-only adaptive policy. Never writes the manual graphics preference.
export const ADAPTIVE_LEVELS=Object.freeze(["original","scale2x","hq2x","xbr3x","xbr4x"]);
export function createAdaptiveGraphics({target=60,initialLevel=1,interval=2000,cooldown=8000}={}){
 const meter=createFrameMeter(240);let level=Math.max(0,Math.min(4,initialLevel|0)),lastCheck=null,lastChange=null,bad=0,good=0;
 function reset(now=null){meter.reset();lastCheck=now;lastChange=now;bad=0;good=0;}
 function tick(now,{visible=true,paused=false,queued=0,busy=false}={}){
  if(!visible||paused||!Number.isFinite(now)){reset();return ADAPTIVE_LEVELS[level];}
  meter.tick(now);
  if(lastCheck===null){lastCheck=now;lastChange=now;return ADAPTIVE_LEVELS[level];}
  if(now-lastCheck<interval)return ADAPTIVE_LEVELS[level];
  lastCheck=now;const s=meter.snapshot();
  if(s.count<Math.min(30,target/2))return ADAPTIVE_LEVELS[level];
  const frameBudget=1000/target;
  const overloaded=s.fps<target*.82||s.p95>frameBudget*1.8;
  const healthy=s.fps>=target*.95&&s.p95<=frameBudget*1.25&&queued===0&&!busy;
  bad=overloaded?bad+1:0;good=healthy?good+1:0;
  if(now-lastChange>=cooldown){
   const next=bad>=2?Math.max(0,level-1):good>=4?Math.min(4,level+1):level;
   if(next!==level){level=next;reset(now);}
  }
  return ADAPTIVE_LEVELS[level];
 }
 return {tick,reset,get filter(){return ADAPTIVE_LEVELS[level];},get level(){return level;}};
}
