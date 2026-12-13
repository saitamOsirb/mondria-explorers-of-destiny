import {rescueDialogueVariant} from "./account-partner-talk.js";
import {activeGamepad} from "../../../src/shared/browser/gamepad/gamepad-device.js";
import {ensureExplorersDialogStyle} from "./explorers-dialog-ui.js";
import {startAccountGroundScene,type AccountGroundController} from "./account-ground-story.js";
import {createAccountStoryAudio,ACCOUNT_STORY_AUDIO} from "./account-story-audio.js";
import type {AccountCampaignSave} from "./account-save-selector.js";

type Page={speaker:"voice"|"hero"|"guide"|"butterfree";text:string;waitFrames:number;scene:"dark"|"woods"};
export function validateDefeatPages(raw:unknown,variant:0|1=0):Page[]{
 const p=raw as {version:number;scene:string;timingVerified:boolean;variants:Record<string,Page[]>};
 if(!p||p.version!==1||p.scene!=="tiny-woods-defeat"||p.timingVerified!==false)throw Error("Invalid defeat package");
 for(const key of ["0","1"]){
  const pages=p.variants?.[key];
  if(!Array.isArray(pages)||pages.length!==11||pages.some((v,i)=>!v||typeof v.text!=="string"||!v.text||v.text.length>4096||!Number.isInteger(v.waitFrames)||v.waitFrames<0||v.waitFrames>180||(i===0?v.scene!=="dark"||v.speaker!=="voice":v.scene!=="woods"||!["hero","guide","butterfree"].includes(v.speaker))))throw Error("Invalid defeat pages");
 }
 return p.variants[String(variant)]!;
}
export function mountAccountDefeat(host:HTMLElement,save:AccountCampaignSave,language:string,volume:number,effects:number,onRetry:()=>boolean,onBack:()=>void):{dispose():void}{
 const doc=host.ownerDocument,win=doc.defaultView!;
 const t=(es:string,en:string,pt:string)=>language==="es"?es:language==="pt-BR"?pt:en;
 ensureExplorersDialogStyle(doc);
 const section=doc.createElement("section");section.style.cssText="position:absolute;inset:0;background:#000;overflow:hidden";
 const surface=doc.createElement("div");surface.style.cssText="position:absolute;inset:0;overflow:hidden";
 const canvas=doc.createElement("canvas");canvas.style.cssText="position:absolute;image-rendering:pixelated";surface.append(canvas);
 const panel=doc.createElement("div");panel.className="explorers-rpg-window";panel.style.cssText="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);width:min(700px,92%);box-sizing:border-box";
 const speaker=doc.createElement("strong"),line=doc.createElement("p"),status=doc.createElement("p");line.style.whiteSpace="pre-line";status.setAttribute("role","status");
 const next=doc.createElement("button"),back=doc.createElement("button"),retry=doc.createElement("button");
 for(const b of [next,back,retry]){b.type="button";b.className="rpg-advance";}
 next.textContent=t("Continuar","Continue","Continuar");back.textContent=t("Volver a partidas","Back to saves","Voltar às partidas");retry.textContent=t("Reintentar escena","Retry scene","Tentar cena");retry.hidden=true;
 panel.append(speaker,line,status,next,retry,back);section.append(surface,panel);host.replaceChildren(section);
 const audio=createAccountStoryAudio(volume,effects,()=>{});
 let exiting=false;let active=true,ready=false,index=0,raf=0,timer=0,pressed=false,controller:AccountGroundController|null=null,sent=false;
 let pages:Page[]=[
 {speaker:"voice",text:t("¿Hola? ¿Me oyes?","Hello? Can you hear me?","Olá? Você me ouve?"),waitFrames:60,scene:"dark"},
 {speaker:"butterfree",text:t("¡Me alegra que hayáis despertado!","I'm glad you're awake!","Que bom que acordaram!"),waitFrames:10,scene:"woods"},
 {speaker:"guide",text:t("Volvimos al bosque. Tenemos que rescatar a Caterpie. ¡Vamos de nuevo!","We're back in the woods. We still have to rescue Caterpie. Let's try again!","Voltamos à floresta. Ainda precisamos resgatar Caterpie. Vamos tentar novamente!"),waitFrames:30,scene:"woods"}];
 function paint(){
  const page=pages[index]!;ready=false;next.disabled=true;retry.hidden=true;status.textContent="";win.clearTimeout(timer);
  surface.hidden=page.scene==="dark";
  speaker.textContent=page.speaker==="voice"?"":page.speaker==="hero"?save.heroName:page.speaker==="guide"?save.partnerName:"Butterfree";
  line.textContent=page.text.replaceAll("{NAME_0}",save.heroName).replaceAll("{NAME_1}",save.partnerName).replaceAll("{NAME_3}","Caterpie");
  next.textContent=index===pages.length-1?t("Regresar al bosque","Return to the woods","Voltar à floresta"):t("Continuar","Continue","Continuar");
  if(page.scene==="dark"){timer=win.setTimeout(()=>{if(active){ready=true;next.disabled=false;}},page.waitFrames*1000/60);return;}
  controller??=startAccountGroundScene(doc,canvas,"tiny-woods-defeat",save,(state,reason)=>{
   if(!active)return;win.clearTimeout(timer);
   if(state==="missing"){status.textContent=reason??"Missing assets";retry.hidden=false;return;}
   if(state==="ready"&&exiting){if(onRetry()){sent=true;next.disabled=true;}else{exiting=false;line.hidden=false;speaker.hidden=false;ready=true;next.disabled=false;}return;}
   if(state==="ready"){timer=win.setTimeout(()=>{if(active){ready=true;next.disabled=false;}},pages[index]!.waitFrames*1000/60);}
  });
  controller.setShot(index<3?0:1);
 }
 function advance(){
  if(!active||!ready||sent)return;
  audio.resume();
  if(index===pages.length-1){if(controller){exiting=true;ready=false;next.disabled=true;line.hidden=true;speaker.hidden=true;controller.setShot(2);}return;}
  ++index;audio.cue(ACCOUNT_STORY_AUDIO.text);paint();
 }
 next.onclick=advance;back.onclick=onBack;retry.onclick=()=>{if(exiting&&controller)controller.setShot(2);else paint();};
 const key=(e:KeyboardEvent)=>{if(e.repeat||e.target instanceof HTMLButtonElement||!["Enter","z","Z"," "].includes(e.key))return;e.preventDefault();advance();};
 win.addEventListener("keydown",key);
 function poll(){if(!active)return;const p=doc.hasFocus()?activeGamepad(win):null;const down=!!p?.buttons[0]?.pressed;if(down&&!pressed){if(!retry.hidden)retry.click();else advance();}pressed=down;raf=win.requestAnimationFrame(poll);}
 pressed=!!win.navigator.getGamepads?.()?.find(p=>p?.connected)?.buttons[0]?.pressed;
 raf=win.requestAnimationFrame(poll);
 next.disabled=true;
 // The pinned reference contains English text only. Other locales use an
 // explicitly authored fallback until their native ROM scripts are decoded.
 if(language==="en")void fetch("/dungeon/story-local/defeat.json",{signal:AbortSignal.timeout(8000),cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Missing defeat package");return r.json();}).then(raw=>validateDefeatPages(raw,rescueDialogueVariant(save.partner))).then(p=>{if(active){pages=p;paint();}}).catch(()=>{if(active)paint();});
 else paint();
 return {dispose(){active=false;win.clearTimeout(timer);win.cancelAnimationFrame(raf);win.removeEventListener("keydown",key);controller?.dispose();audio.dispose();section.remove();}};
}
