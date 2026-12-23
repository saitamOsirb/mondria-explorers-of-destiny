// GS178 g1 s0/s1: reference pret/pmd-red ce5a84a02e9bc5101977908da470fa85fc59e5ff,
// src/data/ground/ground_data_d01p01_station.h. Indexes match readAwakening's
// 38 default-variant messages. This is a partial presentation adapter, not a
// native script interpreter. WAIT operands are frames; spin and path timing
// remain approximations until compared with the owner-local European ROM.
export const FRAME_MS=1000/60;
export const AWAKENING_CUES=[450,463,465,466,468,469,470,482];
// Explicit WAIT operands before each message; concurrent cue waits, name UI,
// function scripts and audio waits are not included in these lower bounds.
const WAITS={0:100,5:1,11:30,12:90,14:30,15:105,17:70,19:20,20:30,
 22:10,23:40,25:150,26:30,27:20,28:20,29:10,30:12,33:10,34:10,37:60};
// GS178 partner cue-6 reactions; function durations remain approximate.
const CUES={10:[[0,465]],13:[[0,469]],16:[[0,470]],29:[[10,463]],12:[[0,468],[24,468],[48,468]],17:[[30,469],[70,482]],
 25:[[51,470]],26:[[0,466]],27:[[0,450]]};
const ROTATIONS={
 12:[[0,2],[24,6],[48,2]],25:[[30,0],[96,2]],26:[[0,6]],27:[[0,4]],37:[[60,2]]
};
// Sprite row convention: S, SE, E, NE, N, NW, W, SW.
const PARTNER_ROTATIONS={26:[[0,6]],27:[[0,4]],30:[[0,6]],37:[[60,6]]};
export const EXIT_LINKS=Object.freeze({
 hero:[{x:164,y:196},{x:108,y:196},{x:52,y:196}],
 partner:[{x:188,y:196},{x:132,y:196},{x:76,y:196}]
});
// Validate coordinates before entering the production path sampler.
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const actor=p=>point(p)&&Number.isInteger(p.row)&&p.row>=0&&p.row<8;
export function supportsAwakeningTimeline(quiz){
 const s=quiz?.awakening;
 return Array.isArray(s)&&s.length===38&&s.slice(0,10).every(x=>x?.scene==="dark")&&
 s.slice(10).every(x=>x?.scene==="woods")&&s[22].nameInput===true&&
 s[27].arrival===true&&s[28].speaker==="butterfree"&&
 s[37].speaker==="partner"&&Array.isArray(quiz.butterfreePath)&&quiz.butterfreePath.length===9&&quiz.butterfreePath.every(point)&&
 ["hero","partner","butterfree"].every(role=>actor(quiz.wakeActors?.[role]));
}
export function pathDistance(path){
 let n=0;for(let i=1;i<path.length;i++)n+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return n;
}
export function samplePath(path,distance,finalRow){
 // A path with no travel must preserve its starting point and facing.
 // In particular, the first animation frame must not jump to the destination
 // when duplicate or zero-length segments precede the first real movement.
 let remaining=Number.isFinite(distance)?Math.max(0,distance):0;
 if(remaining===0)return {...path[0],row:path[0].row??finalRow,walking:path.length>1&&pathDistance(path)>0};
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(length>0&&remaining<length)return {x:a.x+dx*remaining/length,y:a.y+dy*remaining/length,
   row:(Math.round(Math.atan2(dx,dy)*4/Math.PI)+8)%8,walking:true};
  remaining-=length;
 }
 return {...path.at(-1),row:finalRow,walking:false};
}
const arrivalSpeed=.065; // retained presentation speed; native fixed-point conversion unverified
const exitSpeed=arrivalSpeed*384/256;
// GS178 s0: hero walks first after WAIT(1), while the partner walks after
// AWAIT_CUE(6). Its exact synchronization is not yet recovered from B24P.
// Keep their elapsed movement independent so the partner does not appear
// to move simultaneously with the hero.
export const EXIT_LEAD_MS=FRAME_MS;
export const EXIT_PARTNER_DELAY_MS=15*FRAME_MS;
export function butterfreeDistressRow(elapsed){
 const tick=Math.floor((Number.isFinite(elapsed)?Math.max(0,elapsed):0)/FRAME_MS+1e-9);
 return [6,0,2,0][Math.floor(tick/30)%4];
}
function direction(role,step,tick,initial){
 const table=role==="hero"?ROTATIONS:PARTNER_ROTATIONS;
 let row=initial;
 for(const [key,events] of Object.entries(table)){
  if(Number(key)>step)break;
  for(const [at,next] of events)if(Number(key)<step||at<=tick)row=next;
 }
 return row;
}
// Presentation fallback for GS178 JUMP_HAPPY_FUNC / JUMP_ANGRY_FUNC.
// Native jump trajectory is not yet certified. Reuse the idle sprite and
// return to the exact ground position; no walking or collision is introduced.
export function reactionLift(tick,duration=18,height=5){
 if(!Number.isFinite(tick)||tick<=0||tick>=duration)return 0;
 return Math.round(height*4*(tick/duration)*(1-tick/duration));
}
export function awakeningFrame(quiz,step,elapsed,finished=false){
 elapsed=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 const tick=elapsed/FRAME_MS;
 const supported=supportsAwakeningTimeline(quiz);
 const result={blocked:false,done:false,cues:[],actors:{}};
 if(!supported||!Number.isInteger(step)||step<0||step>=quiz.awakening.length)return result;
 const start=quiz.wakeActors;
 const butterflyEnd=quiz.butterfreePath.at(-1);
 if(finished){
  const departure={hero:EXIT_LEAD_MS,partner:EXIT_PARTNER_DELAY_MS};
  for(const role of ["hero","partner"]){
   const depart=departure[role],walkingTime=Math.max(0,elapsed-depart);
   result.actors[role]=elapsed<depart?{...start[role],row:direction(role,37,Infinity,start[role].row),walking:false}:samplePath([{...start[role],row:direction(role,37,Infinity,start[role].row)},...EXIT_LINKS[role]],walkingTime*exitSpeed,6);
  }
  result.actors.butterfree={...start.butterfree,...butterflyEnd,row:butterfreeDistressRow(elapsed),walking:false};
  result.done=elapsed>=Math.max(...Object.values(departure))&&!result.actors.hero.walking&&!result.actors.partner.walking;
  result.blocked=!result.done;return result;
 }
 const rotationFrames=step===12?12:step===25?12:step===26?4:step===27?10:step===37?4:0;
 const minFrames=Math.max((WAITS[step]??0)+rotationFrames,step===10?1:step===13?5:0);
 result.blocked=tick<minFrames;
 result.cues=(CUES[step]??[]).filter(([at])=>tick>=at).map(([at,id])=>({key:step+":"+at+":"+id,id}));
 const stop=step===10?[1,465]:step===13?[5,469]:null;
 if(stop&&tick>=stop[0])result.cues.push({key:step+":partner-stop:"+stop[1],id:stop[1],stop:true});
 if(step<10)return result;
 for(const role of ["hero","partner"])result.actors[role]={...start[role],row:direction(role,step,tick,start[role].row),walking:false};
 // Happy reaction precedes the partner's comment about the hero's name.
 if(step===23){
  result.actors.partner.y-=reactionLift(tick);
  result.blocked||=tick<18;
 }
 if(step>=27){
  result.actors.butterfree=step===27?samplePath(quiz.butterfreePath,elapsed*arrivalSpeed,0):{...start.butterfree,...butterflyEnd,row:0,walking:false};
  // The arrival fanfare must end at the destination; repeating the audio
  // during the subsequent Butterfree dialogue would contradict GS178 g1 s1.
  // A one-shot stop command is keyed separately from the initial start cue.
  if(step===27&&!result.actors.butterfree.walking)result.cues.push({key:"27:arrival-stop:450",id:450,stop:true});
  // GS178 g1 s1: after the second cue 7, SET_DIR_WAIT loops W,S,E,S.
  // The dialogue adapter starts this loop at the final message; the exact
  // concurrent cue delivery remains unverified against native execution.
  if(step===36){
   result.actors.butterfree.y-=reactionLift(tick,18,4);
   result.blocked||=tick<18;
  }
  if(step===37)result.actors.butterfree.row=butterfreeDistressRow(elapsed);
  result.blocked||=result.actors.butterfree.walking;
 }
 return result;
}
