// Source: pret/pmd-red src/sound_names.c (song table indices).
// The association to the generic Mondria reducer is a QA mapping, not an
// exact per-move reconstruction of the GBA battle animation tables.
// 503 and 505 are EVENT_FOOTSTEP sounds used by ground scripts. The inspected
// dungeon ACTION_WALK / DisplayActions_Async path does not explicitly play them.
// Do not substitute a cinematic footstep for ordinary dungeon movement.
export const DUNGEON_CUES=Object.freeze({"music":125,"attack":344,"move":360,"hit":609,"hurt":607,"stairs":341,"pickup":333,"eat":335,"heal":606,"level":200,"clear":52,"fainted":51,"blocked":303});
export const COMBAT_MS=680;
export function combatPlan(action,events,before,after,now){
 const poses=[],effects=[],sounds=[];
 const actors=new Map(before.filter(a=>a.kind==="enemy").map(a=>[a.entityId,a]));
 const hero=before.find(a=>a.kind==="hero"),newHero=after.find(a=>a.kind==="hero")??hero;
 const addPose=(key,motion,delay,duration,dx=0,dy=0,ghost=null)=>poses.push({key,motion,start:now+delay,end:now+delay+duration,dx,dy,ghost});
 const sound=(cue,delay=0)=>sounds.push({cue,at:now+delay});
 const hit=(target,delay,amount,fainted=false)=>effects.push({target,at:now+delay,end:now+delay+300,amount,fainted});
 const outgoing=events.filter(e=>e.type==="hit");
 const partner=after.find(a=>a.kind==="partner")??before.find(a=>a.kind==="partner");
 const partnerHits=events.filter(e=>e.type==="companion-hit");
 if((action.type==="attack"||action.type==="move")&&hero){
  addPose("hero","Attack",0,300,action.dx,action.dy);sound(action.type==="move"?"move":"attack");
  for(const e of outgoing){
   const enemy=actors.get(e.entityId);if(!enemy)continue;
   const fainted=events.some(x=>x.type==="enemy-fainted"&&x.entityId===e.entityId)&&!partnerHits.some(x=>x.entityId===e.entityId);
   addPose("enemy:"+e.entityId,fainted?"Faint":"Hurt",140,310,0,0,fainted?enemy:null);
   hit(enemy,140,e.amount,fainted);sound("hit",140);
  }
 }
 const partnerDelay=outgoing.length?340:action.type==="walk"?210:30;
 for(const e of partnerHits){
  const enemy=actors.get(e.entityId);if(!enemy||!partner)continue;
  addPose("partner","Attack",partnerDelay,300,Math.sign(enemy.x-partner.x),Math.sign(enemy.y-partner.y));sound("attack",partnerDelay);
  const fainted=events.some(x=>x.type==="enemy-fainted"&&x.entityId===e.entityId);
  addPose("enemy:"+e.entityId,fainted?"Faint":"Hurt",partnerDelay+140,310,0,0,fainted?enemy:null);
  hit(enemy,partnerDelay+140,e.amount,fainted);sound("hit",partnerDelay+140);
 }
 const reserveDelay=partnerHits.length?partnerDelay+340:outgoing.length?340:action.type==="walk"?210:30;
 const reserveActions=events.filter(e=>e.type==="reserve-move"||e.type==="reserve-hit");
 for(const e of reserveActions){
  const ally=after.find(a=>a.kind==="reserve"&&a.entityId===e.actorId)??before.find(a=>a.kind==="reserve"&&a.entityId===e.actorId),enemy=actors.get(e.entityId);
  if(!ally)continue;
  if(e.type==="reserve-move"||!reserveActions.some(x=>x.type==="reserve-move"&&x.actorId===e.actorId)){
   addPose("reserve:"+e.actorId,"Attack",reserveDelay,300,e.dx??Math.sign((enemy?.x??ally.x)-ally.x),e.dy??Math.sign((enemy?.y??ally.y)-ally.y));sound("attack",reserveDelay);
  }
  if(enemy){const fainted=events.some(x=>x.type==="enemy-fainted"&&x.entityId===e.entityId);addPose("enemy:"+e.entityId,fainted?"Faint":"Hurt",reserveDelay+140,310,0,0,fainted?enemy:null);hit(enemy,reserveDelay+140,e.amount,fainted);}
 }
 const enemyDelay=reserveActions.length?reserveDelay+340:reserveDelay;
 let counter=false;
 for(const e of events){
  if(e.type==="enemy-hit"&&newHero){
   const enemy=actors.get(e.entityId);
   if(enemy){addPose("enemy:"+e.entityId,"Attack",enemyDelay,240,Math.sign(newHero.x-enemy.x),Math.sign(newHero.y-enemy.y));counter=true;}
   addPose("hero","Hurt",enemyDelay+110,230);
   hit(newHero,enemyDelay+110,e.amount);sound("hurt",enemyDelay+110);
  }else if(e.type==="enemy-hit-reserve"){
   const ally=after.find(a=>a.kind==="reserve"&&a.entityId===e.targetId)??before.find(a=>a.kind==="reserve"&&a.entityId===e.targetId),enemy=actors.get(e.entityId);
   if(ally){if(enemy)addPose("enemy:"+e.entityId,"Attack",enemyDelay,240,Math.sign(ally.x-enemy.x),Math.sign(ally.y-enemy.y));addPose("reserve:"+e.targetId,"Hurt",enemyDelay+110,230);hit(ally,enemyDelay+110,e.amount);sound("hurt",enemyDelay+110);}
  }else if(e.type==="enemy-hit-companion"){
   const enemy=actors.get(e.entityId);
   if(partner){
    if(enemy){addPose("enemy:"+e.entityId,"Attack",enemyDelay,240,Math.sign(partner.x-enemy.x),Math.sign(partner.y-enemy.y));counter=true;}
    const fainted=events.some(x=>x.type==="companion-fainted");
    addPose("partner",fainted?"Faint":"Hurt",enemyDelay+110,310);
    hit(partner,enemyDelay+110,e.amount,fainted);sound("hurt",enemyDelay+110);
   }
  }else if(e.type==="floor-changed")sound("stairs");
  else if(e.type==="item-picked")sound("pickup",80);
  else if(e.type==="item-used")sound(e.kind==="ration"?"eat":"heal",40);
  else if(e.type==="level-up")sound("level",420);
  else if(e.type==="cleared")sound("clear");
  else if(e.type==="fainted")sound("fainted",counter?Math.max(COMBAT_MS,enemyDelay+420):0);
  else if(e.type==="starved"||e.type==="trap-triggered")sound("hurt",90);
 }
 const duration=Math.max(240,...poses.map(p=>p.end-now),...effects.map(p=>p.end-now),...sounds.map(p=>p.at-now+40));
 return {poses,effects,sounds,duration};
}
export function createDungeonAudio({formats,muted=false,musicVolume=.7,effectsVolume=.85,audioBase="/audio/",musicId=DUNGEON_CUES.music,musicLabel="Tiny Woods",locale="en",report=()=>{},makeAudio=()=>new Audio()}){
 let music=null,enabled=!muted,active=true,pending=false,musicIndex=0,musicGeneration=0;const voices=new Set(),missing=new Set();
 const tr=(es,en,pt)=>locale==="es"?es:locale==="pt-BR"?pt:en;
 const cueId=cue=>cue==="music"?musicId:DUNGEON_CUES[cue];
 const list=cue=>formats[cueId(cue)]??[];
 function url(cue,format){return audioBase+cueId(cue)+"."+format;}
 function unavailable(cue){if(!missing.has(cue)){missing.add(cue);report(tr("Falta audio local: ","Missing local audio: ","Falta áudio local: ")+cue+" ("+cueId(cue)+")");}}
 function playMusic(){
  if(!active||!enabled||pending||music&&!music.paused)return;
  const choices=list("music");if(!choices.length){unavailable("music");return;}
  if(!music){music=makeAudio();music.loop=true;music.volume=musicVolume;music.src=url("music",choices[musicIndex]);
   const voice=music,generation=musicGeneration;
   music.onerror=()=>{if(!active||generation!==musicGeneration)return;if(++musicIndex<choices.length){voice.src=url("music",choices[musicIndex]);pending=false;playMusic();}else unavailable("music");};}
  const voice=music,generation=musicGeneration;
  pending=true;
  voice.play().then(()=>{if(generation!==musicGeneration)return;pending=false;if(!active||!enabled)voice.pause();else report(musicLabel+" · "+choices[musicIndex].toUpperCase());}).catch(e=>{if(generation!==musicGeneration)return;pending=false;if(active&&enabled)report(tr("Música: ","Music: ","Música: ")+e.name+tr(" · activa el sonido con una tecla o clic"," · activate sound with a key/click"," · ative o som com uma tecla ou clique"));});
 }
 function cue(name){
  if(!active||!enabled)return;
  const choices=list(name);if(!choices.length){unavailable(name);return;}
  if(voices.size>=8){const oldest=voices.values().next().value;oldest.pause();voices.delete(oldest);}
  const voice=makeAudio();let i=0;voices.add(voice);voice.volume=effectsVolume;
  const finish=()=>{voices.delete(voice);voice.onended=voice.onerror=null;};
  voice.onended=finish;voice.onerror=()=>{if(!active||!enabled){finish();return;}if(++i<choices.length){voice.src=url(name,choices[i]);voice.play().catch(finish);}else{unavailable(name);finish();}};
  voice.src=url(name,choices[i]);voice.play().catch(finish);
 }
 function setMusic(id){if(!active||id===musicId)return;if(!Number.isInteger(id)||id<0)throw Error("Invalid music ID");++musicGeneration;if(music){music.onerror=null;music.pause();}music=null;pending=false;musicIndex=0;musicId=id;missing.delete("music");if(enabled)playMusic();}
 return {playMusic,setMusic,cue,get enabled(){return enabled;},toggle(){enabled=!enabled;if(enabled)playMusic();else{music?.pause();for(const v of voices)v.pause();voices.clear();}return enabled;},stopMusic(){music?.pause();},stop(){active=false;music?.pause();for(const v of voices)v.pause();voices.clear();}};
}
