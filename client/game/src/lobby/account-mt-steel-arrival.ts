import {nativePartnerTalkKind} from "./account-partner-talk.js";
import {activeGamepad} from "../../../src/shared/browser/gamepad/gamepad-device.js";
import {createAccountStoryAudio} from "./account-story-audio.js";
import type {AccountCampaignSave} from "./account-save-selector.js";
type Page={speakerSlot:number;text:string;waitFrames:number};
export function steelArrivalPages(raw:unknown,retry:boolean,partner:number):Page[]{
 const p=raw as {version:number;scene:string;sourceCommit:string;variants:Record<string,{map:number;group:number;music:string;pages:Record<string,Page[]>}>};
 const g=p?.variants?.[retry?"retry":"entry"];
 if(p?.version!==1||p.scene!=="mt-steel"||p.sourceCommit!=="69fd3c11cb8d90fc727984344ef5f3e90226f2c8"||g?.map!==182||g.group!==(retry?2:1)||g.music!=="MUS_MT_STEEL")throw Error("Invalid Mt. Steel reference");
 const pages=g.pages?.[nativePartnerTalkKind(partner)];
 if(!Array.isArray(pages)||pages.map(x=>x?.speakerSlot).join(",")!=="1,1,-1,2,1"||pages.some(x=>typeof x.text!=="string"||!x.text.trim()||x.text.length>4096||!Number.isSafeInteger(x.waitFrames)||x.waitFrames<0||x.waitFrames>600))throw Error("Invalid Mt. Steel pages");
 return pages;
}
/** Transitional presentation on the original map; actor choreography is not yet certified. */
export function mountMtSteelArrival(host:HTMLElement,save:AccountCampaignSave,language:string,retry:boolean,volume:number,effects:number,onFinish:()=>boolean,onBack:()=>void):{dispose():void}{
 const doc=host.ownerDocument,win=doc.defaultView!,t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 const section=doc.createElement("section");section.style.cssText="position:absolute;inset:0;background:#071d2d;display:grid;place-items:center;overflow:hidden";
 const art=doc.createElement("img");art.alt="Mt. Steel";art.style.cssText="position:absolute;width:100%;height:100%;object-fit:contain;image-rendering:pixelated";
 const panel=doc.createElement("div");panel.className="explorers-rpg-window";panel.style.cssText="position:absolute;bottom:4%;width:min(90%,720px);padding:20px;box-sizing:border-box";
 const speaker=doc.createElement("strong"),line=doc.createElement("p"),status=doc.createElement("small");line.style.whiteSpace="pre-line";status.setAttribute("role","status");
 const next=doc.createElement("button"),back=doc.createElement("button"),reload=doc.createElement("button");for(const b of [next,back,reload]){b.type="button";b.className="rpg-choice";}
 next.textContent=t("Continuar","Continue","Continuar");back.textContent=t("Volver","Back","Voltar");reload.textContent=t("Reintentar carga","Retry loading","Tentar carregar");
 panel.append(speaker,line,status,doc.createElement("br"),back,reload,next);section.append(art,panel);host.replaceChildren(section);
 let active=true,pages:Page[]=[],index=0,raf=0,timer=0,pressed=!!activeGamepad(win)?.buttons[0]?.pressed,generation=0;
 const audio=createAccountStoryAudio(volume,effects,()=>{});
 function paint(){
  const p=pages[index]!;speaker.textContent=p.speakerSlot===1?save.partnerName:"Dugtrio";
  line.textContent=p.text.replaceAll("{NAME_3}","Diglett").replaceAll("{VALUE_0}","9").replace(/\\{COLOR [A-Z_]+\\}|\\{RESET\\}|\\{WAIT_PRESS\\}/g,"").trim();
  status.textContent=(index+1)+"/"+pages.length+" · "+t("Diálogo de referencia EN","Reference dialogue EN","Diálogo de referência EN");next.disabled=true;
  timer=win.setTimeout(()=>{if(active){next.disabled=false;next.focus({preventScroll:true});}},p.waitFrames*1000/60);
 }
 async function load(){
  const g=++generation;win.clearTimeout(timer);next.disabled=true;reload.hidden=true;speaker.textContent="";line.textContent=t("Cargando escena…","Loading scene…","Carregando cena…");
  try{
   art.src="/dungeon/awakening/story-maps/mt-steel-entry.webp";
   const [response]=await Promise.all([fetch("/dungeon/story-local/mt-steel.json",{cache:"no-cache",signal:AbortSignal.timeout(8000)}),art.decode()]);
   if(!response.ok||art.naturalWidth<240||art.naturalHeight<160)throw Error("Missing assets");
   const raw:unknown=await response.json();if(!active||g!==generation)return;
   pages=steelArrivalPages(raw,retry,save.partner);index=0;audio.setStep(23);paint();
  }catch(error){if(!active||g!==generation)return;line.textContent=t("Faltan recursos locales de Monte Acero. Ejecuta el compilador con --install. Tu partida sigue guardada.","Mt. Steel local assets missing. Run compiler with --install. Your save is preserved.","Recursos locais ausentes. Execute o compilador com --install. Seu progresso está salvo.");status.textContent="";reload.hidden=false;}
 }
 function advance(){if(!active||next.disabled||!pages.length)return;audio.resume();if(index+1<pages.length){index++;paint();}else if(onFinish())next.disabled=true;}
 next.onclick=advance;back.onclick=onBack;reload.onclick=()=>void load();
 const key=(e:KeyboardEvent)=>{if(!e.repeat&&e.target!==back&&e.target!==reload&&["Enter","z","Z"," "].includes(e.key)){e.preventDefault();advance();}};
 win.addEventListener("keydown",key);
 function poll(){if(!active)return;const down=doc.hasFocus()&&!!activeGamepad(win)?.buttons[0]?.pressed;if(down&&!pressed)advance();pressed=down;raf=win.requestAnimationFrame(poll);}
 raf=win.requestAnimationFrame(poll);void load();
 return {dispose(){active=false;++generation;win.clearTimeout(timer);win.cancelAnimationFrame(raf);win.removeEventListener("keydown",key);audio.dispose();section.remove();}};
}
