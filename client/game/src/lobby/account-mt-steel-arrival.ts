import {startAccountGroundScene,type AccountGroundController} from "./account-ground-story.js";
import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {activeGamepad} from "../../../src/shared/browser/gamepad/gamepad-device.js";
import {createAccountStoryAudio} from "./account-story-audio.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
type Page={speakerSlot:number;text:string;waitFrames:number;mode?:"dark"|"thought"|"dialogue";cues?:{id:number;at:number}[]};
type ShotPage=Page&{take:number;musicStep:number;entry:boolean};
export function steelArrivalPages(raw:unknown,retry:boolean,partner:number):Page[]{
 const p=raw as {version:number;scene:string;sourceCommit:string;variants:Record<string,{map:number;group:number;music:string;pages:Record<string,Page[]>}>};
 const g=p?.variants?.[retry?"retry":"entry"];
 if(p?.version!==1||p.scene!=="mt-steel"||p.sourceCommit!=="ce5a84a02e9bc5101977908da470fa85fc59e5ff"||g?.map!==182||g.group!==(retry?2:1)||g.music!=="MUS_MT_STEEL")throw Error("Invalid Mt. Steel reference");
 const pages=g.pages?.[nativePartnerTalkKind(partner)];
 if(!Array.isArray(pages)||pages.map(x=>x?.speakerSlot).join(",")!=="1,1,-1,2,1"||pages.some(x=>typeof x.text!=="string"||!x.text.trim()||x.text.length>4096||!Number.isSafeInteger(x.waitFrames)||x.waitFrames<0||x.waitFrames>600))throw Error("Invalid Mt. Steel pages");
 return pages;
}
export function steelChapterPages(raw:unknown,retry:boolean,partner:number):ShotPage[]{
 const entry=steelArrivalPages(raw,retry,partner);
 const data=raw as {prelude?:Record<string,{map:number;group:number;pages:Page[]}>};
 const group=(key:string,map:number,nativeGroup:number,slots:string,offset:number):ShotPage[]=>{
  const g=data.prelude?.[key];
  if(g?.map!==map||g.group!==nativeGroup||!Array.isArray(g.pages)||g.pages.map(p=>p?.speakerSlot).join(",")!==slots)throw Error("Missing Mt. Steel prelude "+key);
  return g.pages.map((p,i)=>{
   if(typeof p.text!=="string"||!p.text.trim()||p.text.length>4096||!Number.isSafeInteger(p.waitFrames)||p.waitFrames<0||p.waitFrames>600||!["dark","thought","dialogue"].includes(p.mode??"")||!Array.isArray(p.cues)||p.cues.length>32||p.cues.some(c=>!Number.isSafeInteger(c.id)||c.id<0||c.id>999||!Number.isSafeInteger(c.at)||c.at<0||c.at>p.waitFrames))throw Error("Invalid Mt. Steel prelude page");
   return {...p,take:offset+i,musicStep:key==="dream"?24:key==="briefing"&&i<4?25:26,entry:false};
  });
 };
 const prelude=retry?group("defeat",12,21,"-1",300):[
  ...group("dream",162,2,Array(12).fill(0).join(","),100),
  ...group("briefing",12,20,"-1,-1,-1,-1,-1,2,2,2,2,2,2,2,2,0,0,0",200)
 ];
 return [...prelude,...entry.map((p,i)=>({...p,take:i,musicStep:23,entry:true}))];
}
/** Source-backed dialogue projection on original maps; actor choreography is not yet certified. */
export function mountMtSteelArrival(host:HTMLElement,save:AccountCampaignSave,language:string,retry:boolean,volume:number,effects:number,onFinish:()=>boolean,onBack:()=>void):{dispose():void}{
 const doc=host.ownerDocument,win=doc.defaultView!,t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 const section=doc.createElement("section");section.style.cssText="position:absolute;inset:0;background:#071d2d;display:grid;place-items:center;overflow:hidden";
 const surface=doc.createElement("div");surface.style.cssText="position:absolute;inset:0;overflow:hidden";const art=doc.createElement("canvas");art.style.cssText="position:absolute;image-rendering:pixelated";surface.append(art);
 const panel=doc.createElement("div");panel.className="explorers-rpg-window";panel.style.cssText="position:absolute;bottom:4%;width:min(90%,720px);padding:20px;box-sizing:border-box";
 const speaker=doc.createElement("strong"),line=doc.createElement("p"),status=doc.createElement("small");line.style.whiteSpace="pre-line";status.setAttribute("role","status");
 const next=doc.createElement("button"),back=doc.createElement("button"),reload=doc.createElement("button");for(const b of [next,back,reload]){b.type="button";b.className="rpg-choice";}
 next.textContent=t("Continuar","Continue","Continuar");back.textContent=t("Volver","Back","Voltar");reload.textContent=t("Reintentar carga","Retry loading","Tentar carregar");
 panel.append(speaker,line,status,doc.createElement("br"),back,reload,next);section.append(surface,panel);host.replaceChildren(section);
 let active=true,pages:ShotPage[]=[],index=0,raf=0,timer=0,pressed=!!activeGamepad(win)?.buttons[0]?.pressed,generation=0;
 let controller:AccountGroundController|null=null,groundReady=false,waitReady=false,departing=false;
 const audio=createAccountStoryAudio(volume,effects,()=>{});const cueTimers:number[]=[];
 function clearCues(){for(const id of cueTimers)win.clearTimeout(id);cueTimers.length=0;}
 function refresh(){next.disabled=!groundReady||!waitReady||departing;if(!next.disabled)next.focus({preventScroll:true});}
 function startGround(){controller?.dispose();controller=startAccountGroundScene(doc,art,"mt-steel-arrival",save,(state,reason)=>{if(!active)return;groundReady=state==="ready";if(state==="missing"){status.textContent=reason??"Missing scene assets";reload.hidden=false;}refresh();if(groundReady&&departing){departing=false;if(onFinish()){waitReady=false;refresh();}else {waitReady=true;controller?.setShot(pages[index]!.take);refresh();}}});}
 function paint(){
  const p=pages[index]!;clearCues();audio.setStep(p.musicStep);surface.style.visibility=p.mode==="dark"?"hidden":"visible";speaker.textContent=p.speakerSlot===0?save.heroName:p.speakerSlot===1?save.partnerName:p.speakerSlot===2?"Dugtrio":"";
  line.textContent=p.text.replaceAll("{NAME_0}",save.heroName).replaceAll("{NAME_2}","Dugtrio").replaceAll("{NAME_3}","Diglett").replaceAll("{NAME_4}","Skarmory").replaceAll("{VALUE_0}","9").replaceAll("{WAIT_PRESS}","\n\n").replace(/\{COLOR [A-Z_]+\}|\{RESET\}|\{CENTER_ALIGN\}/g,"").trim();
  status.textContent=(index+1)+"/"+pages.length+" · "+t("Diálogo de referencia EN","Reference dialogue EN","Diálogo de referência EN");next.disabled=true;
  groundReady=false;waitReady=false;controller?.setShot(p.take);if(p.entry&&p.take===2)audio.sceneCue(470);
  for(const c of p.cues??[])cueTimers.push(win.setTimeout(()=>{if(active)audio.cue(c.id);},c.at*1000/60));
  timer=win.setTimeout(()=>{if(active){waitReady=true;refresh();}},p.waitFrames*1000/60);
 }
 async function load(){
  const g=++generation;win.clearTimeout(timer);clearCues();controller?.dispose();controller=null;groundReady=false;waitReady=false;departing=false;next.disabled=true;reload.hidden=true;speaker.textContent="";line.textContent=t("Cargando escena…","Loading scene…","Carregando cena…");
  try{
   const response=await fetch("/dungeon/story-local/mt-steel.json",{cache:"no-cache",signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error("Missing assets");
   const raw:unknown=await response.json();if(!active||g!==generation)return;
   pages=steelChapterPages(raw,retry,save.partner);index=0;startGround();paint();
  }catch(error){if(!active||g!==generation)return;line.textContent=t("Faltan recursos locales de Monte Acero. Ejecuta el compilador con --install. Tu partida sigue guardada.","Mt. Steel local assets missing. Run compiler with --install. Your save is preserved.","Recursos locais ausentes. Execute o compilador com --install. Seu progresso está salvo.");status.textContent="";reload.hidden=false;}
 }
 function advance(){if(!active||next.disabled||!pages.length)return;audio.resume();if(index+1<pages.length){index++;paint();}else{departing=true;groundReady=false;refresh();controller?.setShot(5);}}
 next.onclick=advance;back.onclick=onBack;reload.onclick=()=>void load();
 const key=(e:KeyboardEvent)=>{if(!e.repeat&&e.target!==back&&e.target!==reload&&["Enter","z","Z"," "].includes(e.key)){e.preventDefault();advance();}};
 win.addEventListener("keydown",key);
 function poll(){if(!active)return;const down=doc.hasFocus()&&!!activeGamepad(win)?.buttons[0]?.pressed;if(down&&!pressed)advance();pressed=down;raf=win.requestAnimationFrame(poll);}
 raf=win.requestAnimationFrame(poll);void load();
 return {dispose(){active=false;++generation;win.clearTimeout(timer);clearCues();win.cancelAnimationFrame(raf);win.removeEventListener("keydown",key);controller?.dispose();audio.dispose();section.remove();}};
}
