// Bounded deterministic cue scheduler for scene projections. Each actor
// retains its own cue latch; repeated alerts can be consumed independently.
export type StoryCueOp={kind:"wait";ticks:number}|{kind:"alert";cue:number}|{kind:"await";cue:number}|{kind:"action";name:string;ticks:number};
export type StoryCueEvent={actor:string;name:string;start:number;end:number};
export function scheduleStoryCues(programs:Record<string,readonly StoryCueOp[]>,limit=4096):{events:StoryCueEvent[];ticks:number}{
 const lanes=Object.entries(programs).map(([actor,ops])=>({actor,ops,pc:0,ready:0,cues:new Set<number>()}));
 const events:StoryCueEvent[]=[];
 for(let tick=0;tick<=limit;tick++){
  let changed=true;
  while(changed){changed=false;
   for(const lane of lanes){
    if(lane.ready>tick||lane.pc>=lane.ops.length)continue;
    const op=lane.ops[lane.pc]!;
    if(op.kind==="await"&&!lane.cues.delete(op.cue))continue;
    lane.pc++;changed=true;
    if(op.kind==="alert"){for(const other of lanes)if(other!==lane)other.cues.add(op.cue);}
    else if(op.kind==="wait"||op.kind==="action"){
     if(!Number.isInteger(op.ticks)||op.ticks<0||op.ticks>limit)throw Error("Invalid cinematic duration");
     lane.ready=tick+op.ticks;
     if(op.kind==="action")events.push({actor:lane.actor,name:op.name,start:tick,end:lane.ready});
    }
   }
  }
  if(lanes.every(l=>l.pc===l.ops.length&&l.ready<=tick))return {events,ticks:tick};
 }
 throw Error("Cinematic cue deadlock or tick budget exceeded");
}
const wait=(ticks:number):StoryCueOp=>({kind:"wait",ticks});
const alert=(cue:number):StoryCueOp=>({kind:"alert",cue});
const awaitCue=(cue:number):StoryCueOp=>({kind:"await",cue});
const action=(name:string,ticks:number):StoryCueOp=>({kind:"action",name,ticks});
// GS180 g1/g2: cue order from the original scripts. Movement and rotation
// completion times are explicit browser projections, not measured GBA times.
export function thunderwaveApproach(retry:boolean){
 return scheduleStoryCues({
  hero:[wait(30),alert(6),action("approach",24),...(retry?[awaitCue(5)]:[]),wait(10),alert(7),alert(8),...(retry?[wait(30)]:[awaitCue(5)])],
  partner:[awaitCue(6),action("approach",24),...(retry?[alert(5)]:[])],
  left:[awaitCue(7),action("turn",16),alert(5)],
  right:[awaitCue(8),action("turn",16)]
 });
}
export function thunderwaveDeparture(retry:boolean){
 return scheduleStoryCues({
  hero:[alert(6),action("face",16),...(retry?[]:[wait(30),action("north",15),wait(15)]),alert(7),alert(8),...(retry?[]:[wait(30)]),alert(4),alert(6),action("enter",78)],
  partner:[awaitCue(6),action("face",16),...(retry?[]:[wait(30),action("north",15),wait(15)]),awaitCue(6),wait(15),action("enter",78)],
  left:[awaitCue(7),action("clear",20)],right:[awaitCue(8),action("clear",20)]
 });
}
