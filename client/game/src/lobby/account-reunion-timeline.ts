// Replay a bounded presentation projection, not native script execution.
// Coordinates and phase-to-ms mapping remain explicitly provisional.
export type ReunionRole="hero"|"guide"|"butterfree"|"caterpie";
export type ReunionEvent={phase:number;kind:"hide"|"direction"|"move"|"relative"|"sound"|"face-link";role?:ReunionRole;row?:number;end?:number;x?:number;dx?:number;dy?:number;id?:number};
export type ReunionTimeline={phases:number;messages:number[];events:ReunionEvent[]};
export type ReunionPose={x:number;y:number;row:number;visible:boolean;walking:boolean};
const roles=["hero","guide","butterfree","caterpie"];
export function validateReunionTimeline(value:unknown):ReunionTimeline{
 const t=value as ReunionTimeline;
 if(!t||!Number.isInteger(t.phases)||t.phases<1||t.phases>4096||!Array.isArray(t.messages)||t.messages.length!==19||
 t.messages.some((p,i)=>!Number.isInteger(p)||p<0||p>=t.phases||i>0&&p<t.messages[i-1]!)||
 !Array.isArray(t.events)||t.events.length>512)throw Error("Invalid reunion timeline");
 for(const [i,e] of t.events.entries()){
  if(!e||!Number.isInteger(e.phase)||e.phase<0||e.phase>=t.phases||i>0&&e.phase<t.events[i-1]!.phase)throw Error("Invalid event order");
  if(e.kind==="sound"){if(![450,457,470].includes(e.id!))throw Error("Invalid reunion sound");continue;}
  if(!roles.includes(e.role!))throw Error("Invalid actor");
  if(e.kind==="hide")continue;
  if(e.kind==="direction"){if(!Number.isInteger(e.row)||e.row!<0||e.row!>7)throw Error("Invalid direction");continue;}
  if(e.kind==="face-link"){if(!Number.isFinite(e.x)||Math.abs(e.x!)>4096)throw Error("Invalid facing link");continue;}
  if(e.kind!=="move"&&e.kind!=="relative")throw Error("Invalid operation");
  if(!Number.isInteger(e.end)||e.end!<e.phase||e.end!>=t.phases)throw Error("Invalid motion duration");
  if(e.kind==="move"? !Number.isFinite(e.x)||Math.abs(e.x!)>4096:![e.dx,e.dy].every(n=>Number.isFinite(n)&&Math.abs(n!)<=4096))throw Error("Invalid motion");
 }
 return t;
}
export function reunionPose(t:ReunionTimeline,role:ReunionRole,initial:ReunionPose,phase:number):ReunionPose{
 const p={...initial,walking:false};
 for(const e of t.events){
  if(e.phase>phase)break;
  if(e.role!==role)continue;
  if(e.kind==="hide"){p.visible=false;continue;}
  if(e.kind==="direction"){p.row=e.row!;continue;}
  if(e.kind==="face-link"){if(e.x!==p.x)p.row=e.x!>p.x?6:2;continue;}
  if(e.kind==="move"||e.kind==="relative"){
   const dx=e.kind==="move"?e.x!-p.x:e.dx!,dy=e.kind==="move"?0:e.dy!;
   const progress=e.end===e.phase?1:Math.max(0,Math.min(1,(phase-e.phase)/(e.end!-e.phase)));
   if(dx||dy)p.row=(Math.round(Math.atan2(-dx,dy)*4/Math.PI)+8)%8;
   p.x+=dx*progress;p.y+=dy*progress;p.walking=progress<1;
  }
 }
 return p;
}
export function reunionMessageWindow(t:ReunionTimeline,index:number){
 if(!Number.isInteger(index)||index<0||index>=19)throw Error("Invalid message index");
 return {from:index===0?0:t.messages[index-1]!,to:t.messages[index]!};
}

/** Final window must run after the last textbox is acknowledged. */
export function reunionClosingWindow(t:ReunionTimeline){
 return {from:t.messages[18]!,to:t.phases-1};
}
export function reunionSoundEvents(t:ReunionTimeline,from:number,to:number,includeStart:boolean){
 return t.events.flatMap((e,index)=>e.kind==="sound"&&(includeStart?e.phase>=from:e.phase>from)&&e.phase<=to?[{index,id:e.id!}]:[]);
}
