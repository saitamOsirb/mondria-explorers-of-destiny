import {startAccountGroundScene,type AccountGroundController} from "./account-ground-story.js";
import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {activeGamepad} from "../../../src/shared/browser/gamepad/gamepad-device.js";
import {createAccountStoryAudio} from "./account-story-audio.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
type Page={speakerSlot:number;text:string;waitFrames:number;mode?:"dark"|"thought"|"dialogue";cues?:{id:number;at:number}[]};
type ShotPage=Page&{take:number;musicStep:number;entry:boolean;choices?:{target:number;text:string}[];next?:number|null;nicknamePrompt?:boolean;automatic?:boolean;dream?:boolean;portraitExpression?:0|12;localized?:boolean};
export function steelArrivalPages(raw:unknown,retry:boolean,partner:number):Page[]{
 const p=raw as {version:number;scene:string;sourceCommit:string;variants:Record<string,{map:number;group:number;music:string;pages:Record<string,Page[]>}>};
 const g=p?.variants?.[retry?"retry":"entry"];
 if(p?.version!==1||p.scene!=="mt-steel"||p.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||g?.map!==182||g.group!==(retry?2:1)||g.music!=="MUS_MT_STEEL")throw Error("Invalid Mt. Steel reference");
 const pages=g.pages?.[nativePartnerTalkKind(partner)];
 if(!Array.isArray(pages)||pages.map(x=>x?.speakerSlot).join(",")!=="1,1,-1,2,1"||pages.some(x=>typeof x.text!=="string"||!x.text.trim()||x.text.length>4096||!Number.isSafeInteger(x.waitFrames)||x.waitFrames<0||x.waitFrames>600||x.cues!==undefined&&(!Array.isArray(x.cues)||x.cues.length>32||x.cues.some(c=>!c||!Number.isSafeInteger(c.id)||c.id<0||c.id>999||!Number.isSafeInteger(c.at)||c.at<0||c.at>x.waitFrames))))throw Error("Invalid Mt. Steel pages");
 return pages;
}
export function steelChapterPages(raw:unknown,retry:boolean,partner:number):ShotPage[]{
 const entry=steelArrivalPages(raw,retry,partner);
 const data=raw as {prelude?:Record<string,{map:number;group:number;pages:Page[];fadeInFrames?:number;sleepFrames?:number;fadeOutFrames?:number;tailFrames?:number;cue?:number;fadeCue?:number;shakeAt?:number;shakeChangeAt?:number;portraitAt?:number;portraitExpression?:number}>};
 const group=(key:string,map:number,nativeGroup:number,slots:string,offset:number):ShotPage[]=>{
  const g=data.prelude?.[key];
  if(g?.map!==map||g.group!==nativeGroup||!Array.isArray(g.pages)||g.pages.map(p=>p?.speakerSlot).join(",")!==slots)throw Error("Missing Mt. Steel prelude "+key);
  return g.pages.map((p,i)=>{
   if(typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||!Number.isSafeInteger(p.waitFrames)||p.waitFrames<0||p.waitFrames>600||!["dark","thought","dialogue"].includes(p.mode??"")||!Array.isArray(p.cues)||p.cues.length>32||p.cues.some(c=>!Number.isSafeInteger(c.id)||c.id<0||c.id>999||!Number.isSafeInteger(c.at)||c.at<0||c.at>p.waitFrames))throw Error("Invalid Mt. Steel prelude page");
   return {...p,take:offset+i,musicStep:key==="dream"?24:key==="briefing"&&i<4?25:26,entry:false};
  });
 };
 const night=data.prelude?.night,dream=data.prelude?.dream;
 if(!retry&&(night?.map!==12||night.group!==2||!Array.isArray(night.pages)||night.pages.length!==0||night.fadeInFrames!==60||night.sleepFrames!==120||night.fadeOutFrames!==60||night.cue!==3||dream?.fadeInFrames!==60||dream.fadeOutFrames!==60||dream.tailFrames!==30||dream.fadeCue!==453||dream.shakeAt!==7||dream.shakeChangeAt!==8||dream.portraitAt!==8||dream.portraitExpression!==12))throw Error("Missing original night and dream contract; run gba:mt-steel:install-local");
 const prelude:ShotPage[]=retry?group("defeat",12,21,"-1",300):[
  {speakerSlot:-1,text:"",waitFrames:0,take:90,musicStep:25,entry:false,automatic:true},
  ...group("dream",162,2,Array(12).fill(0).join(","),180).map((p,i)=>({...p,dream:true,...(i>=8?{portraitExpression:(i===8?12:0) as 0|12}:{})})),
  {speakerSlot:-1,text:"",waitFrames:0,take:192,musicStep:24,entry:false,automatic:true},
  ...group("briefing",12,20,"-1,-1,-1,-1,-1,2,2,2,2,2,2,2,2,0,0,0",200).map((p,i)=>{
   // Sector 1 runs concurrently with the hero. Preserve its two
   // fanfares at the entity-selection and second departure cue.
   if(i===4)return {...p,waitFrames:Math.max(p.waitFrames,145),cues:[...(p.cues??[]),{id:454,at:30}].sort((a,b)=>a.at-b.at)};
   if(i===11)return {...p,waitFrames:Math.max(p.waitFrames,30)};
   if(i===13)return {...p,waitFrames:p.waitFrames+8,cues:[{id:486,at:18},...(p.cues??[]).map(c=>({...c,at:c.at+8}))].sort((a,b)=>a.at-b.at)};
   return p;
  })
 ];
 return [...prelude,...entry.map((p,i)=>({...p,take:i,musicStep:23,entry:true}))];
}
export function applySteelDreamSpanish(pages:ShotPage[],raw:unknown):ShotPage[]{
 const data=raw as {version?:number;scene?:string;language?:string;sourceCommit?:string;romMd5?:string;referencePages?:string[];pages?:Page[]};
 const dream=pages.filter(p=>p.dream);
 if(data?.version!==1||data.scene!=="mt-steel-dream"||data.language!=="es"||data.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||data.romMd5!=="9837da1fdfe900c52f2109d9718d4e85"||dream.length!==12||data.referencePages?.length!==12||data.pages?.length!==12)throw Error("Invalid Spanish dream package");
 const translated=data.pages;
 for(let i=0;i<12;i++){const p=translated[i],original=dream[i]!;if(!p||data.referencePages[i]!==original.text||typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||p.speakerSlot!==original.speakerSlot||p.mode!==original.mode||p.waitFrames!==original.waitFrames||JSON.stringify(p.cues)!==JSON.stringify(original.cues))throw Error("Spanish dream reference mismatch");}
 let i=0;return pages.map(p=>p.dream?{...p,text:translated[i++]!.text,localized:true}:p);
}
type ReturnSegment={pages:Page[];choices:{target:number;text:string}[];next:number|null};
function steelReturnPages(raw:unknown,step:number,partner:number){
 if(step>=3)return steelFollowupPages(raw,step,partner);
 const data=raw as {version:number;scene:string;sourceCommit:string;returnStory?:{map:number;group:number;rewards:{table:number;poke:number;items:number[]};variants:Record<string,{before:Page[];graph:Record<string,ReturnSegment>}>;nextDream:Page[];dawn:Page[]}};
 const r=data.returnStory,variant=r?.variants?.[nativePartnerTalkKind(partner)];
 if(data.version!==1||data.scene!=="mt-steel"||data.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||r?.map!==9||r.group!==28||r.rewards?.table!==6||r.rewards.poke!==500||r.rewards.items?.join(",")!=="20,73"||!variant)throw Error("Invalid Mt. Steel return");
 const validate=(pages:Page[],count:number,take:number,musicStep:number):ShotPage[]=>{
  if(!Array.isArray(pages)||pages.length!==count||pages.some(p=>!p||typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||!Number.isInteger(p.speakerSlot)||p.speakerSlot< -1||p.speakerSlot>5||!Number.isSafeInteger(p.waitFrames)||p.waitFrames<0||p.waitFrames>600||!Array.isArray(p.cues)||p.cues.some(c=>!Number.isInteger(c.id)||c.id<0||c.id>999||!Number.isInteger(c.at)||c.at<0||c.at>p.waitFrames)))throw Error("Invalid return pages");
  return pages.map(p=>({...p,take,musicStep,entry:false}));
 };
 const targets:Record<string,number[]>={start:[27,28],28:[29,30],29:[27],30:[32,32],32:[33,33],33:[27],27:[]};
 const expected:Record<string,number>={"27":17,"28":1,"29":1,"30":4,"32":1,"33":1,"start":8};
 const graph:Record<string,ShotPage[]>={};
 for(const [key,list] of Object.entries(targets)){
  const g=variant.graph?.[key];
  if(!g||!Array.isArray(g.choices)||g.choices.some(c=>!c||typeof c.text!=="string"||!c.text.trim()||c.text.length>120)|| (g.choices.length?g.choices.map(c=>c.target):g.next===null?[]:[g.next]).join(",")!==list.join(","))throw Error("Invalid return branch");
  const pages=validate(g.pages,expected[key]!,401,27);
  pages[pages.length-1]={...pages.at(-1)!,choices:g.choices,next:g.next};graph[key]=pages;
 }
 if(step===0)return {pages:validate(variant.before,26,400,27),graph};
 if(step===1)return {pages:graph.start!,graph};
 if(step===2)return {pages:[...validate(r.nextDream,10,100,24),...validate(r.dawn,1,300,26)],graph};
 throw Error("Invalid return step");
}
function steelFollowupPages(raw:unknown,step:number,partner:number):{pages:ShotPage[];graph:Record<string,ShotPage[]>}{
 const data=raw as {version:number;scene:string;sourceCommit:string;followup?:{morning:{map:number;group:number;variants:Record<string,Record<string,ReturnSegment>>};intro:{map:number;group:number;areas:number[];recruit:number;gifts:Page[];join:ReturnSegment;end:Page[]}}};
 const f=data.followup,v=nativePartnerTalkKind(partner),m=f?.morning,club=f?.intro;
 if(data.version!==1||data.scene!=="mt-steel"||data.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||m?.map!==9||m.group!==29||club?.map!==1||club.group!==9||club.recruit!==81||club.areas?.join(",")!=="12,18,41")throw Error("Invalid Wigglytuff reference");
 const validate=(pages:Page[],count:number,take:number,musicStep:number):ShotPage[]=>{
  if(!Array.isArray(pages)||pages.length!==count||pages.some(p=>!p||typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||!Number.isInteger(p.speakerSlot)||p.speakerSlot< -1||p.speakerSlot>4||!Number.isSafeInteger(p.waitFrames)||p.waitFrames<0||p.waitFrames>600||!Array.isArray(p.cues)||p.cues.some(c=>!Number.isInteger(c.id)||c.id<0||c.id>999||!Number.isInteger(c.at)||c.at<0||c.at>p.waitFrames)))throw Error("Invalid followup pages");
  return pages.map(p=>({...p,take,musicStep,entry:false}));
 };
 const graph:Record<string,ShotPage[]>={};
 if(step===3){
  const counts:Record<string,Record<string,number>>={"1":{"5":2,"6":10,"9":3,"start":14},"2":{"5":2,"6":10,"9":3,"start":14},"3":{"5":2,"6":10,"9":3,"start":14}};
  for(const key of ["start","5","6","9"]){
   const g=m.variants?.[v]?.[key];
   if(!g||!Array.isArray(g.choices)||g.choices.some(c=>!c||typeof c.text!=="string"||!c.text.trim()||c.text.length>120)||g.choices.map(c=>c.target).join(",")!==(key==="start"?"5,6":"")||g.next!==(key==="5"||key==="6"?9:null))throw Error("Invalid morning branch");
   const pages=validate(g.pages,counts[v]![key]!,500,26);pages[pages.length-1]={...pages.at(-1)!,choices:g.choices,next:g.next};graph[key]=pages;
  }
  return {pages:graph.start!,graph};
 }
 if(step===4)return {pages:validate(club.gifts,6,600,28),graph};
 if(step===5){
  const pages=validate(club.join.pages,26,601,28);
  if(!Array.isArray(club.join.choices)||club.join.choices.map(c=>c.target).join(",")!=="0,1"||club.join.choices.some(c=>!c||typeof c.text!=="string"||!c.text.trim()||c.text.length>120))throw Error("Invalid nickname prompt");
  pages[pages.length-1]={...pages.at(-1)!,choices:club.join.choices,nicknamePrompt:true};return {pages,graph};
 }
 if(step===6)return {pages:validate(club.end,6,601,28),graph};
 throw Error("Invalid followup step");
}
// Separate chapter contract: validate pinned source identity, native station,
// exact variant page counts and every field before displaying any new scene.
export function sinisterPreludePages(raw:unknown,step:number,partner:number):ShotPage[]{
 const data=raw as {version?:number;scene?:string;sourceCommit?:string;steps?:Record<string,{map:number;group:number;variants:Record<string,ShotPage[]>}>};
 const group=({0:3,2:23,3:30,4:24,5:31} as Record<number,number>)[step];
 const v=nativePartnerTalkKind(partner),g=data?.steps?.[String(step)],pages=g?.variants?.[v];
 const count=step===3?34:step===5?(String(v)==="1"?28:29):1;
 const takes=step===3?[710,711,712,713]:step===5?[720,721,722]:[700];
 if(!group||data?.version!==1||data.scene!=="sinister-prelude"||data.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||g?.group!==group||g.map!==(group<30?12:9)||!Array.isArray(pages)||pages.length!==count)throw Error("Invalid Sinister Woods prelude");
 for(const p of pages){
  if(!p||typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||!Number.isSafeInteger(p.speakerSlot)||p.speakerSlot< -1||p.speakerSlot>5||!takes.includes(p.take)||!["dark","dialogue"].includes(p.mode??"")||![25,26,29].includes(p.musicStep)||p.entry!==false||!Number.isSafeInteger(p.waitFrames)||p.waitFrames<0||p.waitFrames>600||!Array.isArray(p.cues)||p.cues.length>32||p.cues.some(c=>!Number.isInteger(c.id)||c.id<0||c.id>999||!Number.isInteger(c.at)||c.at<0||c.at>p.waitFrames)||p.choices!==undefined||p.next!==undefined||p.nicknamePrompt!==undefined)throw Error("Invalid prelude page");
 }
 return pages;
}
/** Source-backed dialogue projection on original maps; actor choreography is not yet certified. */
export function mountMtSteelArrival(host:HTMLElement,save:AccountCampaignSave,language:string,retry:boolean,volume:number,effects:number,onFinish:(nickname?:string)=>boolean,onBack:()=>void,returnStep?:number,sinisterStep?:number):{dispose():void}{
 const doc=host.ownerDocument,win=doc.defaultView!,t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 const section=doc.createElement("section");section.style.cssText="position:absolute;inset:0;background:#000;display:grid;place-items:center;overflow:hidden";
 const surface=doc.createElement("div");surface.style.cssText="position:absolute;inset:0;overflow:hidden";const art=doc.createElement("canvas");art.style.cssText="position:absolute;image-rendering:pixelated";surface.append(art);
 const panel=doc.createElement("div");panel.className="explorers-rpg-window";panel.style.cssText="position:absolute;bottom:4%;width:min(90%,720px);padding:20px;box-sizing:border-box";
 const speaker=doc.createElement("strong"),line=doc.createElement("p"),status=doc.createElement("small");line.style.whiteSpace="pre-line";status.setAttribute("role","status");
 const next=doc.createElement("button"),back=doc.createElement("button"),reload=doc.createElement("button");for(const b of [next,back,reload]){b.type="button";b.className="rpg-choice";}
 next.textContent=t("Continuar","Continue","Continuar");back.textContent=t("Volver","Back","Voltar");reload.textContent=t("Reintentar carga","Retry loading","Tentar carregar");
 const choices=doc.createElement("div");choices.className="rpg-choices";const nickname=doc.createElement("input");nickname.type="text";nickname.maxLength=10;nickname.hidden=true;nickname.placeholder="Magnemite";nickname.setAttribute("aria-label",t("Apodo","Nickname","Apelido"));const portrait=doc.createElement("img");portrait.alt="";portrait.hidden=true;portrait.style.cssText="float:left;width:80px;height:80px;image-rendering:pixelated;margin:0 12px 8px 0";panel.append(portrait,speaker,line,status,choices,nickname,doc.createElement("br"),back,reload,next);section.append(surface,panel);host.replaceChildren(section);
 let active=true,pages:ShotPage[]=[],index=0,raf=0,timer=0,pressed=!!activeGamepad(win)?.buttons[0]?.pressed,generation=0;
 let graph:Record<string,ShotPage[]>={},choiceIndex=0;let autoTimer=0;let controller:AccountGroundController|null=null,groundReady=false,waitReady=false,departing=false;
 const audio=createAccountStoryAudio(volume,effects,()=>{});const cueTimers:number[]=[];
 function clearCues(){for(const id of cueTimers)win.clearTimeout(id);cueTimers.length=0;}
 function refresh(){const ready=groundReady&&waitReady&&!departing;
  const p=pages[index];
  if(p?.automatic){panel.style.visibility=reload.hidden?"hidden":"visible";next.disabled=true;if(ready&&!autoTimer){autoTimer=win.setTimeout(()=>{autoTimer=0;if(active&&pages[index]===p&&groundReady&&waitReady){index++;paint();}},0);}return;}
  if(p?.dream||(p&&p.take>=201&&p.take<=215))panel.style.visibility=ready||!reload.hidden?"visible":"hidden";else panel.style.visibility="visible";next.disabled=!ready;const buttons=[...choices.querySelectorAll<HTMLButtonElement>("button")];for(const b of buttons)b.disabled=!ready;next.hidden=buttons.length>0;if(ready)(buttons[choiceIndex]??next).focus({preventScroll:true});}
 function startGround(){controller?.dispose();controller=startAccountGroundScene(doc,art,sinisterStep===undefined?"mt-steel-arrival":"sinister-prelude",save,(state,reason)=>{if(!active)return;groundReady=state==="ready";if(state==="missing"){status.textContent=reason??"Missing scene assets";reload.hidden=false;panel.style.visibility="visible";}refresh();if(groundReady&&departing){departing=false;if(onFinish()){waitReady=false;refresh();}else {waitReady=true;controller?.setShot(pages[index]!.take);refresh();}}});}
 function paint(){
  nickname.hidden=true;nickname.value="";const p=pages[index]!;
  portrait.hidden=true;portrait.removeAttribute("src");portrait.onload=null;portrait.onerror=null;
  if(p.portraitExpression!==undefined){
   const url="/dungeon/awakening/story-portraits/"+save.hero+"-"+p.portraitExpression+".webp";
   portrait.onload=()=>{if(active&&pages[index]===p)portrait.hidden=false;};
   portrait.onerror=()=>{if(active&&pages[index]===p){portrait.hidden=true;status.textContent=t("Falta el retrato original del sueño. Reinstala los recursos nocturnos.","Dream portrait missing. Reinstall night assets.","Retrato do sonho ausente. Reinstale os recursos noturnos.");reload.hidden=false;}};
   portrait.src=url;
  }win.clearTimeout(timer);win.clearTimeout(autoTimer);autoTimer=0;clearCues();reload.hidden=true;choices.replaceChildren();choiceIndex=0;for(const c of p.choices??[]){const b=doc.createElement("button");b.type="button";b.className="rpg-choice";b.textContent=c.text;b.onclick=()=>{if(!b.disabled)choose(c.target);};choices.append(b);}if(p.take!==192&&!p.dream)audio.setStep(p.musicStep);surface.style.visibility=p.mode==="dark"?"hidden":"visible";speaker.textContent=sinisterStep!==undefined?({0:save.heroName,1:save.partnerName,2:"Gengar",3:"Ekans",4:"Medicham",5:p.take===713?"Pelipper":"Caterpie"} as Record<number,string>)[p.speakerSlot]??"":p.take>=600?({0:save.heroName,1:save.partnerName,2:"Wigglytuff",3:"Magnemite",4:"Magnemite"} as Record<number,string>)[p.speakerSlot]??"":returnStep!==undefined&&p.take>=400?({0:save.heroName,1:save.partnerName,2:"Diglett",3:"Magnemite",4:"Magnemite",5:"Dugtrio"} as Record<number,string>)[p.speakerSlot]??"":p.speakerSlot===0?save.heroName:p.speakerSlot===1?save.partnerName:p.speakerSlot===2?"Dugtrio":"";
  const names=sinisterStep!==undefined?{NAME_0:save.heroName,NAME_1:save.partnerName,NAME_2:"Gengar",NAME_3:"Ekans",NAME_4:"Medicham",NAME_5:p.take===713?"Pelipper":"Caterpie"}:p.take>=600?{NAME_0:save.heroName,NAME_1:save.partnerName,NAME_2:"Wigglytuff",NAME_3:"Magnemite",NAME_4:"Magnemite"}:p.take>=400?{NAME_0:save.heroName,NAME_1:save.partnerName,NAME_2:"Diglett",NAME_3:"Magnemite",NAME_4:"Dugtrio"}:{NAME_0:save.heroName,NAME_1:save.partnerName,NAME_2:"Dugtrio",NAME_3:"Diglett",NAME_4:"Skarmory"};
  line.textContent=p.text.replace(/\{(NAME_[0-5])\}/g,(_,key:string)=>names[key as keyof typeof names]??"").replaceAll("{VALUE_0}","9").replaceAll("{WAIT_PRESS}","\n\n").replace(/\{COLOR [A-Z_]+\}|\{RESET\}|\{CENTER_ALIGN\}/g,"").trim();
  status.textContent=(index+1)+"/"+pages.length+" · "+(p.localized?"Diálogo original ES":t("Diálogo de referencia EN","Reference dialogue EN","Diálogo de referência EN"));next.disabled=true;
  groundReady=false;waitReady=false;refresh();
  const begin=()=>{
   if(!active||pages[index]!==p)return;
   if(p.take===180)audio.setStep(24);
   if(p.take===192){audio.fadeMusic(60);audio.fadeCue(453,60);}
   if(p.entry&&p.take===2&&p.cues===undefined)audio.sceneCue(470);
   const delay=p.take===180&&p.dream?60:0;
   for(const c of p.cues??[])cueTimers.push(win.setTimeout(()=>{if(active&&pages[index]===p)audio.cue(c.id);},(delay+c.at)*1000/60));
   timer=win.setTimeout(()=>{if(active&&pages[index]===p){waitReady=true;refresh();}},(delay+p.waitFrames)*1000/60);
  };
  controller?.setShot(p.take,begin);
 }
 async function load(){
  const g=++generation;win.clearTimeout(timer);win.clearTimeout(autoTimer);autoTimer=0;clearCues();panel.style.visibility="visible";controller?.dispose();controller=null;groundReady=false;waitReady=false;departing=false;next.disabled=true;reload.hidden=true;speaker.textContent="";line.textContent=t("Cargando escena…","Loading scene…","Carregando cena…");
  try{
   const response=await fetch(sinisterStep===undefined?"/dungeon/story-local/mt-steel.json":"/dungeon/story-local/sinister-prelude.json",{cache:"no-cache",signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error("Missing assets");
   const raw:unknown=await response.json();if(!active||g!==generation)return;
   if(sinisterStep!==undefined)pages=sinisterPreludePages(raw,sinisterStep,save.partner);else if(returnStep===undefined){pages=steelChapterPages(raw,retry,save.partner);if(!retry&&language==="es"){const localized=await fetch("/dungeon/story-local/mt-steel-dream-es.json",{cache:"no-cache",signal:AbortSignal.timeout(8000)});if(!localized.ok)throw Error("Run gba:mt-steel:localize-dream");const translated:unknown=await localized.json();if(!active||g!==generation)return;pages=applySteelDreamSpanish(pages,translated);}}else {const result=steelReturnPages(raw,returnStep,save.partner);pages=result.pages;graph=result.graph;}index=0;startGround();paint();
  }catch(error){if(!active||g!==generation)return;line.textContent=sinisterStep!==undefined?t("Faltan recursos de la historia. Ejecuta npm run gba:sinister:install-local. Tu partida sigue guardada.","Story resources missing. Run npm run gba:sinister:install-local. Your save is preserved.","Recursos da história ausentes. Execute npm run gba:sinister:install-local. Seu progresso está salvo."):t("Faltan recursos locales de Monte Acero. Ejecuta npm run gba:mt-steel:install-local y npm run gba:mt-steel:night-assets. Para español ejecuta también gba:mt-steel:localize-dream con tu ROM. Tu partida sigue guardada.","Mt. Steel local assets missing. Run compiler with --install. Your save is preserved.","Recursos locais ausentes. Execute o compilador com --install. Seu progresso está salvo.");status.textContent="";reload.hidden=false;}
 }
 function choose(target:number){const p=pages[index]!;if(p.nicknamePrompt){if(target===0){choices.replaceChildren();nickname.hidden=false;next.hidden=false;nickname.focus();}else if(target===1&&onFinish("")){waitReady=false;refresh();}return;}jump(target);}
 function jump(target:number){const branch=graph[String(target)];if(!branch)return;pages=branch;index=0;paint();}
 function advance(){if(!active||next.disabled||!pages.length)return;audio.resume();const p=pages[index]!;if(!nickname.hidden){const name=nickname.value.trim();if([...name].length>10||/[\p{Cc}\p{Cf}]/u.test(name)){nickname.setCustomValidity("Invalid nickname");nickname.reportValidity();return;}nickname.setCustomValidity("");if(onFinish(name)){waitReady=false;refresh();}return;}if(p.choices?.length){choose(p.choices[choiceIndex]!.target);return;}if(index+1<pages.length){index++;paint();}else if(p.next!==null&&p.next!==undefined){jump(p.next);}else if(sinisterStep!==undefined){if(p.take===700){surface.style.visibility="visible";departing=true;groundReady=false;refresh();controller?.setShot(701);}else if(onFinish()){waitReady=false;refresh();}}else if(returnStep!==undefined){if(onFinish()){waitReady=false;refresh();}}else{departing=true;groundReady=false;refresh();controller?.setShot(5);}}
 next.onclick=advance;back.onclick=onBack;reload.onclick=()=>void load();
 const key=(e:KeyboardEvent)=>{if(e.target===nickname&&e.key!=="Enter")return;if(!e.repeat&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)&&choices.children.length){e.preventDefault();choiceIndex=(choiceIndex+(e.key==="ArrowUp"||e.key==="ArrowLeft"?-1:1)+choices.children.length)%choices.children.length;refresh();return;}if(!e.repeat&&e.target!==back&&e.target!==reload&&["Enter","z","Z"," "].includes(e.key)){e.preventDefault();advance();}};
 win.addEventListener("keydown",key);
 let directionHeld=false;
 function poll(){if(!active)return;const pad=doc.hasFocus()?activeGamepad(win):null;const direction=pad?.buttons[12]?.pressed?-1:pad?.buttons[13]?.pressed?1:0;if(direction&&!directionHeld&&choices.children.length){choiceIndex=(choiceIndex+direction+choices.children.length)%choices.children.length;refresh();}directionHeld=!!direction;const down=!!pad?.buttons[0]?.pressed;if(down&&!pressed)advance();pressed=down;raf=win.requestAnimationFrame(poll);}
 raf=win.requestAnimationFrame(poll);void load();
 return {dispose(){active=false;++generation;win.clearTimeout(timer);win.clearTimeout(autoTimer);clearCues();win.cancelAnimationFrame(raf);win.removeEventListener("keydown",key);controller?.dispose();audio.dispose();section.remove();}};
}
