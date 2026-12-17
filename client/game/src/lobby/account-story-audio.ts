// Original PMD song IDs. Night is deliberately quiet; the dawn resumes the base cue.
export const ACCOUNT_STORY_AUDIO={rescue:103,base:1,confirm:302,back:303,text:305,reward:52} as const;
export function accountStoryMusic(step:number):number|null{
 if(step===29)return 10; // GS9 g30/g31 MUS_THERES_TROUBLE
 if(step===23)return 120; // GS182 MUS_MT_STEEL
 if(step===24)return 4; // GS162 g2 MUS_DREAM
 if(step===25)return null; // GS12 g20 initial silence
 if(step===28)return 7; // Pokemon Square
 if(step===27)return ACCOUNT_STORY_AUDIO.rescue; // GS9 g28
 if(step===26)return ACCOUNT_STORY_AUDIO.base; // GS12 g20/21 base
 if(step===16||step===17)return 14;
 if(step===18)return null;
 if(step===11)return 114; // GS181: MUS_IN_THE_DEPTHS_OF_THE_PIT
 if(step===19)return 4; // GS162 g1 MUS_DREAM
 if(step>=20&&step<=22)return ACCOUNT_STORY_AUDIO.base; // GS180 g1 BGM_SWITCH(MUS_THUNDERWAVE_CAVE)
 return !Number.isInteger(step)||step<0||step>=16||step===6?null:step<3||step===12?ACCOUNT_STORY_AUDIO.rescue:ACCOUNT_STORY_AUDIO.base;
}
type AudioStatus={kind:"blocked"|"missing"|"ready";id:number;channel:"music"|"effect"};
export function createAccountStoryAudio(musicVolume:number,effectsVolume:number,report:(status:AudioStatus)=>void,makeAudio:()=>HTMLAudioElement=()=>new Audio()){
 const root="/dungeon/awakening/audio/";
 const music=makeAudio(),effect=makeAudio();
 music.loop=true;music.preload="auto";effect.preload="auto";
 const clamp=(n:number)=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
 music.volume=clamp(musicVolume);effect.volume=clamp(effectsVolume);
 type Lane={audio:HTMLAudioElement;id:number|null;version:number;failed:boolean;pending:boolean;channel:"music"|"effect";format:"ogg"|"webm"|"mp3"};
 const bgm:Lane={audio:music,id:null,version:0,failed:false,pending:false,channel:"music",format:"webm"};
 const sfx:Lane={audio:effect,id:null,version:0,failed:false,pending:false,channel:"effect",format:"webm"};
 let active=true,fadeTimer:ReturnType<typeof setInterval>|undefined,effectFade:ReturnType<typeof setInterval>|undefined;
 const sceneLanes=new Map<number,Lane>();
 function notify(lane:Lane,kind:AudioStatus["kind"]){if(active&&lane.id!==null)report({kind,id:lane.id,channel:lane.channel});}
 function source(lane:Lane,id:number,format:Lane["format"]){
  ++lane.version;lane.pending=false;lane.failed=false;lane.format=format;lane.id=id;
  const audio=lane.audio;
  audio.onerror=null;audio.pause();
  if(format==="ogg")audio.src="/dungeon/reunion-audio/"+id+".ogg";else audio.src=root+id+"."+format;
  const version=lane.version;
  audio.onerror=()=>{if(active&&lane.version===version)fallback(lane);};
  audio.load();
 }
 function fallback(lane:Lane){
  if(!active||lane.id===null||lane.audio.volume===0||lane.failed)return;
  if(lane.format==="ogg"){source(lane,lane.id,"webm");play(lane);}
  else if(lane.format==="webm"){source(lane,lane.id,"mp3");play(lane);}
  else{++lane.version;lane.pending=false;lane.failed=true;notify(lane,"missing");}
 }
 function play(lane:Lane){
  if(!active||lane.id===null||lane.audio.volume===0||lane.failed||lane.pending)return;
  const version=lane.version;
  lane.pending=true;
  void lane.audio.play().then(()=>{
   if(!active||lane.version!==version)return;
   lane.pending=false;notify(lane,"ready");
  }).catch((error:unknown)=>{
   if(!active||lane.version!==version)return;
   lane.pending=false;
   const name=error instanceof Error?error.name:"";
   if(name==="AbortError")return;
   if(name==="NotAllowedError"){notify(lane,"blocked");return;}
   fallback(lane);
  });
 }
 function resume(){if(active&&bgm.id!==null&&music.paused)play(bgm);}
 function retry(){
  if(!active||bgm.id===null)return;
  // A user gesture can recover both autoplay rejection and a repaired local file.
  if(bgm.failed)source(bgm,bgm.id,bgm.id===103?"ogg":"webm");
  resume();
 }
 function cancelFade(){if(fadeTimer!==undefined){clearInterval(fadeTimer);fadeTimer=undefined;}music.volume=clamp(musicVolume);}
 function stop(lane:Lane){
  ++lane.version;lane.pending=false;lane.failed=false;lane.id=null;
  const a=lane.audio;a.onerror=null;a.pause();a.removeAttribute("src");a.load();
 }
 function cancelEffectFade(){if(effectFade!==undefined){clearInterval(effectFade);effectFade=undefined;}effect.volume=clamp(effectsVolume);}
 function stopSceneCues(){for(const lane of sceneLanes.values())stop(lane);sceneLanes.clear();}
 return {
  stopSceneCues,
  sceneCue(id:number){
   if(!active||effect.volume===0||![450,451,457,470,501].includes(id))return;
   let lane=sceneLanes.get(id);
   if(!lane){const a=makeAudio();a.preload="auto";a.volume=effect.volume;lane={audio:a,id:null,version:0,failed:false,pending:false,channel:"effect",format:"webm"};sceneLanes.set(id,lane);}
   source(lane,id,"ogg");play(lane);
  },
  fadeCue(id:number,ticks:number){
   if(!active||sfx.id!==id)return;
   cancelEffectFade();const start=Date.now(),duration=Math.max(1,ticks*1000/60),version=sfx.version;
   effectFade=setInterval(()=>{if(!active||sfx.version!==version){cancelEffectFade();return;}const p=Math.min(1,(Date.now()-start)/duration);effect.volume=clamp(effectsVolume)*(1-p);if(p===1){stop(sfx);cancelEffectFade();}},25);
  },
  fadeMusic(ticks:number){cancelFade();const start=Date.now(),duration=Math.max(1,ticks*1000/60);fadeTimer=setInterval(()=>{const p=Math.min(1,(Date.now()-start)/duration);music.volume=clamp(musicVolume)*(1-p);if(p===1){clearInterval(fadeTimer);fadeTimer=undefined;music.pause();}},25);},
  setStep(step:number){
   cancelFade();
   const wanted=accountStoryMusic(step);
   if(bgm.id!==wanted){
    if(wanted===null)stop(bgm);else source(bgm,wanted,wanted===103?"ogg":"webm");
   }
   resume();
  },
  resume,retry,
  cue(id:number){
   cancelEffectFade();if(!active||effect.volume===0)return;
   if(sfx.id!==id||sfx.failed)source(sfx,id,"webm");
   else{++sfx.version;sfx.pending=false;effect.pause();const version=sfx.version;effect.onerror=()=>{if(active&&sfx.version===version)fallback(sfx);};}
   try{effect.currentTime=0;}catch{/* Not yet seekable. */}
   play(sfx);
  },
  dispose(){active=false;cancelFade();cancelEffectFade();stopSceneCues();stop(bgm);stop(sfx);}
 };
}
